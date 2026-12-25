-- Customers the admin removed from the list. The account itself is kept, so it can be restored.
create table if not exists public.hidden_customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  hidden_at timestamptz not null default now()
);
alter table public.hidden_customers enable row level security;
create policy "admins manage hidden customers" on public.hidden_customers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.hidden_customers from anon, authenticated;
grant select, insert, delete on public.hidden_customers to authenticated;
notify pgrst, 'reload schema';
