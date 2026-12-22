-- TERQA product promotions and stock alerts.
-- Run once in Supabase SQL Editor after schema.sql and orders.sql.

alter table public.order_items
  add column if not exists free_shipping boolean not null default false;

alter table public.products
  add column if not exists discount_type text,
  add column if not exists discount_value numeric(12,2),
  add column if not exists discount_starts_on date,
  add column if not exists discount_ends_on date,
  add column if not exists min_stock integer not null default 3;

alter table public.products
  drop constraint if exists products_discount_type_check,
  add constraint products_discount_type_check
    check (discount_type is null or discount_type in ('percentage', 'fixed')),
  drop constraint if exists products_discount_value_check,
  add constraint products_discount_value_check
    check (discount_value is null or discount_value > 0),
  drop constraint if exists products_min_stock_check,
  add constraint products_min_stock_check
    check (min_stock >= 0),
  drop constraint if exists products_discount_dates_check,
  add constraint products_discount_dates_check
    check (discount_starts_on is null or discount_ends_on is null or discount_ends_on >= discount_starts_on);

-- Checkout always calculates the current discount from the database.
-- Remove both historical overloads so an older six-argument checkout cannot remain callable.
drop function if exists public.place_order(jsonb, text, text, text, text, text);
drop function if exists public.place_order(jsonb, text, text, text, text, text, text);

create or replace function public.place_order(
  p_items jsonb,
  p_name text,
  p_phone text,
  p_city text,
  p_address text,
  p_notes text default null,
  p_payment_method text default 'cod'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_order uuid;
  v_total numeric(12, 2) := 0;
  v_currency text;
  v_qty integer;
  v_pid uuid;
  v_prod public.products%rowtype;
  v_item jsonb;
  v_unit_price numeric(12, 2);
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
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

  insert into public.orders (
    user_id, total, payment_method, shipping_name, shipping_phone,
    shipping_city, shipping_address, notes
  ) values (
    v_user, 0, p_payment_method, trim(p_name), trim(p_phone),
    trim(p_city), trim(p_address), nullif(trim(coalesce(p_notes, '')), '')
  ) returning id into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_pid := (v_item ->> 'product_id')::uuid;
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 99 then raise exception 'bad_quantity'; end if;

    select * into v_prod from public.products
      where id = v_pid and is_active for update;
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
$$;

revoke all on function public.place_order(jsonb, text, text, text, text, text, text) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text) to authenticated;
