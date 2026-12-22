-- TERQA manual shipping management.
-- Run once in Supabase SQL Editor after the existing store schema/orders.sql.

create table if not exists public.shipping_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  tracking_url text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.orders
  add column if not exists shipping_company_id uuid references public.shipping_companies(id) on delete set null,
  add column if not exists shipping_company_name text,
  add column if not exists shipping_company_phone text,
  add column if not exists shipping_tracking_url text,
  add column if not exists shipping_tracking_number text,
  add column if not exists shipping_expected_date date,
  add column if not exists shipping_note text,
  add column if not exists shipping_handed_at timestamptz;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('pending', 'confirmed', 'shipped', 'in_transit', 'delivered', 'cancelled'));

create index if not exists shipping_companies_active_idx
  on public.shipping_companies (is_active, name);
create index if not exists orders_shipping_company_idx
  on public.orders (shipping_company_id);

alter table public.shipping_companies enable row level security;

drop policy if exists "admins manage shipping companies" on public.shipping_companies;
create policy "admins manage shipping companies" on public.shipping_companies
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.shipping_companies to authenticated;
