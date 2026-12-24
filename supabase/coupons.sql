-- Coupons, first-order discount and points redemption (100 points = 5 USD).
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code = upper(code) and code ~ '^[A-Z0-9-]{3,24}$'),
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  min_total numeric(12,2) not null default 0 check (min_total >= 0),  -- USD
  first_order_only boolean not null default false,
  max_uses integer check (max_uses > 0),
  ends_on date,
  is_active boolean not null default true,
  user_id uuid references public.profiles (id) on delete cascade,     -- personal coupon
  created_at timestamptz not null default now(),
  check (discount_type <> 'percentage' or discount_value < 100)
);
alter table public.coupons enable row level security;
drop policy if exists "admins manage coupons" on public.coupons;
create policy "admins manage coupons" on public.coupons
  for all using (public.is_admin()) with check (public.is_admin());
revoke all on public.coupons from anon;
grant select, insert, update, delete on public.coupons to authenticated;

alter table public.orders
  add column if not exists coupon_code text,
  add column if not exists discount_amount numeric(12,2) not null default 0;

insert into public.coupons (code, discount_type, discount_value, first_order_only)
values ('WELCOME10', 'percentage', 10, true) on conflict (code) do nothing;

-- Returns the discount for the signed-in customer, or raises the reason it does not apply.
create or replace function public.coupon_discount(
  p_code text, p_total numeric, p_currency text, p_exclude uuid default null)
returns numeric language plpgsql security definer set search_path = public as $$
declare c public.coupons%rowtype; v_uses integer;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into c from public.coupons where code = upper(trim(p_code)) for update;
  if not found or not c.is_active or (c.user_id is not null and c.user_id <> auth.uid()) then
    raise exception 'coupon_invalid';
  end if;
  if c.ends_on is not null and c.ends_on < current_date then raise exception 'coupon_expired'; end if;
  if (c.discount_type = 'fixed' or c.min_total > 0) and p_currency <> 'USD' then raise exception 'coupon_currency'; end if;
  if p_total < c.min_total then raise exception 'coupon_min_total'; end if;
  if c.first_order_only and exists (
       select 1 from public.orders where user_id = auth.uid() and status <> 'cancelled'
          and id is distinct from p_exclude) then
    raise exception 'coupon_first_order';
  end if;
  -- one use per customer; cancelled orders free the coupon
  if exists (select 1 from public.orders where user_id = auth.uid() and coupon_code = c.code
               and status <> 'cancelled' and id is distinct from p_exclude) then
    raise exception 'coupon_used';
  end if;
  select count(*) into v_uses from public.orders
   where coupon_code = c.code and status <> 'cancelled' and id is distinct from p_exclude;
  if c.max_uses is not null and v_uses >= c.max_uses then raise exception 'coupon_used'; end if;
  return least(p_total, case when c.discount_type = 'percentage'
                             then round(p_total * c.discount_value / 100, 2) else c.discount_value end);
end;
$$;

-- Same checkout as place_order, then applies the coupon in the same transaction.
create or replace function public.place_order_with_coupon(
  p_items jsonb, p_name text, p_phone text, p_city text, p_address text,
  p_notes text, p_payment_method text, p_coupon text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_order uuid; v_total numeric(12,2); v_currency text; v_off numeric(12,2);
begin
  v_order := public.place_order(p_items, p_name, p_phone, p_city, p_address, p_notes, p_payment_method);
  select total, currency into v_total, v_currency from public.orders where id = v_order;
  v_off := public.coupon_discount(p_coupon, v_total, v_currency, v_order);
  update public.orders set total = v_total - v_off, discount_amount = v_off,
         coupon_code = upper(trim(p_coupon)) where id = v_order;
  return v_order;
end;
$$;

create or replace function public.redeem_points()
returns text language plpgsql security definer set search_path = public as $$
declare v_code text := 'PT-' || upper(substr(md5(gen_random_uuid()::text), 1, 10));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.profiles set points = points - 100 where id = auth.uid() and points >= 100;
  if not found then raise exception 'not_enough_points'; end if;
  insert into public.points_ledger (user_id, delta, reason) values (auth.uid(), -100, 'redeem');
  insert into public.coupons (code, discount_type, discount_value, max_uses, user_id)
  values (v_code, 'fixed', 5, 1, auth.uid());
  return v_code;
end;
$$;

create or replace function public.my_coupons()
returns table (code text, discount_value numeric, used boolean)
language sql stable security definer set search_path = public as $$
  select c.code, c.discount_value,
         exists (select 1 from public.orders o where o.coupon_code = c.code and o.status <> 'cancelled')
    from public.coupons c where c.user_id = auth.uid() order by c.created_at desc;
$$;

revoke all on function public.coupon_discount(text, numeric, text, uuid) from public, anon;
revoke all on function public.place_order_with_coupon(jsonb, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.redeem_points() from public, anon;
revoke all on function public.my_coupons() from public, anon;
grant execute on function public.coupon_discount(text, numeric, text, uuid) to authenticated;
grant execute on function public.place_order_with_coupon(jsonb, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.redeem_points() to authenticated;
grant execute on function public.my_coupons() to authenticated;
notify pgrst, 'reload schema';
