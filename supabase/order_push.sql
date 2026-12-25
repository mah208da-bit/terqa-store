-- Phone notification for every new order (Web Push, no paid service).
create extension if not exists pg_net;

-- Keys used by the order-push function. No client role can read this table.
create table if not exists public.app_secrets (key text primary key, value text not null);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets values ('push_hook', gen_random_uuid()::text || gen_random_uuid()::text)
  on conflict (key) do nothing;

create table if not exists public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create policy "staff manage own push" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid() and public.can_manage_orders())
  with check (user_id = auth.uid() and public.can_manage_orders());
revoke all on public.push_subscriptions from anon;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- The browser needs the public half of the key only.
create or replace function public.push_public_key()
returns text language sql stable security definer set search_path = public as $$
  select value from public.app_secrets where key = 'vapid_public' and public.can_manage_orders();
$$;
revoke all on function public.push_public_key() from public, anon;
grant execute on function public.push_public_key() to authenticated;

create or replace function public.notify_new_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://afcyuzgavjratkqycozc.supabase.co/functions/v1/order-push',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-hook-secret', (select value from public.app_secrets where key = 'push_hook')),
    body := jsonb_build_object('order_id', new.id));
  return new;
exception when others then
  return new; -- a notification must never stop an order
end;
$$;
revoke all on function public.notify_new_order() from public, anon, authenticated;
create or replace trigger orders_push after insert on public.orders
  for each row execute function public.notify_new_order();
notify pgrst, 'reload schema';

-- The service role has no default table grants in this project: give the function only what it reads.
grant select, insert on public.app_secrets to service_role;
grant select, delete on public.push_subscriptions to service_role;
grant select (id, shipping_name, shipping_city, total, currency) on public.orders to service_role;
grant select (id, is_admin) on public.profiles to service_role;
grant select on public.staff_members to service_role;
