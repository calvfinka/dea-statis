/* Ngerti waktu: hari, tanggal, dan jam WIB dari jam Worker (murni, tanpa panggilan model).
   Jadwal sholat sengaja TIDAK dihitung: Worker tidak punya datanya. */
import { dateID } from './mind.js';

const WIB = 7 * 3600 * 1000;
const DAY = 24 * 3600 * 1000;
const RE_SHOLAT = /\b(?:sh?olat|salat|solat|imsak(?:iyah)?|adzan|azan|buka puasa|berbuka|sahur|subuh|dzuhur|zuhur|duhur|ashar|asar|maghrib|magrib|isya)\b/i;

const tgl = (ms) => dateID(new Date(ms + WIB).toISOString().slice(0, 10));

export function bagianHari(jam) {
  if (jam < 4) return 'dini hari';
  if (jam < 10) return 'pagi';
  if (jam < 15) return 'siang';
  if (jam < 18) return 'sore';
  return 'malam';
}

/* history = riwayat obrolan; hanya dua pesan pengguna terakhir yang dilihat untuk urusan sholat. */
export function waktuNote(now, history) {
  const t = new Date(now + WIB);
  const jam = t.getUTCHours();
  const hari = t.getUTCDay();
  const pukul = String(jam).padStart(2, '0') + '.' + String(t.getUTCMinutes()).padStart(2, '0');
  const akhirPekan = hari === 0 || hari === 6;
  const baris = [
    '[WAKTU SEKARANG] ' + tgl(now) + ', pukul ' + pukul + ' WIB (' + bagianHari(jam) + '), ' + (akhirPekan ? 'akhir pekan' : 'hari kerja') + '. Besok: ' + tgl(now + DAY) + '. Lusa: ' + tgl(now + 2 * DAY) + '.',
    'Pakai ini untuk memahami "tadi", "nanti malam", "besok", dan sapaan yang pas. Ritme orang (bangun, berangkat, kerja/sekolah, makan, ibadah, pulang, istirahat) hanya kemungkinan: ada yang kerja shift atau libur di hari lain, jadi ceritanya pengguna selalu lebih benar.',
    'Sebut jam atau tanggal hanya bila ditanya atau memang berguna. Data libur nasional/cuti bersama tidak ada di sini, jadi jangan memastikan tanggal merah. Kalau pengguna di WITA/WIT, tambah 1/2 jam.',
  ];
  if (jam < 4) baris.push('Lewat tengah malam: "besok" bisa berarti hari ini setelah tidur; bila penting, pastikan dulu.');
  const dua = (Array.isArray(history) ? history : []).filter((m) => m.role === 'user').slice(-2);
  if (dua.some((m) => RE_SHOLAT.test(m.content))) {
    baris.push('JADWAL SHOLAT/IMSAK: kamu tidak punya datanya. Jangan menyebut atau mengira-ngira jamnya kecuali tertulis di data atau hasil pencarian yang diberikan; bilang jujur dan sarankan cek aplikasi jadwal sholat atau masjid setempat.');
  }
  return baris.join('\n');
}
