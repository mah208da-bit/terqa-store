-- Product suggestions from the customer's own purchases, favorites and viewed items.
-- Returns product ids only; no customer data leaves the function.
create or replace function public.recommended_products(
  p_product uuid default null, p_seen uuid[] default '{}', p_limit integer default 4)
returns setof uuid language sql stable security definer set search_path = public as $$
  with bought as (
    select distinct i.product_id from public.orders o join public.order_items i on i.order_id = o.id
     where o.user_id = auth.uid() and o.status <> 'cancelled' and i.product_id is not null
  ),
  signals as (
    select product_id as id, 3 as weight from bought
    union all select product_id, 2 from public.favorites where user_id = auth.uid()
    union all select unnest(p_seen[1:20]), 1
    union all select p_product, 5 where p_product is not null
  ),
  liked as (
    select p.category_id, sum(s.weight) as weight from signals s
      join public.products p on p.id = s.id
     where p.category_id is not null group by p.category_id
  ),
  -- bought together: counted only when at least two different customers did it
  together as (
    select b.product_id as id, count(distinct o.user_id) as buyers
      from public.order_items a
      join public.order_items b on b.order_id = a.order_id and b.product_id <> a.product_id
      join public.orders o on o.id = a.order_id and o.status <> 'cancelled'
     where a.product_id = p_product group by b.product_id having count(distinct o.user_id) >= 2
  ),
  popular as (
    select i.product_id as id, sum(i.quantity) as sold from public.order_items i
      join public.orders o on o.id = i.order_id and o.status <> 'cancelled' group by i.product_id
  )
  select p.id from public.products p
    left join liked l on l.category_id = p.category_id
    left join together t on t.id = p.id
    left join popular s on s.id = p.id
   where p.is_active and p.stock > 0
     and p.id is distinct from p_product
     and p.id not in (select product_id from bought where product_id is not null)
   order by coalesce(t.buyers, 0) desc, coalesce(l.weight, 0) desc, coalesce(s.sold, 0) desc, p.created_at desc
   limit least(greatest(p_limit, 1), 12);
$$;
revoke all on function public.recommended_products(uuid, uuid[], integer) from public;
grant execute on function public.recommended_products(uuid, uuid[], integer) to anon, authenticated;
notify pgrst, 'reload schema';
