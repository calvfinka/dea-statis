-- Panel Admin > AI > Pelatihan: impor chat (TXT / salin-tempel) ke training_logs yang SUDAH ADA.
-- Jalankan di Supabase > SQL Editor. Aman diulang. Syarat: learning.sql (scrub_pii, training_logs) dan is_owner() sudah ada.
--
-- v2 (anti-duplikat + perbarui + langsung belajar):
--   * Tiap pasangan tanya-jawab punya SIDIK JARI (import_key) = md5 dari teks yang dinormalisasi (huruf kecil, tanpa
--     spasi/tanda baca/emoji, tanpa penanda [nama] [telepon] dst). Impor ulang file yang sama, atau file yang sudah
--     bertambah panjang, TIDAK membuat dobel walau daftar nama samaran atau format teksnya berbeda sedikit.
--   * Baris yang sudah ada: dilewati (dobel). Yang pernah ditolak tidak muncul lagi.
--   * p_perbarui = true: baris hasil impor sebelumnya (sumber='impor', belum diekspor) diperbarui teks dan modenya
--     bila beda tampilan; status setujunya tidak diturunkan.
--   * p_setujui = true: pasangan berstatus 'layak' langsung disetujui (Dea langsung memakainya). Yang 'cek' tetap di Menunggu.
--     Baris impor lama yang masih Menunggu dan 'layak' ikut disetujui.
--   * p_simulasi = true: hanya menghitung (baru / sudah ada / diperbarui / disetujui), tidak menulis apa pun.
--
-- Keamanan: sama seperti sebelumnya. Hanya Pemilik (is_owner()), tanpa Worker/Service Key, training_logs tetap tertutup (RLS).
-- Tanpa p_setujui, semua baris masuk approved = false dan rating = 1 (Menunggu 👍). Maks 200 baris per panggilan.
-- Catatan: baris yang belum disetujui dihapus otomatis oleh purge_training_logs setelah 90 hari (privasi_v5.sql).

alter table public.training_logs add column if not exists import_key text;
alter table public.training_logs add column if not exists sumber text;
create index if not exists training_logs_import_key on public.training_logs (user_id, import_key) where import_key is not null;

create or replace function public.scrub_tautan(t text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(t, '(https?://|www\.)[^]\s<>")]+', '[tautan]', 'gi')
$$;

create or replace function public.import_norm(t text) returns text
language sql immutable set search_path = public as $$
  select lower(regexp_replace(regexp_replace(coalesce(t, ''), '\[(tautan|email|telepon|angka|akun|nama)\]', '', 'gi'), '[^[:alnum:]]+', '', 'g'))
$$;

create or replace function public.import_kunci(q text, a text) returns text
language sql immutable set search_path = public as $$
  select md5(public.import_norm(q) || '|' || public.import_norm(a))
$$;

-- Isi sidik jari untuk baris lama (semua baris training_logs, supaya impor tahu apa yang sudah ada). Sekali jalan, aman diulang.
update public.training_logs set import_key = public.import_kunci(prompt, response) where import_key is null;

drop function if exists public.admin_ai_import(text, jsonb);
create or replace function public.admin_ai_import(p_mode text, p_rows jsonb, p_perbarui boolean default true, p_setujui boolean default false, p_simulasi boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  r jsonb; q text; a text; k text; layak boolean;
  ex record;
  masuk int := 0; dobel int := 0; lewat int := 0; diperbarui int := 0; disetujui int := 0;
begin
  if uid is null or not is_owner() then raise exception 'Hanya pemilik.' using errcode = '42501'; end if;
  p_perbarui := coalesce(p_perbarui, true); p_setujui := coalesce(p_setujui, false); p_simulasi := coalesce(p_simulasi, false);
  if p_mode is null or p_mode not in ('ngobrol', 'gunung', 'konser', 'trip') then raise exception 'mode tidak valid'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'data harus berupa daftar'; end if;
  if jsonb_array_length(p_rows) > 200 then raise exception 'maksimal 200 baris per panggilan'; end if;

  for r in select value from jsonb_array_elements(p_rows) loop
    q := btrim(scrub_tautan(scrub_pii(coalesce(r->>'p', ''))));
    a := btrim(scrub_tautan(scrub_pii(coalesce(r->>'a', ''))));
    if char_length(q) not between 1 and 4000 or char_length(a) not between 1 and 4000 then lewat := lewat + 1; continue; end if;
    k := public.import_kunci(q, a);
    layak := coalesce(r->>'n', '') = 'layak';

    select t.id, t.sumber, t.approved, t.rejected, t.exported_at, t.mode, t.prompt, t.response into ex
      from public.training_logs t where t.user_id = uid and t.import_key = k limit 1;

    if found then
      dobel := dobel + 1;
      if ex.sumber = 'impor' and ex.exported_at is null and not coalesce(ex.rejected, false) then
        if p_perbarui and (ex.prompt is distinct from q or ex.response is distinct from a or ex.mode is distinct from p_mode) then
          diperbarui := diperbarui + 1;
          if not p_simulasi then update public.training_logs set prompt = q, response = a, mode = p_mode where id = ex.id; end if;
        end if;
        if p_setujui and layak and not coalesce(ex.approved, false) then
          disetujui := disetujui + 1;
          if not p_simulasi then update public.training_logs set approved = true, rejected = false, reviewed_at = now() where id = ex.id; end if;
        end if;
      end if;
      continue;
    end if;

    masuk := masuk + 1;
    if p_setujui and layak then disetujui := disetujui + 1; end if;
    if not p_simulasi then
      insert into public.training_logs (user_id, message_id, mode, prompt, response, rating, reason, approved, reviewed_at, import_key, sumber)
      values (uid, gen_random_uuid(), p_mode, q, a, 1, null, p_setujui and layak, case when p_setujui and layak then now() end, k, 'impor');
    end if;
  end loop;

  if not p_simulasi and to_regprocedure('public._rbac_log(text,uuid,jsonb)') is not null then
    perform public._rbac_log('ai.import', null, jsonb_build_object('mode', p_mode, 'masuk', masuk, 'dobel', dobel, 'diperbarui', diperbarui, 'disetujui', disetujui, 'lewat', lewat));
  end if;
  return jsonb_build_object('masuk', masuk, 'dobel', dobel, 'diperbarui', diperbarui, 'disetujui', disetujui, 'lewat', lewat, 'simulasi', p_simulasi);
end $$;
revoke all on function public.admin_ai_import(text, jsonb, boolean, boolean, boolean) from public, anon;
grant execute on function public.admin_ai_import(text, jsonb, boolean, boolean, boolean) to authenticated;
revoke all on function public.scrub_tautan(text) from public, anon;
grant execute on function public.scrub_tautan(text) to authenticated;
revoke all on function public.import_norm(text), public.import_kunci(text, text) from public, anon;
grant execute on function public.import_norm(text), public.import_kunci(text, text) to authenticated;
