-- Admin statistics. Days are Syria days; trashed orders are excluded.
create or replace function public.admin_stats(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_today date := (now() at time zone 'Asia/Damascus')::date;
  v_from date;
  result jsonb;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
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
