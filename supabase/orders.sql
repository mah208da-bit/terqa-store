-- Orders: safe checkout, payments (Sham Cash or cash on delivery), stock and loyalty points.
-- Run once in Supabase: SQL Editor > New query > paste > Run.

-- ---------- Free delivery flag per product ----------
alter table public.products add column if not exists free_shipping boolean not null default false;

-- ---------- Payment columns ----------
alter table public.orders
  add column if not exists payment_method text not null default 'cod'
    check (payment_method in ('cod', 'sham_cash')),
  add column if not exists payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'submitted', 'paid')),
  add column if not exists payment_reference text;

-- ---------- Store settings (Sham Cash account shown to customers) ----------
create table if not exists public.store_settings (
  key text primary key,
  value text not null default ''
);
alter table public.store_settings enable row level security;

drop policy if exists "settings are public" on public.store_settings;
create policy "settings are public" on public.store_settings
  for select using (true);
drop policy if exists "admins manage settings" on public.store_settings;
create policy "admins manage settings" on public.store_settings
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.store_settings to anon, authenticated;
grant insert, update, delete on public.store_settings to authenticated;

insert into public.store_settings (key, value) values
  ('sham_cash_account', '9bc596eebaa66959541494e49f8d3828'),
  ('sham_cash_name', ''),
  ('sham_cash_note', '')
on conflict (key) do nothing;

-- ---------- Checkout ----------
-- Customers can no longer insert orders directly; they must use place_order(),
-- which reads real prices and stock from the products table.
drop policy if exists "create own pending orders" on public.orders;
drop policy if exists "add items to own pending orders" on public.order_items;
revoke insert on public.orders, public.order_items from authenticated, anon;

drop function if exists public.place_order(jsonb, text, text, text, text, text);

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
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'empty_cart';
  end if;
  if p_payment_method not in ('cod', 'sham_cash') then
    raise exception 'bad_payment_method';
  end if;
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
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'bad_quantity';
    end if;

    select * into v_prod from public.products
      where id = v_pid and is_active for update;
    if not found then
      raise exception 'product_unavailable';
    end if;
    if v_prod.stock < v_qty then
      raise exception 'out_of_stock';
    end if;
    if v_currency is null then
      v_currency := v_prod.currency;
    elsif v_currency <> v_prod.currency then
      raise exception 'mixed_currency';
    end if;

    update public.products set stock = stock - v_qty where id = v_prod.id;
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
      values (v_order, v_prod.id, v_prod.name_ar, v_prod.price, v_qty);
    v_total := v_total + v_prod.price * v_qty;
  end loop;

  update public.orders set total = v_total, currency = v_currency where id = v_order;
  return v_order;
end;
$$;

revoke all on function public.place_order(jsonb, text, text, text, text, text, text) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text) to authenticated;

-- Customer sends the Sham Cash transaction number for their own order.
create or replace function public.submit_payment_reference(p_order uuid, p_reference text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if length(trim(coalesce(p_reference, ''))) < 3 or length(p_reference) > 100 then
    raise exception 'bad_reference';
  end if;

  update public.orders
     set payment_reference = trim(p_reference), payment_status = 'submitted'
   where id = p_order
     and user_id = auth.uid()
     and payment_method = 'sham_cash'
     and payment_status in ('unpaid', 'submitted');
  if not found then
    raise exception 'order_not_found';
  end if;
end;
$$;

revoke all on function public.submit_payment_reference(uuid, text) from public, anon;
grant execute on function public.submit_payment_reference(uuid, text) to authenticated;

-- ---------- Loyalty points ----------
-- When an admin marks an order as delivered, the customer earns
-- 1 point per 1 USD (or per 10,000 SYP). Change the numbers here to adjust the rate.
create or replace function public.award_points_on_delivery()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_points integer;
begin
  if new.status = 'delivered' and old.status is distinct from 'delivered' and old.points_earned = 0 then
    v_points := case when new.currency = 'SYP' then floor(new.total / 10000) else floor(new.total) end;
    new.points_earned := v_points;
    if v_points > 0 then
      insert into public.points_ledger (user_id, delta, reason, order_id)
        values (new.user_id, v_points, 'order_delivered', new.id);
      update public.profiles set points = points + v_points where id = new.user_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_award_points on public.orders;
create trigger orders_award_points
  before update on public.orders
  for each row execute function public.award_points_on_delivery();
