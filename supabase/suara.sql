-- Suara Dea tersimpan. Aman diulang. Jalankan di Supabase > SQL Editor.
alter table public.ai_messages add column if not exists suara jsonb;
-- Bucket privat, tanpa policy: hanya Worker (service key) yang bisa membaca/menulis.
insert into storage.buckets (id, name, public) values ('dea-suara', 'dea-suara', false)
on conflict (id) do update set public = false;
