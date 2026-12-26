-- TERQA per-employee permissions.
-- Run AFTER staff.sql and the base schema/grants migrations.
-- The owner remains the only account allowed to manage team permissions.

alter table public.staff_members
  add column if not exists full_access boolean not null default false,
  add column if not exists permissions jsonb not null default '{}'::jsonb;

alter table public.staff_members
  drop constraint if exists staff_members_permissions_object_check,
  add constraint staff_members_permissions_object_check
    check (jsonb_typeof(permissions) = 'object');

create or replace function public.has_admin_permission(p_permission text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.staff_members s
     where s.user_id = auth.uid() and s.is_active = true
       and (s.full_access = true or coalesce((s.permissions ->> p_permission)::boolean, false))
  );
$$;
revoke all on function public.has_admin_permission(text) from public, anon;
grant execute on function public.has_admin_permission(text) to authenticated;

create or replace function public.can_manage_orders()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_admin_permission('orders');
$$;
revoke all on function public.can_manage_orders() from public, anon;
grant execute on function public.can_manage_orders() to authenticated;

create or replace function public.admin_add_staff(
  p_email text,
  p_display_name text default null,
  p_full_access boolean default false,
  p_permissions jsonb default '{}'::jsonb
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_user_id uuid;
  v_staff_id uuid;
  v_allowed constant text[] := array[
    'orders','order_archive','order_trash','products','customers','inventory',
    'coupons','offers','shipping','stats','carts','subscribers','settings','team'
  ];
begin
  if not public.is_admin() then raise exception 'not_authorized'; end if;
  if v_email = '' or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid_email';
  end if;
  if p_permissions is null or jsonb_typeof(p_permissions) <> 'object' then
    raise exception 'invalid_permissions';
  end if;
  if exists (select 1 from jsonb_each(p_permissions) e
      where not (e.key = any(v_allowed)) or jsonb_typeof(e.value) <> 'boolean') then
    raise exception 'invalid_permissions';
  end if;
  select id into v_user_id from auth.users where lower(email) = v_email limit 1;
  insert into public.staff_members(email, display_name, user_id, can_manage_orders, is_active, created_by, full_access, permissions)
  values (v_email, nullif(trim(coalesce(p_display_name, '')), ''), v_user_id,
          coalesce(p_full_access, false) or coalesce((p_permissions ->> 'orders')::boolean, false),
          true, auth.uid(), coalesce(p_full_access, false), p_permissions)
  on conflict (email) do update set
    display_name = excluded.display_name,
    user_id = coalesce(public.staff_members.user_id, excluded.user_id),
    can_manage_orders = excluded.can_manage_orders,
    full_access = excluded.full_access,
    permissions = excluded.permissions,
    is_active = true
  returning id into v_staff_id;
  return v_staff_id;
end;
$$;
revoke all on function public.admin_add_staff(text, text, boolean, jsonb) from public, anon;
grant execute on function public.admin_add_staff(text, text, boolean, jsonb) to authenticated;

create or replace function public.admin_update_staff_permissions(
  p_staff_id uuid, p_full_access boolean, p_permissions jsonb
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_allowed constant text[] := array[
    'orders','order_archive','order_trash','products','customers','inventory',
    'coupons','offers','shipping','stats','carts','subscribers','settings','team'
  ];
begin
  if not public.is_admin() then raise exception 'not_authorized'; end if;
  if p_permissions is null or jsonb_typeof(p_permissions) <> 'object' then
    raise exception 'invalid_permissions';
  end if;
  if exists (select 1 from jsonb_each(p_permissions) e
      where not (e.key = any(v_allowed)) or jsonb_typeof(e.value) <> 'boolean') then
    raise exception 'invalid_permissions';
  end if;
  update public.staff_members
     set full_access = coalesce(p_full_access, false),
         permissions = p_permissions,
         can_manage_orders = coalesce(p_full_access, false) or coalesce((p_permissions ->> 'orders')::boolean, false)
   where id = p_staff_id;
  if not found then raise exception 'staff_not_found'; end if;
end;
$$;
revoke all on function public.admin_update_staff_permissions(uuid, boolean, jsonb) from public, anon;
grant execute on function public.admin_update_staff_permissions(uuid, boolean, jsonb) to authenticated;

-- Catalogue and orders are protected by the same permission source used by page guards.
drop policy if exists "admins manage categories" on public.categories;
create policy "authorized staff manage categories" on public.categories
  for all using (public.has_admin_permission('products'))
  with check (public.has_admin_permission('products'));

drop policy if exists "active products are public" on public.products;
create policy "active products and authorized staff read" on public.products
  for select using (is_active or public.has_admin_permission('products'));
drop policy if exists "admins manage products" on public.products;
create policy "authorized staff manage products" on public.products
  for all using (public.has_admin_permission('products'))
  with check (public.has_admin_permission('products'));

drop policy if exists "read own orders" on public.orders;
create policy "customers and authorized staff read orders" on public.orders
  for select using (user_id = auth.uid() or public.has_admin_permission('orders'));
drop policy if exists "order managers update orders" on public.orders;
drop policy if exists "admins update orders" on public.orders;
create policy "authorized staff update orders" on public.orders
  for update using (public.has_admin_permission('orders'))
  with check (public.has_admin_permission('orders'));

drop policy if exists "read order items for customers and order managers" on public.order_items;
drop policy if exists "read own order items" on public.order_items;
create policy "customers and authorized staff read order items" on public.order_items
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.user_id = auth.uid() or public.has_admin_permission('orders'))
  ));

notify pgrst, 'reload schema';
