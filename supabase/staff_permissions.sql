-- TERQA per-employee permissions.
-- Run LAST, after schema.sql and all enabled feature SQL files (orders, staff, shipping, coupons, carts, home, hidden_customers, inventory, stats, order_trash, and product promotions).
-- The owner remains the only account allowed to manage team permissions.

alter table public.staff_members
  add column if not exists full_access boolean not null default false,
  add column if not exists permissions jsonb not null default '{}'::jsonb;

-- Preserve the existing orders-only access of current staff when migrating.
update public.staff_members
   set permissions = jsonb_build_object('orders', true)
 where can_manage_orders = true
   and full_access = false
   and permissions = '{}'::jsonb;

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
-- Public catalogue/settings RLS policies also call this helper; anonymous users
-- receive only a false result because they have no authenticated user/staff row.
grant execute on function public.has_admin_permission(text) to anon, authenticated;

create or replace function public.can_manage_orders()
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_admin_permission('orders');
$$;
revoke all on function public.can_manage_orders() from public, anon;
grant execute on function public.can_manage_orders() to authenticated;

drop function if exists public.admin_add_staff(text, text);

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
    'coupons','offers','shipping','stats','carts','subscribers','settings'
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
    'coupons','offers','shipping','stats','carts','subscribers','settings'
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
drop policy if exists "authorized staff manage categories" on public.categories;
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
drop policy if exists "customers and authorized staff read orders" on public.orders;
create policy "customers and authorized staff read orders" on public.orders
  for select using (user_id = auth.uid() or public.has_admin_permission('orders'));
drop policy if exists "order managers update orders" on public.orders;
drop policy if exists "admins update orders" on public.orders;
drop policy if exists "authorized staff update orders" on public.orders;
create policy "authorized staff update orders" on public.orders
  for update using (public.has_admin_permission('orders'))
  with check (public.has_admin_permission('orders'));

drop policy if exists "read order items for customers and order managers" on public.order_items;
drop policy if exists "read own order items" on public.order_items;
drop policy if exists "customers and authorized staff read order items" on public.order_items;
create policy "customers and authorized staff read order items" on public.order_items
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.user_id = auth.uid() or public.has_admin_permission('orders'))
  ));

notify pgrst, 'reload schema';


-- Other admin modules.
drop policy if exists "admins manage shipping companies" on public.shipping_companies;
drop policy if exists "authorized staff manage shipping companies" on public.shipping_companies;
create policy "authorized staff manage shipping companies" on public.shipping_companies
  for all using (public.has_admin_permission('shipping'))
  with check (public.has_admin_permission('shipping'));

drop policy if exists "admins manage coupons" on public.coupons;
drop policy if exists "authorized staff manage coupons" on public.coupons;
create policy "authorized staff manage coupons" on public.coupons
  for all using (public.has_admin_permission('coupons'))
  with check (public.has_admin_permission('coupons'));

drop policy if exists "admins manage settings" on public.store_settings;
drop policy if exists "authorized staff manage settings" on public.store_settings;
create policy "authorized staff manage settings" on public.store_settings
  for all using (public.has_admin_permission('settings'))
  with check (public.has_admin_permission('settings'));

drop policy if exists "admins read subscribers" on public.subscribers;
drop policy if exists "authorized staff read subscribers" on public.subscribers;
create policy "authorized staff read subscribers" on public.subscribers
  for select to authenticated using (public.has_admin_permission('subscribers'));

drop policy if exists "admins manage hidden customers" on public.hidden_customers;
drop policy if exists "authorized staff manage hidden customers" on public.hidden_customers;
create policy "authorized staff manage hidden customers" on public.hidden_customers
  for all to authenticated
  using (public.has_admin_permission('customers'))
  with check (public.has_admin_permission('customers'));

-- Staff can view the orders they are assigned to manage, including archive/trash-only roles.
drop policy if exists "customers and authorized staff read orders" on public.orders;
create policy "customers and authorized staff read orders" on public.orders
  for select using (
    user_id = auth.uid()
    or public.has_admin_permission('orders')
    or public.has_admin_permission('order_archive')
    or public.has_admin_permission('order_trash')
  );

