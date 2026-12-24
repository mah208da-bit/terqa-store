-- Homepage: best sellers, newsletter, three more categories.
create or replace function public.best_sellers(p_limit integer default 10)
returns table (product_id uuid, sold bigint)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(sum(i.quantity) filter (where o.id is not null), 0)::bigint
    from public.products p
    left join public.order_items i on i.product_id = p.id
    left join public.orders o on o.id = i.order_id and o.status <> 'cancelled' and o.deleted_at is null
   where p.is_active
   group by p.id
   order by 2 desc, p.created_at desc
   limit least(greatest(p_limit, 1), 20);
$$;
grant execute on function public.best_sellers(integer) to anon, authenticated;

create table if not exists public.subscribers (
  email text primary key check (email = lower(email) and length(email) <= 200 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  created_at timestamptz not null default now()
);
alter table public.subscribers enable row level security;
drop policy if exists "admins read subscribers" on public.subscribers;
create policy "admins read subscribers" on public.subscribers for select to authenticated using (public.is_admin());
revoke all on public.subscribers from anon, authenticated;
grant select on public.subscribers to authenticated;

create or replace function public.subscribe(p_email text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.subscribers (email) values (lower(trim(p_email))) on conflict do nothing;
end;
$$;
grant execute on function public.subscribe(text) to anon, authenticated;

insert into public.categories (slug, name_ar, name_en, sort_order) values
  ('sports', 'الرياضة واللياقة', 'Sports and fitness', 7),
  ('stationery', 'القرطاسية والمكتبية', 'Stationery and office', 8),
  ('pets', 'مستلزمات الحيوانات الأليفة', 'Pet supplies', 9)
on conflict (slug) do nothing;
notify pgrst, 'reload schema';
