-- Product reviews: only customers with a delivered order may review.
-- All access goes through the functions below; the table itself is closed.
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  image_path text,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);
alter table public.reviews enable row level security;
revoke all on public.reviews from anon, authenticated;

create or replace function public.has_received(p_product uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.orders o join public.order_items i on i.order_id = o.id
     where o.user_id = auth.uid() and i.product_id = p_product
       and o.status = 'delivered' and o.deleted_at is null);
$$;

create or replace function public.product_reviews(p_product uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'can_review', public.has_received(p_product),
    'is_admin', public.is_admin(),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id,
               'name', nullif(split_part(trim(coalesce(p.full_name, '')), ' ', 1), ''),
               'rating', r.rating, 'comment', r.comment, 'image_path', r.image_path,
               'hidden', r.is_hidden, 'mine', coalesce(r.user_id = auth.uid(), false),
               'created_at', r.created_at) order by r.created_at desc)
        from public.reviews r join public.profiles p on p.id = r.user_id
       where r.product_id = p_product and (not r.is_hidden or public.is_admin())
    ), '[]'::jsonb));
$$;

create or replace function public.submit_review(
  p_product uuid, p_rating integer, p_comment text default null, p_image_path text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_received(p_product) then
    raise exception 'not_allowed';
  end if;
  if p_image_path is not null and p_image_path not like auth.uid()::text || '/%' then
    raise exception 'bad_image';
  end if;
  insert into public.reviews (product_id, user_id, rating, comment, image_path)
  values (p_product, auth.uid(), p_rating, nullif(trim(coalesce(p_comment, '')), ''), p_image_path)
  on conflict (product_id, user_id) do update
    set rating = excluded.rating, comment = excluded.comment,
        image_path = coalesce(excluded.image_path, reviews.image_path);
end;
$$;

create or replace function public.set_review_hidden(p_review uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  update public.reviews set is_hidden = p_hidden where id = p_review;
end;
$$;

revoke all on function public.has_received(uuid) from public, anon;
revoke all on function public.submit_review(uuid, integer, text, text) from public, anon;
revoke all on function public.set_review_hidden(uuid, boolean) from public, anon;
grant execute on function public.has_received(uuid) to authenticated;
grant execute on function public.submit_review(uuid, integer, text, text) to authenticated;
grant execute on function public.set_review_hidden(uuid, boolean) to authenticated;
grant execute on function public.product_reviews(uuid) to anon, authenticated;

-- Review photos: public to view, upload only into your own folder after a delivery.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reviews', 'reviews', true, 3145728, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "customers upload review photos" on storage.objects;
create policy "customers upload review photos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'reviews'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.orders o
                 where o.user_id = auth.uid() and o.status = 'delivered'));
