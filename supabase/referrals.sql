-- Referrals. Run once in Supabase: SQL Editor > New query > paste > Run.
-- Rewards (given when the invited friend's FIRST order is marked delivered):
--   inviter +10 points, friend +5 points. Change the numbers below to adjust.

-- 1) At signup, remember who invited the new user (optional referral_code in signup data).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ref uuid;
  v_code text := upper(trim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')));
begin
  if v_code <> '' then
    select id into v_ref from public.profiles where referral_code = v_code;
  end if;
  insert into public.profiles (id, full_name, referral_code, referred_by)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    upper(substr(md5(random()::text || new.id::text), 1, 8)),
    v_ref
  );
  return new;
end;
$$;

-- 2) Order points + one-time referral bonus on the friend's first delivered order.
create or replace function public.award_points_on_delivery()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_points integer;
  v_referrer uuid;
begin
  if new.status = 'delivered' and old.status is distinct from 'delivered' and old.points_earned = 0 then
    v_points := case when new.currency = 'SYP' then floor(new.total / 10000) else floor(new.total) end;
    new.points_earned := v_points;
    if v_points > 0 then
      insert into public.points_ledger (user_id, delta, reason, order_id)
        values (new.user_id, v_points, 'order_delivered', new.id);
      update public.profiles set points = points + v_points where id = new.user_id;
    end if;

    select referred_by into v_referrer from public.profiles where id = new.user_id;
    if v_referrer is not null
       and v_referrer <> new.user_id
       and not exists (select 1 from public.points_ledger
                        where user_id = new.user_id and reason = 'referral_welcome') then
      insert into public.points_ledger (user_id, delta, reason, order_id)
        values (v_referrer, 10, 'referral_inviter', new.id),
               (new.user_id, 5, 'referral_welcome', new.id);
      update public.profiles set points = points + 10 where id = v_referrer;
      update public.profiles set points = points + 5 where id = new.user_id;
    end if;
  end if;
  return new;
end;
$$;
