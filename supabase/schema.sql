-- TERQA store schema. Run once in Supabase: SQL Editor > New query > paste > Run.

-- ---------- Tables ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  points integer not null default 0 check (points >= 0),
  referral_code text unique not null,
  referred_by uuid references public.profiles (id),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_ar text not null,
  name_en text not null,
  sort_order integer not null default 0
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  slug text unique not null,
  name_ar text not null,
  name_en text not null,
  description_ar text,
  description_en text,
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'USD',
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_method text not null default 'cod',
  total numeric(12, 2) not null check (total >= 0),
  currency text not null default 'USD',
  shipping_name text not null,
  shipping_phone text not null,
  shipping_city text not null,
  shipping_address text not null,
  notes text,
  points_earned integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0)
);

create table public.points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta integer not null,
  reason text not null,
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now()
);

create index on public.products (category_id);
create index on public.orders (user_id, created_at desc);
create index on public.order_items (order_id);
create index on public.points_ledger (user_id, created_at desc);

-- ---------- Helpers ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Create a profile (with a referral code) whenever a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, referral_code)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    upper(substr(md5(random()::text || new.id::text), 1, 8))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Row level security ----------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.points_ledger enable row level security;

-- Catalogue: anyone can read, only admins can change.
create policy "categories are public" on public.categories
  for select using (true);
create policy "admins manage categories" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "active products are public" on public.products
  for select using (is_active or public.is_admin());
create policy "admins manage products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- Profiles: users see and edit only their own name and phone.
create policy "read own profile" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "update own profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone) on public.profiles to authenticated;

-- Orders: customers create and read their own; admins manage all.
create policy "read own orders" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
create policy "create own pending orders" on public.orders
  for insert with check (
    user_id = auth.uid() and status = 'pending' and points_earned = 0
  );
create policy "admins update orders" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

create policy "read own order items" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())
    )
  );
create policy "add items to own pending orders" on public.order_items
  for insert with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = auth.uid() and o.status = 'pending'
    )
  );

-- Points: read-only for customers; written by the server only.
create policy "read own points" on public.points_ledger
  for select using (user_id = auth.uid() or public.is_admin());

-- ---------- Starter categories ----------
insert into public.categories (slug, name_ar, name_en, sort_order) values
  ('fashion', 'الأزياء', 'Fashion', 1),
  ('electronics', 'الإلكترونيات', 'Electronics', 2),
  ('home-kitchen', 'البيت والمطبخ', 'Home and kitchen', 3),
  ('beauty', 'الجمال والعناية', 'Beauty and care', 4),
  ('kids', 'الأطفال', 'Kids', 5),
  ('gifts-food', 'هدايا ومأكولات', 'Gifts and food', 6);