drop policy if exists "customers and authorized staff read order items" on public.order_items;
create policy "customers and authorized staff read order items" on public.order_items
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.user_id = auth.uid()
        or public.has_admin_permission('orders')
        or public.has_admin_permission('order_archive')
        or public.has_admin_permission('order_trash'))
  ));

-- Product promotions are a separate module from core product catalogue access.
drop policy if exists "authorized staff manage products" on public.products;
drop policy if exists "product managers manage products" on public.products;
create policy "product managers manage products" on public.products
  for all using (public.has_admin_permission('products'))
  with check (public.has_admin_permission('products'));
drop policy if exists "offers managers update products" on public.products;
create policy "offers managers update products" on public.products
  for update using (public.has_admin_permission('offers'))
  with check (public.has_admin_permission('offers'));

-- Existing SECURITY DEFINER admin functions must enforce the same module permissions.
create or replace function public.adjust_stock(p_product uuid, p_delta integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v_stock integer;
begin
  if not public.has_admin_permission('inventory') then raise exception 'not_allowed'; end if;
  update public.products set stock = stock + p_delta
   where id = p_product and stock + p_delta >= 0 returning stock into v_stock;
  if v_stock is null then raise exception 'bad_stock'; end if;
  return v_stock;
end;
$$;
revoke all on function public.adjust_stock(uuid, integer) from public, anon;
grant execute on function public.adjust_stock(uuid, integer) to authenticated;

create or replace function public.admin_stats(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_today date := (now() at time zone 'Asia/Damascus')::date;
  v_from date;
  result jsonb;
begin
  if not public.has_admin_permission('stats') then raise exception 'not_allowed'; end if;
  v_from := v_today - (v_days - 1);
  with o as (
    select *, (created_at at time zone 'Asia/Damascus')::date as day from public.orders
     where deleted_at is null and (created_at at time zone 'Asia/Damascus')::date >= v_from
  )
  select jsonb_build_object(
    'orders', (select count(*) from o),
    'delivered', (select count(*) from o where status = 'delivered'),
    'cancelled', (select count(*) from o where status = 'cancelled'),
    'open', (select count(*) from o where status not in ('delivered', 'cancelled')),
    'customers', (select count(*) from public.profiles where (created_at at time zone 'Asia/Damascus')::date >= v_from),
    'money', coalesce((select jsonb_agg(x order by x.currency) from (
        select currency,
               coalesce(sum(total) filter (where status = 'delivered'), 0) as delivered,
               coalesce(sum(total) filter (where status not in ('delivered', 'cancelled')), 0) as pending,
               round(avg(total) filter (where status <> 'cancelled'), 2) as average,
               coalesce(sum(discount_amount) filter (where status <> 'cancelled'), 0) as discounts
          from o group by currency) x), '[]'::jsonb),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
                 'orders', (select count(*) from o where o.day = d::date and o.status <> 'cancelled')) order by d)
                from generate_series(v_from::timestamp, v_today::timestamp, interval '1 day') d),
    'top', coalesce((select jsonb_agg(x order by x.sold desc) from (
        select i.product_name as name, sum(i.quantity) as sold from public.order_items i
          join o on o.id = i.order_id and o.status <> 'cancelled'
         group by i.product_name order by sum(i.quantity) desc limit 5) x), '[]'::jsonb),
    'cities', coalesce((select jsonb_agg(x order by x.orders desc) from (
        select trim(shipping_city) as name, count(*) as orders from o where status <> 'cancelled'
         group by trim(shipping_city) order by count(*) desc limit 5) x), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function public.admin_stats(integer) from public, anon;
grant execute on function public.admin_stats(integer) to authenticated;

notify pgrst, 'reload schema';


-- Customer management must be able to read customer profiles, but not edit them.
drop policy if exists "read own profile" on public.profiles;
drop policy if exists "customers and owners read profiles" on public.profiles;
create policy "customers and owners read profiles" on public.profiles
  for select using (
    id = auth.uid()
    or public.is_admin()
  );

-- Cart follow-up access is separately assigned.
drop policy if exists "admins read carts" on public.carts;
drop policy if exists "authorized staff read carts" on public.carts;
create policy "authorized staff read carts" on public.carts
  for select to authenticated using (public.has_admin_permission('carts'));

-- The shipping workspace can read carrier choices even without order-management access.
drop policy if exists "staff read shipping companies" on public.shipping_companies;
drop policy if exists "authorized staff read shipping companies" on public.shipping_companies;
create policy "authorized staff read shipping companies" on public.shipping_companies
  for select using (
    public.has_admin_permission('shipping') or public.has_admin_permission('orders')
  );

-- Inventory-specific RPCs.
create or replace function public.sales_last_30_days()
returns table (product_id uuid, sold bigint)
language sql stable security definer set search_path = public as $$
  select i.product_id, sum(i.quantity)
    from public.order_items i
    join public.orders o on o.id = i.order_id
   where public.has_admin_permission('inventory')
     and o.status <> 'cancelled' and o.created_at > now() - interval '30 days'
     and i.product_id is not null
   group by i.product_id;
$$;
revoke all on function public.sales_last_30_days() from public, anon;
grant execute on function public.sales_last_30_days() to authenticated;

-- Only the trash permission may move/restore orders; permanent deletion remains owner-only.
create or replace function public.move_order_to_trash(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_admin_permission('order_trash') then raise exception 'not_authorized'; end if;
  update public.orders set deleted_at = now()
   where id = p_order_id and deleted_at is null;
  if not found then raise exception 'order_not_found'; end if;
end;
$$;

create or replace function public.restore_order_from_trash(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_admin_permission('order_trash') then raise exception 'not_authorized'; end if;
  update public.orders set deleted_at = null
   where id = p_order_id and deleted_at is not null;
  if not found then raise exception 'order_not_found'; end if;
end;
$$;
revoke all on function public.move_order_to_trash(uuid) from public, anon;
revoke all on function public.restore_order_from_trash(uuid) from public, anon;
grant execute on function public.move_order_to_trash(uuid) to authenticated;
grant execute on function public.restore_order_from_trash(uuid) to authenticated;


-- Product and inventory workspaces need to see inactive catalogue items too.
drop policy if exists "active products and authorized staff read" on public.products;
drop policy if exists "public and authorized staff read products" on public.products;
create policy "public and authorized staff read products" on public.products
  for select using (
    is_active
    or public.has_admin_permission('products')
    or public.has_admin_permission('inventory')
    or public.has_admin_permission('offers')
  );

-- Product-image storage permissions follow product management access.
drop policy if exists "admins upload product images" on storage.objects;
drop policy if exists "admins update product images" on storage.objects;
drop policy if exists "admins delete product images" on storage.objects;
drop policy if exists "authorized staff upload product images" on storage.objects;
create policy "authorized staff upload product images" on storage.objects
  for insert with check (bucket_id = 'products' and public.has_admin_permission('products'));
drop policy if exists "authorized staff update product images" on storage.objects;
create policy "authorized staff update product images" on storage.objects
  for update using (bucket_id = 'products' and public.has_admin_permission('products'))
  with check (bucket_id = 'products' and public.has_admin_permission('products'));
drop policy if exists "authorized staff delete product images" on storage.objects;
create policy "authorized staff delete product images" on storage.objects
  for delete using (bucket_id = 'products' and public.has_admin_permission('products'));


-- Payment confirmation is owner-only. Order staff may update logistics/status,
-- but cannot mark a Sham Cash payment as paid through direct table updates.
-- Customers may only submit/update their own Sham Cash reference through the
-- dedicated RPC's exact unpaid/submitted -> submitted transition.
create or replace function public.guard_order_payment_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if new.payment_status is distinct from old.payment_status
     and not public.is_admin() then
    if not (
      auth.uid() = old.user_id
      and old.payment_method = 'sham_cash'
      and new.payment_method = old.payment_method
      and new.payment_status = 'submitted'
      and old.payment_status in ('unpaid', 'submitted')
      and coalesce(trim(new.payment_reference), '') <> ''
      and new.payment_reference is distinct from old.payment_reference
    ) then
      raise exception 'payment_status_owner_only';
    end if;
  end if;
  return new;
end;
$function$;

drop trigger if exists orders_payment_status_guard on public.orders;
create trigger orders_payment_status_guard
  before update on public.orders
  for each row execute function public.guard_order_payment_status();


-- Restrict direct product updates by module: offers staff can change discount fields only.
create or replace function public.guard_staff_product_columns()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
  v_key text;
  v_allowed text[] := array[]::text[];
begin
  -- Invoker on purpose: checkout, restock and inventory functions run as the
  -- owner and must pass. Only direct client updates are restricted.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if public.is_admin() or public.has_admin_permission('products') then
    return new;
  end if;
  if public.has_admin_permission('offers') then
    v_allowed := v_allowed || array[
      'discount_type','discount_value','discount_starts_on','discount_ends_on'
    ];
  end if;
  if public.has_admin_permission('inventory') then
    v_allowed := v_allowed || array['stock','min_stock'];
  end if;
  if cardinality(v_allowed) = 0 then raise exception 'not_authorized'; end if;

  for v_key in select key from jsonb_each(v_new) loop
    if (v_new -> v_key) is distinct from (v_old -> v_key)
       and not (v_key = any(v_allowed)) then
      raise exception 'not_authorized_product_field';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists products_staff_column_guard on public.products;
create trigger products_staff_column_guard
  before update on public.products
  for each row execute function public.guard_staff_product_columns();


-- An employee may read only their own access record so the admin entry route
-- can send them to the first module they are allowed to use.
drop policy if exists "staff read own access" on public.staff_members;
create policy "staff read own access" on public.staff_members
  for select to authenticated using (user_id = auth.uid());



-- Customer managers receive a minimal directory summary, not raw order rows.
create or replace function public.customer_directory_summary()
returns table (
  id uuid,
  full_name text,
  phone text,
  city text,
  address text,
  created_at timestamptz,
  order_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $function$
begin
  if not public.has_admin_permission('customers') then
    raise exception 'not_authorized';
  end if;

  return query
  select p.id, p.full_name, p.phone, p.city, p.address, p.created_at,
         count(o.id)::bigint
    from public.profiles p
    left join public.orders o
      on o.user_id = p.id and o.deleted_at is null
   group by p.id, p.full_name, p.phone, p.city, p.address, p.created_at
   order by p.created_at desc
   limit 1000;
end;
$function$;

revoke all on function public.customer_directory_summary() from public, anon;
grant execute on function public.customer_directory_summary() to authenticated;

-- Customer support and cart follow-up screens need read-only product/order context.
drop policy if exists "customers and authorized staff read orders" on public.orders;
create policy "customers and authorized staff read orders" on public.orders
  for select using (
    user_id = auth.uid()
    or public.has_admin_permission('orders')
    or public.has_admin_permission('order_archive')
    or public.has_admin_permission('order_trash')
  );

drop policy if exists "customers and authorized staff read order items" on public.order_items;
create policy "customers and authorized staff read order items" on public.order_items
  for select using (exists (
    select 1 from public.orders o where o.id = order_id
      and (o.user_id = auth.uid()
        or public.has_admin_permission('orders')
        or public.has_admin_permission('order_archive')
        or public.has_admin_permission('order_trash'))
  ));

drop policy if exists "authorized staff read carts" on public.carts;
create policy "authorized staff read carts" on public.carts
  for select to authenticated using (
    public.has_admin_permission('carts') or public.has_admin_permission('customers')
  );

drop policy if exists "public and authorized staff read products" on public.products;
create policy "public and authorized staff read products" on public.products
  for select using (
    is_active
    or public.has_admin_permission('products')
    or public.has_admin_permission('inventory')
    or public.has_admin_permission('offers')
    or public.has_admin_permission('carts')
    or public.has_admin_permission('customers')
  );
