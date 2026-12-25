// Memperbarui situs/videos.json dan situs/img/terbaru.jpg dari daftar video publik kanal.
// Bila YouTube gagal dihubungi, data lama dibiarkan utuh.
import { readFile, writeFile } from 'node:fs/promises';

const KANAL = 'UCSY-qgW098x3aLATLLh8Tdg';
const MAKS = 40;
const situs = process.env.SITUS || 'situs';
const sumber = process.env.SUMBER || `https://www.youtube.com/feeds/videos.xml?channel_id=${KANAL}`;
const berkas = `${situs}/videos.json`;

const tunggu = ms => new Promise(r => setTimeout(r, ms));
const ambil = url => fetch(url, { signal: AbortSignal.timeout(15000) });

async function ambilFeed() {
  for (let i = 0; i < 3; i++) {
    if (i) await tunggu(4000 * i);
    try {
      const r = await ambil(sumber);
      if (r.ok) return await r.text();
      console.log(`Percobaan ${i + 1}: YouTube menjawab ${r.status}`);
    } catch (e) { console.log(`Percobaan ${i + 1}: ${e.message}`); }
  }
  return null;
}

const huruf = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };
const bersih = s => s.replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, k) => huruf[k])
  .replace(/\s*#[\p{L}\p{N}_]+/gu, '').replace(/\s*\?{2,}/g, '?').replace(/\s+/g, ' ').trim();

function tema(judul) {
  const j = judul.toLowerCase();
  if (/sekumpul|zaini|\bhaul/.test(j)) return 'sekumpul';
  if (/gus baha|lp3ia/.test(j)) return 'gusbaha';
  return 'lain';
}

function baca(xml) {
  return xml.split('<entry>').slice(1).flatMap(e => {
    const id = e.match(/<yt:videoId>([\w-]{11})</)?.[1];
    const judul = e.match(/<title>([^<]*)</)?.[1];
    const tgl = e.match(/<published>([^<]*)</)?.[1];
    if (!id || !judul || !tgl || /href="[^"]*\/shorts\//.test(e)) return [];
    const j = bersih(judul);
    return [{ id, judul: j, tgl, tema: tema(j) }];
  });
}

// Hanya dianggap hilang bila YouTube menjawab tegas; gangguan jaringan tidak menghapus apa pun.
async function masihPublik(id) {
  try {
    const r = await ambil(`https://www.youtube.com/oembed?format=json&url=https://youtu.be/${id}`);
    return ![400, 401, 403, 404].includes(r.status);
  } catch { return true; }
}

const lama = JSON.parse(await readFile(berkas, 'utf8'));
const xml = await ambilFeed();
const baru = xml ? baca(xml) : [];
if (!baru.length) {
  console.log('::warning::Daftar video tidak terbaca. Halaman memakai data lama.');
  process.exit(0);
}

const idBaru = new Set(baru.map(v => v.id));
const sisa = lama.filter(v => !idBaru.has(v.id));
const cek = await Promise.all(sisa.map(v => masihPublik(v.id)));
const hasil = [...baru, ...sisa.filter((_, i) => cek[i])]
  .sort((a, b) => Date.parse(b.tgl) - Date.parse(a.tgl)).slice(0, MAKS);

if (JSON.stringify(hasil) === JSON.stringify(lama)) {
  console.log('Tidak ada perubahan.');
  process.exit(0);
}

if (hasil[0].id !== lama[0]?.id) {
  let gambar = null;
  for (const n of ['maxresdefault', 'hqdefault']) {
    try {
      const r = await ambil(`https://i.ytimg.com/vi/${hasil[0].id}/${n}.jpg`);
      if (r.ok) { gambar = Buffer.from(await r.arrayBuffer()); break; }
    } catch {}
  }
  if (!gambar) {
    console.log('::warning::Thumbnail belum tersedia. Dicoba lagi pada pengecekan berikutnya.');
    process.exit(0);
  }
  await writeFile(`${situs}/img/terbaru.jpg`, gambar);
}
await writeFile(berkas, '[\n' + hasil.map(v => JSON.stringify(v)).join(',\n') + '\n]\n');
console.log(`Diperbarui: ${hasil.length} video. Terbaru: ${hasil[0].judul}`);
