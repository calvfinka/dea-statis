-- GoWithDME AI: alat TINJAU penilaian 👍/👎 (menutup lingkaran belajar). Jalankan di Supabase > SQL Editor. Aman diulang.
-- Urutan: SETELAH schema.sql, learning.sql, dan privasi_v5.sql.
--
-- Alur harian (semuanya dari SQL Editor, tanpa mengubah situs):
--   1) select * from training_stats;                        -- gambaran: berapa 👍/👎, berapa yang menunggu
--   2) select * from training_review order by perlu_dicek;  -- 👍 menunggu; kolom perlu_dicek memberi tanda (kosong = tampak bersih)
--      select training_approve(array['<id>','<id>']::uuid[]);   -- setujui (jalur few-shot Worker langsung memakainya)
--      select training_reject(array['<id>']::uuid[]);          -- tolak (tidak muncul lagi, tidak pernah dipakai)
--      select training_approve_clean(20);                      -- setujui sampai 20 👍 tanpa tanda (LIHAT dulu isinya)
--   3) select * from training_review_down;                  -- 👎 beserta alasannya = bahan memperbaiki Dea
--      select * from training_alasan;                       -- alasan 👎 yang paling sering
--      select training_mark_reviewed(array['<id>']::uuid[]);   -- tandai 👎 sudah dibaca
-- Hanya Pemilik (SQL Editor / service_role) yang bisa memakai ini. Pengguna biasa tidak punya akses.

-- 1) Kolom tinjauan
alter table public.training_logs add column if not exists rejected    boolean not null default false;
alter table public.training_logs add column if not exists reviewed_at timestamptz;
alter table public.training_logs drop constraint if exists training_logs_not_both_chk;
alter table public.training_logs add constraint training_logs_not_both_chk check (not (approved and rejected));

-- 2) Bila pengguna mengganti 👍 <-> 👎, hasil tinjauan sebelumnya gugur (rate_message sudah mengosongkan approved; ini menyusul rejected + reviewed_at)
create or replace function public.training_logs_reset_review() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.rating is distinct from old.rating then
    new.rejected := false;
    new.reviewed_at := null;
  end if;
  return new;
end $$;
drop trigger if exists training_logs_reset_review on public.training_logs;
create trigger training_logs_reset_review before update on public.training_logs
  for each row execute function public.training_logs_reset_review();

-- 3) Penanda "perlu dicek" untuk 👍: hal yang cepat basi atau berisiko bila dijadikan contoh jawaban Dea.
create or replace function public.training_flags(p_prompt text, p_response text) returns text
language sql immutable set search_path = public as $$
  select nullif(array_to_string(array_remove(array[
    case when p_prompt ~ '\[(email|telepon|angka|akun)\]' or p_response ~ '\[(email|telepon|angka|akun)\]' then 'data pribadi disamarkan' end,
    case when p_response ~* '(rp[[:space:].]*[0-9]|[0-9][[:space:]]*(rb|ribu|juta|jt)([^a-z]|$)|harga|tarif)' then 'harga' end,
    case when p_response ~* '(jadwal|tanggal|jam[[:space:]]+[0-9]|[0-9]{1,2}[[:space:]]+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)|20[2-3][0-9])' then 'tanggal/jadwal' end,
    case when p_response ~* '(\[tautan\]|https?://|www\.)' then 'tautan' end,
    case when length(btrim(p_response)) < 40 then 'sangat pendek' end,
    case when length(btrim(p_prompt)) < 8 then 'pertanyaan sangat pendek' end
  ], null), ', '), '')
$$;

-- 4) 👍 yang menunggu tinjauan (menggantikan view lama; hanya menambah kolom di akhir + menyembunyikan yang sudah ditolak)
create or replace view public.training_review as
  select id, mode, prompt, response, created_at,
         public.training_flags(prompt, response) as perlu_dicek
  from public.training_logs
  where rating = 1 and not approved and not rejected and exported_at is null
  order by created_at desc;

-- 5) 👎 yang belum dibaca, beserta alasannya
create or replace view public.training_review_down as
  select id, mode, coalesce(reason, '(tanpa alasan)') as alasan, prompt, response, created_at
  from public.training_logs
  where rating = -1 and reviewed_at is null
  order by created_at desc;

-- 6) Ringkasan per mode
create or replace view public.training_stats as
  select mode,
         count(*)                                                        as total,
         count(*) filter (where rating = 1)                              as suka,
         count(*) filter (where rating = -1)                             as tidak_suka,
         round(100.0 * count(*) filter (where rating = 1) / nullif(count(*), 0), 1) as puas_persen,
         count(*) filter (where rating = 1 and not approved and not rejected) as menunggu_tinjau,
         count(*) filter (where approved)                                as disetujui,
         count(*) filter (where rejected)                                as ditolak,
         count(*) filter (where exported_at is not null)                 as diekspor,
         count(*) filter (where rating = -1 and reviewed_at is null)     as tidak_suka_belum_dibaca
  from public.training_logs
  group by mode
  order by total desc;

-- 7) Alasan 👎 yang paling sering
create or replace view public.training_alasan as
  select mode, coalesce(reason, '(tanpa alasan)') as alasan, count(*) as jumlah
  from public.training_logs
  where rating = -1
  group by mode, reason
  order by jumlah desc;

-- 8) Aksi tinjau (mengembalikan jumlah baris yang berubah). Yang sudah diekspor tidak diubah lagi.
create or replace function public.training_approve(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.training_logs set approved = true, rejected = false, reviewed_at = now()
   where id = any(p_ids) and rating = 1 and exported_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.training_reject(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.training_logs set rejected = true, approved = false, reviewed_at = now()
   where id = any(p_ids) and rating = 1 and exported_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- Batalkan keputusan (kembali ke antrean tinjau)
create or replace function public.training_reopen(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.training_logs set approved = false, rejected = false, reviewed_at = null
   where id = any(p_ids) and exported_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- Setujui sekaligus 👍 yang tidak punya tanda (paling lama dulu). Lihat dulu: select * from training_review where perlu_dicek is null;
create or replace function public.training_approve_clean(p_limit int default 20) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  p_limit := greatest(1, least(coalesce(p_limit, 20), 200));
  update public.training_logs t set approved = true, rejected = false, reviewed_at = now()
   where t.id in (
     select id from public.training_logs
      where rating = 1 and not approved and not rejected and exported_at is null
        and public.training_flags(prompt, response) is null
      order by created_at
      limit p_limit)
     and t.exported_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.training_mark_reviewed(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.training_logs set reviewed_at = now()
   where id = any(p_ids) and rating = -1;
  get diagnostics n = row_count;
  return n;
end $$;

-- 9) Akses: hanya service_role / SQL Editor
revoke all on public.training_review, public.training_review_down, public.training_stats, public.training_alasan from anon, authenticated;
revoke all on function public.training_flags(text, text) from public, anon, authenticated;
revoke all on function public.training_approve(uuid[]), public.training_reject(uuid[]), public.training_reopen(uuid[]),
              public.training_approve_clean(int), public.training_mark_reviewed(uuid[]) from public, anon, authenticated;
grant execute on function public.training_approve(uuid[]), public.training_reject(uuid[]), public.training_reopen(uuid[]),
              public.training_approve_clean(int), public.training_mark_reviewed(uuid[]) to service_role;

notify pgrst, 'reload schema';
