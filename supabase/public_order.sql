-- What anyone scanning a parcel may see. No phone, address or notes.
-- The full order id (random uuid, only inside the QR) is required.
create or replace function public.public_order(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'name', o.shipping_name, 'status', o.status, 'created_at', o.created_at,
    'total', o.total, 'currency', o.currency, 'paid', o.payment_status = 'paid',
    'company', o.shipping_company_name, 'tracking', o.shipping_tracking_number,
    'items', coalesce((select jsonb_agg(jsonb_build_object('name', i.product_name, 'quantity', i.quantity))
                         from public.order_items i where i.order_id = o.id), '[]'::jsonb))
    from public.orders o
   where o.id = p_id and o.deleted_at is null;
$$;
revoke all on function public.public_order(uuid) from public;
grant execute on function public.public_order(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
