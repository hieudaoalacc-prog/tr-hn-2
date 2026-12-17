-- Run this once in Supabase: SQL Editor > New query > paste this file > Run.
-- This uses only the Supabase Free plan.

create table if not exists public.rooms (
  id text primary key,
  code text not null,
  addr text not null,
  dist text not null default '',
  type text not null default 'Khép kín',
  price bigint not null,
  area text not null default '',
  beds text not null default '',
  wash text not null default '',
  ev text not null default '',
  pet text not null default '',
  fur jsonb not null default '[]'::jsonb,
  ut jsonb not null default '[]'::jsonb,
  fee text not null default '',
  description text not null default '',
  imgs jsonb not null default '[]'::jsonb,
  vid text,
  ok boolean not null default true,
  created_at bigint not null
);

create index if not exists rooms_created_at_idx on public.rooms (created_at desc);

create table if not exists public.app_meta (
  key text primary key,
  value text not null
);

alter table public.rooms enable row level security;
alter table public.app_meta enable row level security;

-- The Vercel API uses the server-only service-role secret. Browser visitors
-- have no direct database permission.
revoke all on table public.rooms from anon, authenticated;
revoke all on table public.app_meta from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'room-media',
  'room-media',
  true,
  4194304,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']
)
on conflict (id) do update
set public = true, file_size_limit = 4194304;
