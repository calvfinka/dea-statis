import assert from 'node:assert';
import { tolakBaku, gantiTolak, bersihkanRiwayat, saringAliran } from '../worker/tolak.js';

assert(tolakBaku('Maaf, saya tidak dapat membantu dengan permintaan itu.'));
assert(tolakBaku('Maaf, aku tidak bisa membantu dengan permintaan itu.'));
assert(tolakBaku('I’m sorry, but I can’t help with that.'));
assert(!tolakBaku('maaf ya beb, aku salah tangkep. maksudmu yang mana?'));
assert(!tolakBaku('haii, tumben nongol'));

const baca = async (potongan) => { let out = ''; const [a, ...b] = potongan; async function* it() { yield* b; } for await (const c of saringAliran(a, it(), 'GANTI')) out += c; return out; };
assert.equal(await baca(['Ma', 'af, saya tidak dapat ', 'membantu dengan permintaan itu.']), 'GANTI');
assert.equal(await baca(['haii ', 'beb']), 'haii beb');
assert.equal(await baca(['maaf ya, ', 'aku telat']), 'maaf ya, aku telat');
const panjang = 'Maaf, aku tidak bisa membantu soal itu, ' + 'tapi ini caranya. '.repeat(20);
assert.equal(await baca([panjang.slice(0, 20), panjang.slice(20)]), panjang);

const h = bersihkanRiwayat([{ role: 'user', content: 'p' }, { role: 'assistant', content: 'Maaf, saya tidak dapat membantu dengan permintaan itu.' }], false);
assert.equal(h[1].content, gantiTolak(false, 0));
console.log('OK tolak');
