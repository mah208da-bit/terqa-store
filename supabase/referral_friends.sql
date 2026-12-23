-- Lets a signed-in customer see who joined with their invite code.
-- Returns first name only: no email, phone or ids of other customers.
create or replace function public.my_referrals()
returns table (friend_name text, joined_at timestamptz, rewarded boolean)
language sql
stable
security definer
set search_path = public
as $$
  select
    nullif(split_part(trim(coalesce(p.full_name, '')), ' ', 1), ''),
    p.created_at,
    exists (select 1 from public.points_ledger l
             where l.user_id = p.id and l.reason = 'referral_welcome')
  from public.profiles p
  where auth.uid() is not null and p.referred_by = auth.uid()
  order by p.created_at desc
  limit 50;
$$;

revoke all on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;
