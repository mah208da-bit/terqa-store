-- Signed-in customers' carts, so they can be restored and followed up.
create table if not exists public.carts (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 50
                              and pg_column_size(items) < 30000),
  updated_at timestamptz not null default now()
);
alter table public.carts enable row level security;
drop policy if exists "customers manage own cart" on public.carts;
create policy "customers manage own cart" on public.carts
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "admins read carts" on public.carts;
create policy "admins read carts" on public.carts for select to authenticated using (public.is_admin());
revoke all on public.carts from anon, authenticated;
grant select, insert, update, delete on public.carts to authenticated;

create or replace function public.touch_cart()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end;
$$;
drop trigger if exists carts_touch on public.carts;
create trigger carts_touch before update on public.carts for each row execute function public.touch_cart();

-- A placed order empties the saved cart even if the browser closes right away.
create or replace function public.clear_cart_on_order()
returns trigger language plpgsql security definer set search_path = public as $$
begin delete from public.carts where user_id = new.user_id; return new; end;
$$;
drop trigger if exists orders_clear_cart on public.orders;
create trigger orders_clear_cart after insert on public.orders for each row execute function public.clear_cart_on_order();
notify pgrst, 'reload schema';
