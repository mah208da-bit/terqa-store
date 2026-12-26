-- TERQA checkout idempotency and deterministic inventory locking.
-- Run after orders.sql, product_promotions_inventory.sql and coupons.sql, but BEFORE staff_permissions.sql.
-- staff_permissions.sql remains the final migration so its RLS and storage policies are applied last.

alter table public.orders
  add column if not exists checkout_request_id uuid,
  add column if not exists checkout_request_hash text;

create unique index if not exists orders_user_checkout_request_uidx
  on public.orders(user_id, checkout_request_id)
  where checkout_request_id is not null;

drop function if exists public.place_order(jsonb, text, text, text, text, text, text);
drop function if exists public.place_order_with_coupon(jsonb, text, text, text, text, text, text, text);

create or replace function public.place_order(
  p_items jsonb,
  p_name text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text default null,
  p_payment_method text default 'cod',
  p_request_id uuid default null,
  p_request_hash_extra text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_user uuid := auth.uid();
  v_order uuid;
  v_existing_hash text;
  v_request_hash text;
  v_total numeric(12,2) := 0;
  v_currency text;
  v_qty integer;
  v_pid uuid;
  v_prod public.products%rowtype;
  v_item record;
  v_unit_price numeric(12,2);
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if p_request_id is null then raise exception 'missing_checkout_request_id'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_cart';
  end if;
  if coalesce(p_payment_method, '') not in ('cod', 'sham_cash') then raise exception 'bad_payment_method'; end if;
  if length(trim(coalesce(p_name, ''))) = 0
     or length(trim(coalesce(p_phone, ''))) = 0
     or length(trim(coalesce(p_city, ''))) = 0
     or length(trim(coalesce(p_address, ''))) = 0 then
    raise exception 'missing_shipping';
  end if;

  v_request_hash := md5(jsonb_build_object(
    'items', p_items,
    'name', trim(p_name),
    'phone', trim(p_phone),
    'city', trim(p_city),
    'address', trim(p_address),
    'notes', nullif(trim(coalesce(p_notes, '')), ''),
    'payment_method', p_payment_method,
    'extra', coalesce(p_request_hash_extra, '')
  )::text);

  -- Serialize retries using the same user-supplied request key.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':' || p_request_id::text, 0));
  select id, checkout_request_hash into v_order, v_existing_hash
    from public.orders
   where user_id = v_user and checkout_request_id = p_request_id;
  if found then
    if v_existing_hash is distinct from v_request_hash then
      raise exception 'checkout_request_key_reused';
    end if;
    return v_order;
  end if;

  insert into public.orders (
    user_id, total, payment_method, shipping_name, shipping_phone,
    shipping_city, shipping_address, notes, checkout_request_id, checkout_request_hash
  ) values (
    v_user, 0, p_payment_method, trim(p_name), trim(p_phone),
    trim(p_city), trim(p_address), nullif(trim(coalesce(p_notes, '')), ''),
    p_request_id, v_request_hash
  ) returning id into v_order;

  -- Aggregate duplicate product lines and lock products in UUID order to avoid
  -- deadlocks when two customers check out the same products in a different order.
  for v_item in
    select product_id, sum(quantity)::integer as quantity
      from jsonb_to_recordset(p_items) as x(product_id uuid, quantity integer)
     group by product_id
     order by product_id
  loop
    v_pid := v_item.product_id;
    v_qty := v_item.quantity;
    if v_qty is null or v_qty < 1 or v_qty > 99 then raise exception 'bad_quantity'; end if;

    select * into v_prod from public.products
     where id = v_pid and is_active
     for update;
    if not found then raise exception 'product_unavailable'; end if;
    if v_prod.stock < v_qty then raise exception 'out_of_stock'; end if;

    if v_currency is null then
      v_currency := v_prod.currency;
    elsif v_currency <> v_prod.currency then
      raise exception 'mixed_currency';
    end if;

    v_unit_price := v_prod.price;
    if v_prod.discount_type is not null
       and v_prod.discount_value is not null
       and (v_prod.discount_starts_on is null or v_prod.discount_starts_on <= current_date)
       and (v_prod.discount_ends_on is null or v_prod.discount_ends_on >= current_date) then
      if v_prod.discount_type = 'percentage' then
        v_unit_price := round(v_prod.price * (1 - least(v_prod.discount_value, 100) / 100), 2);
      elsif v_prod.discount_type = 'fixed' then
        v_unit_price := greatest(0, v_prod.price - v_prod.discount_value);
      end if;
    end if;

    update public.products set stock = stock - v_qty where id = v_prod.id;
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, free_shipping)
      values (v_order, v_prod.id, v_prod.name_ar, v_unit_price, v_qty, coalesce(v_prod.free_shipping, false));
    v_total := v_total + v_unit_price * v_qty;
  end loop;

  update public.orders set total = v_total, currency = v_currency where id = v_order;
  return v_order;
end;
$function$;

create or replace function public.place_order_with_coupon(
  p_items jsonb,
  p_name text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text,
  p_payment_method text,
  p_coupon text,
  p_request_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_order uuid;
  v_total numeric(12,2);
  v_currency text;
  v_off numeric(12,2);
  v_existing_coupon text;
begin
  if length(trim(coalesce(p_coupon, ''))) = 0 then raise exception 'coupon_invalid'; end if;

  v_order := public.place_order(
    p_items, p_name, p_phone, p_city, p_address, p_notes, p_payment_method,
    p_request_id, upper(trim(p_coupon))
  );

  select total, currency, coupon_code
    into v_total, v_currency, v_existing_coupon
    from public.orders where id = v_order;

  if v_existing_coupon is not null then
    if v_existing_coupon <> upper(trim(p_coupon)) then raise exception 'checkout_request_key_reused'; end if;
    return v_order;
  end if;

  v_off := public.coupon_discount(p_coupon, v_total, v_currency, v_order);
  update public.orders set total = v_total - v_off, discount_amount = v_off,
         coupon_code = upper(trim(p_coupon)) where id = v_order;
  return v_order;
end;
$function$;

revoke all on function public.place_order(jsonb, text, text, text, text, text, text, uuid, text) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text, uuid, text) to authenticated;
revoke all on function public.place_order_with_coupon(jsonb, text, text, text, text, text, text, text, uuid) from public, anon;
grant execute on function public.place_order_with_coupon(jsonb, text, text, text, text, text, text, text, uuid) to authenticated;

notify pgrst, 'reload schema';
