-- Let customers hide orders from their own account list without deleting store records.
create table if not exists public.hidden_customer_orders (
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key (user_id, order_id)
);

alter table public.hidden_customer_orders enable row level security;

drop policy if exists "customers read own hidden orders" on public.hidden_customer_orders;
create policy "customers read own hidden orders" on public.hidden_customer_orders
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "customers hide own orders" on public.hidden_customer_orders;
create policy "customers hide own orders" on public.hidden_customer_orders
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = auth.uid()
    )
  );

drop policy if exists "customers unhide own orders" on public.hidden_customer_orders;
create policy "customers unhide own orders" on public.hidden_customer_orders
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.hidden_customer_orders to authenticated;
