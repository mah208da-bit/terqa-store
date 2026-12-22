-- TERQA order trash. Run once in Supabase SQL Editor.
alter table public.orders
  add column if not exists deleted_at timestamptz;

create index if not exists orders_deleted_at_created_idx
  on public.orders (deleted_at, created_at desc);

create or replace function public.move_order_to_trash(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_orders() then
    raise exception 'not_authorized';
  end if;
  update public.orders set deleted_at = now()
   where id = p_order_id and deleted_at is null;
  if not found then raise exception 'order_not_found'; end if;
end;
$$;

create or replace function public.restore_order_from_trash(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_manage_orders() then
    raise exception 'not_authorized';
  end if;
  update public.orders set deleted_at = null
   where id = p_order_id and deleted_at is not null;
  if not found then raise exception 'order_not_found'; end if;
end;
$$;

create or replace function public.permanently_delete_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin_only';
  end if;
  delete from public.orders
   where id = p_order_id and deleted_at is not null;
  if not found then raise exception 'order_not_in_trash'; end if;
end;
$$;

revoke all on function public.move_order_to_trash(uuid) from public, anon;
revoke all on function public.restore_order_from_trash(uuid) from public, anon;
revoke all on function public.permanently_delete_order(uuid) from public, anon;
grant execute on function public.move_order_to_trash(uuid) to authenticated;
grant execute on function public.restore_order_from_trash(uuid) to authenticated;
grant execute on function public.permanently_delete_order(uuid) to authenticated;
