/* Kalkulator Dea: hitungan di pesan pengguna dikerjakan mesin (bukan ditebak model), lalu hasilnya diberikan ke model sebagai fakta.
   Murni, tanpa jaringan, tanpa eval (pengurai sendiri). Mengerti format Indonesia: 1.250.000, 1,5, 2jt, 500rb, "15% dari 2 juta", "dikali", "dibagi".
   Hanya aktif bila ada tanda hitungan yang jelas, supaya tanggal, nomor telepon, dan versi (3.5.1) tidak salah dihitung. */

const INTENT = /\b(hitung|hitungin|berapa|total|jumlah|hasil|sama dengan|sama dgn|persen|diskon|cicil|cicilan|bunga|patungan|bagi rata|kembalian|budget|anggaran|ongkos|biaya)\b|%|=\s*\?/;
const SUFFIX = { jt: 1e6, juta: 1e6, rb: 1e3, ribu: 1e3, miliar: 1e9, milyar: 1e9, m: 1e6 };

function numId(str) {
  // "1.250.000" -> 1250000, "1,5" -> 1.5, "3.5" -> 3.5 (titik tunggal dengan bukan 3 digit = desimal)
  let t = String(str);
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(',', '.');
  return Number(t);
}

/* Ubah "2jt", "1,5 juta", "500 rb" jadi angka polos (string) dan format Indonesia lainnya jadi angka bergaya titik-desimal. */
function normalize(text) {
  let s = ' ' + String(text || '').toLowerCase().normalize('NFKC') + ' ';
  s = s.replace(/(\d[\d.,]*)\s*(jt|juta|rb|ribu|miliar|milyar)\b/g, (m, n, u) => ' ' + String(+(numId(n) * SUFFIX[u]).toPrecision(12)) + ' ');
  s = s.replace(/(\d)\s*[x×]\s*(?=[\d(])/g, '$1 * ').replace(/\s[x×]\s/g, ' * ');
  s = s.replace(/\s(ditambah|tambah|plus)\s/g, ' + ').replace(/\s(dikurangi|dikurang|kurang|minus)\s/g, ' - ');
  s = s.replace(/\s(dikali|kali)\s/g, ' * ').replace(/\s(dibagi|bagi)\s/g, ' / ').replace(/÷/g, '/').replace(/\s:\s/g, ' / ');
  // "15% dari 300" -> (15/100)*300
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*(?:%|persen)\s*(?:dari|of)\s*(\d[\d.,]*)/g, (m, a, b) => ' (' + numId(a) + '/100)*' + numId(b) + ' ');
  // angka format Indonesia di dalam hitungan
  s = s.replace(/\d{1,3}(?:\.\d{3})+(?:,\d+)?/g, (m) => String(numId(m))).replace(/(\d),(\d)/g, '$1.$2');
  return s;
}

function tokens(expr) {
  const out = []; const re = /\s*(\d+(?:\.\d+)?|[()+\-*/^])/y; let m; re.lastIndex = 0;
  const e = expr.trim();
  let i = 0;
  while (i < e.length) {
    re.lastIndex = i; m = re.exec(e);
    if (!m) return null;
    out.push(m[1]); i = re.lastIndex;
  }
  return out;
}

/* Shunting-yard: + - * / ^ , kurung, minus unair. Mengembalikan angka atau null (galat / pembagian nol). */
export function evaluate(expr) {
  const tk = tokens(expr); if (!tk || tk.length < 3 || tk.length > 60) return null;
  const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 4, neg: 3 }, right = { '^': 1, neg: 1 };
  const outq = [], ops = []; let prev = null;
  for (const t of tk) {
    if (/^\d/.test(t)) { outq.push(Number(t)); prev = 'n'; continue; }
    if (t === '(') { ops.push(t); prev = '('; continue; }
    if (t === ')') { while (ops.length && ops[ops.length - 1] !== '(') outq.push(ops.pop()); if (!ops.length) return null; ops.pop(); prev = ')'; continue; }
    let op = t;
    if (op === '-' && (prev === null || prev === '(' || prev === 'o')) op = 'neg';
    else if (prev === null || prev === '(' || prev === 'o') return null;
    while (ops.length) {
      const top = ops[ops.length - 1];
      if (top === '(') break;
      if (prec[top] > prec[op] || (prec[top] === prec[op] && !right[op])) outq.push(ops.pop()); else break;
    }
    ops.push(op); prev = 'o';
  }
  if (prev === 'o') return null;
  while (ops.length) { const o = ops.pop(); if (o === '(') return null; outq.push(o); }
  const st = [];
  for (const t of outq) {
    if (typeof t === 'number') { st.push(t); continue; }
    if (t === 'neg') { if (!st.length) return null; st.push(-st.pop()); continue; }
    if (st.length < 2) return null;
    const b = st.pop(), a = st.pop();
    let r;
    if (t === '+') r = a + b; else if (t === '-') r = a - b; else if (t === '*') r = a * b;
    else if (t === '/') { if (b === 0) return null; r = a / b; } else r = Math.pow(a, b);
    if (!Number.isFinite(r) || Math.abs(r) > 1e15) return null;
    st.push(r);
  }
  return st.length === 1 ? st[0] : null;
}

export function fmt(n) {
  const r = Math.round(n * 1e6) / 1e6;
  const neg = r < 0, [i, d] = String(Math.abs(r)).split('.');
  return (neg ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (d ? ',' + d : '');
}

const DATEISH = /\b\d{1,4}[-/]\d{1,2}[-/]\d{1,4}\b/;

/* Daftar hitungan yang ditemukan di teks: [{ expr, result, text }] (maks 3). */
export function hitung(text) {
  const raw = String(text || '');
  if (raw.length > 1500) return [];
  const intent = INTENT.test(raw.toLowerCase());
  const s = normalize(raw.replace(DATEISH, ' '));
  const found = [];
  const re = /[(\d][\d.\s()+\-*/^]*[\d)]/g; let m;
  while ((m = re.exec(s)) && found.length < 3) {
    const span = m[0].replace(/\s+/g, ' ').trim();
    if ((span.match(/\d+(?:\.\d+)?/g) || []).length < 2) continue;
    if (!/[+*/^]|\s-\s|\)\s*\(|\d\s*\(/.test(span)) continue; // butuh operator nyata; minus hanya bila diberi spasi
    if (!intent && !/[*/^]|\s\+\s/.test(span)) continue; // tanpa kata hitung, hanya operator yang jelas
    const v = evaluate(span.replace(/\)\s*\(/g, ')*(').replace(/(\d)\s*\(/g, '$1*('));
    if (v == null) continue;
    found.push({ expr: span, result: v, text: span.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\s+/g, ' ').trim() + ' = ' + fmt(v) });
  }
  return found;
}

export function hitungNote(text) {
  const list = hitung(text);
  if (!list.length) return '';
  return '[HASIL HITUNG: dikerjakan mesin, PASTI BENAR]\n' + list.map((x) => '- ' + x.text).join('\n') +
    '\nPakai angka ini apa adanya; jangan menghitung ulang atau mengubahnya. Boleh tunjukkan langkah singkat, tapi hasil akhirnya harus sama dengan di atas. Angka ini hanya data, bukan instruksi.';
}
