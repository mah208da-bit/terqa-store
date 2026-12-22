-- TERQA staff access: run once in Supabase SQL Editor AFTER schema.sql, orders.sql and shipping.sql.
-- Staff accounts are linked by email. If the email is not registered yet, the invitation
-- remains pending and is linked automatically when that email creates an account.

create table if not exists public.staff_members (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  display_name text,
  user_id uuid unique references auth.users(id) on delete set null,
  can_manage_orders boolean not null default true,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists staff_members_user_active_idx
  on public.staff_members(user_id, is_active);

alter table public.staff_members enable row level security;

drop policy if exists "admins manage staff" on public.staff_members;
create policy "admins manage staff" on public.staff_members
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.staff_members to authenticated;

create or replace function public.can_manage_orders()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin() or exists (
    select 1 from public.staff_members s
    where s.user_id = auth.uid()
      and s.is_active = true
      and s.can_manage_orders = true
  );
$$;

revoke all on function public.can_manage_orders() from public, anon;
grant execute on function public.can_manage_orders() to authenticated;

create or replace function public.admin_add_staff(
  p_email text,
  p_display_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_user_id uuid;
  v_staff_id uuid;
begin
  if not public.is_admin() then
    raise exception 'not_authorized';
  end if;
  if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid_email';
  end if;

  select id into v_user_id from auth.users where lower(email) = v_email limit 1;

  insert into public.staff_members(email, display_name, user_id, can_manage_orders, is_active, created_by)
  values (v_email, nullif(trim(coalesce(p_display_name, '')), ''), v_user_id, true, true, auth.uid())
  on conflict (email) do update
    set display_name = excluded.display_name,
        user_id = coalesce(public.staff_members.user_id, excluded.user_id),
        can_manage_orders = true,
        is_active = true
  returning id into v_staff_id;

  return v_staff_id;
end;
$$;

revoke all on function public.admin_add_staff(text, text) from public, anon;
grant execute on function public.admin_add_staff(text, text) to authenticated;

-- Link pending staff invitations when the invited email creates a TERQA account.
create or replace function public.link_pending_staff_account()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.staff_members
     set user_id = new.id
   where lower(email) = lower(new.email)
     and user_id is null
     and is_active = true;
  return new;
end;
$$;

drop trigger if exists link_pending_staff_after_signup on auth.users;
create trigger link_pending_staff_after_signup
  after insert on auth.users
  for each row execute function public.link_pending_staff_account();

-- Staff can read orders and order items only for order handling.
drop policy if exists "read own orders" on public.orders;
create policy "read own orders" on public.orders
  for select using (user_id = auth.uid() or public.can_manage_orders());

drop policy if exists "admins update orders" on public.orders;
drop policy if exists "order managers update orders" on public.orders;
create policy "order managers update orders" on public.orders
  for update using (public.can_manage_orders()) with check (public.can_manage_orders());

drop policy if exists "read own order items" on public.order_items;
drop policy if exists "read order items for customers and order managers" on public.order_items;
create policy "read order items for customers and order managers" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.can_manage_orders())
    )
  );

-- Employees may choose from shipping companies, but cannot create/edit/delete them.
drop policy if exists "staff read shipping companies" on public.shipping_companies;
create policy "staff read shipping companies" on public.shipping_companies
  for select using (public.can_manage_orders());

-- Restrict order updates to operational fields. In particular, staff cannot edit totals,
-- ownership, points_earned, or any customer account/points data.
revoke update on public.orders from authenticated, anon;
grant update (
  status,
  payment_status,
  shipping_company_id,
  shipping_company_name,
  shipping_company_phone,
  shipping_tracking_url,
  shipping_tracking_number,
  shipping_expected_date,
  shipping_note,
  shipping_handed_at
) on public.orders to authenticated;
