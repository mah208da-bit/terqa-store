-- Gives the Data API roles access to the store tables.
-- Row level security (policies in schema.sql) still decides which rows each person can see.
-- Safe to run more than once.

grant usage on schema public to anon, authenticated;

-- Public catalogue
grant select on public.categories, public.products to anon, authenticated;
grant insert, update, delete on public.categories, public.products to authenticated;

-- Profiles: read own, edit only name and phone
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- Orders and points
grant select, insert on public.orders to authenticated;
grant update on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant select on public.points_ledger to authenticated;
