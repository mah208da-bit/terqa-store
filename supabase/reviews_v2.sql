-- Reviews, part 2: up to 3 photos, "helpful" votes, store replies, card ratings.
-- Run after reviews.sql.
alter table public.reviews
  add column if not exists image_paths text[] not null default '{}',
  add column if not exists reply text check (char_length(reply) <= 1000);
update public.reviews set image_paths = array[image_path]
 where image_path is not null and image_paths = '{}';

create table if not exists public.review_votes (
  review_id uuid not null references public.reviews (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (review_id, user_id)
);
alter table public.review_votes enable row level security;
revoke all on public.review_votes from anon, authenticated;

create or replace function public.product_reviews(p_product uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'can_review', public.has_received(p_product),
    'is_admin', public.is_admin(),
    'signed_in', auth.uid() is not null,
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id,
               'name', nullif(split_part(trim(coalesce(p.full_name, '')), ' ', 1), ''),
               'rating', r.rating, 'comment', r.comment, 'images', r.image_paths, 'reply', r.reply,
               'helpful', (select count(*) from public.review_votes v where v.review_id = r.id),
               'voted', exists (select 1 from public.review_votes v where v.review_id = r.id and v.user_id = auth.uid()),
               'hidden', r.is_hidden, 'mine', coalesce(r.user_id = auth.uid(), false),
               'created_at', r.created_at) order by r.created_at desc)
        from public.reviews r join public.profiles p on p.id = r.user_id
       where r.product_id = p_product and (not r.is_hidden or public.is_admin())
    ), '[]'::jsonb));
$$;

drop function if exists public.submit_review(uuid, integer, text, text);
create or replace function public.submit_review(
  p_product uuid, p_rating integer, p_comment text default null, p_image_paths text[] default '{}')
returns void language plpgsql security definer set search_path = public as $$
declare v_paths text[] := coalesce(p_image_paths, '{}');
begin
  if auth.uid() is null or not public.has_received(p_product) then
    raise exception 'not_allowed';
  end if;
  if cardinality(v_paths) > 3 or exists (
       select 1 from unnest(v_paths) x
        where x is null or x not like auth.uid()::text || '/%') then
    raise exception 'bad_image';
  end if;
  insert into public.reviews (product_id, user_id, rating, comment, image_paths)
  values (p_product, auth.uid(), p_rating, nullif(trim(coalesce(p_comment, '')), ''), v_paths)
  on conflict (product_id, user_id) do update
    set rating = excluded.rating, comment = excluded.comment,
        image_paths = case when cardinality(excluded.image_paths) = 0
                           then reviews.image_paths else excluded.image_paths end;
end;
$$;

create or replace function public.toggle_review_helpful(p_review uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (
       select 1 from public.reviews where id = p_review and not is_hidden and user_id <> auth.uid()) then
    raise exception 'not_allowed';
  end if;
  delete from public.review_votes where review_id = p_review and user_id = auth.uid();
  if not found then
    insert into public.review_votes (review_id, user_id) values (p_review, auth.uid());
  end if;
end;
$$;

create or replace function public.reply_review(p_review uuid, p_reply text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_allowed'; end if;
  update public.reviews set reply = nullif(trim(coalesce(p_reply, '')), '') where id = p_review;
end;
$$;

create or replace function public.review_summaries()
returns table (product_id uuid, average numeric, total bigint)
language sql stable security definer set search_path = public as $$
  select product_id, round(avg(rating), 1), count(*) from public.reviews
   where not is_hidden group by product_id;
$$;

revoke all on function public.submit_review(uuid, integer, text, text[]) from public, anon;
revoke all on function public.toggle_review_helpful(uuid) from public, anon;
revoke all on function public.reply_review(uuid, text) from public, anon;
grant execute on function public.submit_review(uuid, integer, text, text[]) to authenticated;
grant execute on function public.toggle_review_helpful(uuid) to authenticated;
grant execute on function public.reply_review(uuid, text) to authenticated;
grant execute on function public.review_summaries() to anon, authenticated;
notify pgrst, 'reload schema';
