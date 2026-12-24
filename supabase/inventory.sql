-- Smart inventory: restock cancelled orders, quick stock changes, 30-day sales.
create or replace function public.restock_on_cancel()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_sign integer;
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then v_sign := 1;
  elsif old.status = 'cancelled' and new.status is distinct from 'cancelled' then v_sign := -1;
  else return new;
  end if;
  -- Re-opening a cancelled order fails (stock >= 0 check) if the items were sold meanwhile.
  update public.products p set stock = p.stock + v_sign * i.qty
    from (select product_id, sum(quantity) as qty from public.order_items
           where order_id = new.id and product_id is not null group by product_id) i
   where p.id = i.product_id;
  return new;
end;
$$;
drop trigger if exists orders_restock on public.orders;
create trigger orders_restock after update of status on public.orders
  for each row execute function public.restock_on_cancel();

create or replace function public.adjust_stock(p_product uuid, p_delta integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v_stock integer;
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  update public.products set stock = stock + p_delta
   where id = p_product and stock + p_delta >= 0 returning stock into v_stock;
  if v_stock is null then raise exception 'bad_stock'; end if;
  return v_stock;
end;
$$;

create or replace function public.sales_last_30_days()
returns table (product_id uuid, sold bigint)
language sql stable security definer set search_path = public as $$
  select i.product_id, sum(i.quantity) from public.order_items i
    join public.orders o on o.id = i.order_id
   where public.is_admin() and o.status <> 'cancelled' and o.created_at > now() - interval '30 days'
     and i.product_id is not null
   group by i.product_id;
$$;
revoke all on function public.adjust_stock(uuid, integer) from public, anon;
revoke all on function public.sales_last_30_days() from public, anon;
grant execute on function public.adjust_stock(uuid, integer) to authenticated;
grant execute on function public.sales_last_30_days() to authenticated;
notify pgrst, 'reload schema';
