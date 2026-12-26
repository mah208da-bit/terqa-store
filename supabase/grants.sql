-- Gives the Data API roles access to the store tables.
-- Row level security (policies in schema.sql) still decides which rows each person can see.
-- Safe to run more than once. Keep this file safe to run before OR after staff.sql.

grant usage on schema public to anon, authenticated;

-- Public catalogue
grant select on public.categories, public.products to anon, authenticated;
grant insert, update, delete on public.categories, public.products to authenticated;

-- Profiles: read own, edit only name and phone
grant select on public.profiles to authenticated;
revoke update on public.profiles from public, anon, authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- Orders are created only by the SECURITY DEFINER checkout RPCs.
-- Never grant table-level INSERT/UPDATE/DELETE here: that would let API clients
-- bypass the intended column restrictions or attempt direct order creation.
revoke insert, update, delete on public.orders from public, anon, authenticated;
grant select on public.orders to authenticated;

-- Order managers (admins and explicitly activated order staff) may update only
-- operational fields. Financial totals, ownership, points and customer details
-- remain writable only by trusted database functions.
grant update (
  status,
  payment_status,
  shipping_company_id,
  shipping_company_name,
  shipping_company_phone,
  shipping_tracking_url,
  shipping_tracking_number,
  shipping_expected_date,
  shipping_note,
  shipping_handed_at
) on public.orders to authenticated;

-- Order items are created only inside the checkout RPC; clients are read-only.
revoke insert, update, delete on public.order_items from public, anon, authenticated;
grant select on public.order_items to authenticated;

grant select on public.points_ledger to authenticated;
