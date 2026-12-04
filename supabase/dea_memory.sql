create extension if not exists pgcrypto;

create table if not exists public.dea_memory (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  username text,
  question text,
  answer text,
  created_at timestamptz not null default now()
);

create index if not exists dea_memory_user_created_idx
  on public.dea_memory (user_id, created_at desc);

-- RLS aktif tanpa policy = hanya service_role yang bisa akses (aman untuk server-side)
alter table public.dea_memory enable row level security;
