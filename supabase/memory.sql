-- Jalankan sekali di Supabase SQL Editor (tabel & RLS sudah ada; hanya menambah jenis ingatan).
alter table public.user_memory drop constraint if exists user_memory_memory_key_check;
alter table public.user_memory add constraint user_memory_memory_key_check check (memory_key in
 ('nama_panggilan','kota','kampus','jurusan','semester','proyek','gaya_ngobrol','topik_sering','terakhir_chat','lagu','suka','tidak_suka','kebiasaan','rencana','ingatan_mati','mode_aman'));
