-- أكتر من صورة وفيديو لكل منتج. آمن يتشغل أكتر من مرة.
alter table public.products
  add column if not exists extra_images text[] not null default '{}',
  add column if not exists video_url text;
notify pgrst, 'reload schema';
