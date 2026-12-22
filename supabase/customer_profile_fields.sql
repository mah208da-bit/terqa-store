-- TERQA customer account profile fields.
-- Run once in Supabase SQL Editor.
alter table public.profiles
  add column if not exists city text,
  add column if not exists address text;

grant update (full_name, phone, city, address) on public.profiles to authenticated;
