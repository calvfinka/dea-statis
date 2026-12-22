-- Event otomatis harian (Worker Dea, cron). Aman dijalankan ulang.
-- Tabel ini hanya dipakai Worker (kunci layanan): RLS aktif tanpa kebijakan = anon/authenticated tidak bisa membaca atau menulis.
create table if not exists public.event_auto_harian (
  hari     date primary key,                       -- tanggal WIB; satu baris = satu jalan per hari
  status   text not null default 'running' check (status in ('running','done','failed')),
  mulai    timestamptz not null default now(),
  selesai  timestamptz,
  dibuat   int not null default 0,
  dilewati int not null default 0,
  ringkas  text,
  detail   jsonb
);
alter table public.event_auto_harian enable row level security;

-- Klaim atomik: true = jalan ini boleh bekerja. Hari yang sudah 'done' atau masih 'running' (< 30 menit) tidak bisa diklaim lagi,
-- jadi cron ganda / dijalankan manual dua kali tidak membuat event ganda. Hari yang 'failed' boleh dicoba ulang.
create or replace function public.event_harian_claim(p_hari date)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare n int;
begin
  insert into public.event_auto_harian as t (hari) values (p_hari)
  on conflict (hari) do update
     set status = 'running', mulai = now(), selesai = null
   where t.status = 'failed' or (t.status = 'running' and t.mulai < now() - interval '30 minutes')
  returning 1 into n;
  return n is not null;
end $$;

revoke all on function public.event_harian_claim(date) from public, anon, authenticated;
grant execute on function public.event_harian_claim(date) to service_role;
