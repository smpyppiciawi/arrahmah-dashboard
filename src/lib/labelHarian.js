import { base44 } from '@/api/base44Client';

// Tingkat kelas dipakai sebagai kunci: "7A", "7B", "7" → "7"
export const tingkatDariNamaKelas = (nama) => String(nama || '').replace(/[^0-9]/g, '');

export const kunciLabel = ({ tingkat, mapel, semester, tahun_ajaran }) =>
  [tingkat, mapel, semester, tahun_ajaran].join('|');

const NILAI_PER_HALAMAN = 500;
const MAKS_HALAMAN = 6;
const JENIS_HARIAN = ['Harian', 'Ulangan Harian', 'Tugas', 'Praktik'];

/** Label unik dari nilai lama seluruh rombel satu tingkat, urut sesuai nilai terlama. */
async function labelDariNilai({ kelasIds, mapel, semester, tahun_ajaran }) {
  const hasil = [];
  const terlihat = new Set();
  let cursor = null;
  for (let halaman = 0; halaman < MAKS_HALAMAN; halaman += 1) {
    // Urutan nilai terbaru lebih dulu, sama seperti urutan kolom yang tampil di kelas asal
    const opsi = { sort: '-created_date', limit: NILAI_PER_HALAMAN };
    if (cursor) opsi.cursor = cursor;
    const page = await base44.entities.Nilai.filter({
      kelas_id: { $in: kelasIds },
      mapel,
      semester,
      tahun_ajaran,
      $or: [{ kategori: 'Nilai Harian' }, { jenis_penilaian: { $in: JENIS_HARIAN } }],
    }, opsi);
    const items = page?.items || [];
    items.forEach((n) => {
      const teks = String(n.kompetensi_bab || n.label || '').trim();
      if (!teks || terlihat.has(teks)) return;
      terlihat.add(teks);
      hasil.push(teks);
    });
    if (!page?.has_more || !page?.next_cursor || items.length === 0) break;
    cursor = page.next_cursor;
  }
  return hasil;
}

/** Urutkan berdasarkan urutan lalu buang label kembar (jaga satu baris per teks label). */
const rapikan = (rows) => {
  const map = new Map();
  [...(rows || [])]
    .sort((a, b) => (Number(a.urutan) || 0) - (Number(b.urutan) || 0))
    .forEach((r) => {
      const teks = String(r.label || '').trim();
      if (!teks || map.has(teks)) return;
      map.set(teks, r);
    });
  return [...map.values()];
};

/**
 * Daftar label Nilai Harian yang dipakai bersama seluruh rombel pada tingkat
 * yang sama, untuk mapel + semester + tahun ajaran yang sama.
 * Label lama yang hanya tersimpan sebagai judul bab pada nilai satu rombel
 * ikut diangkat menjadi label bersama agar rombel lain tidak perlu mengisi ulang.
 */
export async function muatLabelHarian({ tingkat, mapel, semester, tahun_ajaran, kelasIds = [] }) {
  if (!tingkat || !mapel || !semester || !tahun_ajaran) return [];
  const bersama = rapikan(await base44.entities.LabelNilaiHarian.filter({ tingkat, mapel, semester, tahun_ajaran }));
  if (!kelasIds.length) return bersama;

  const sudahAda = new Set(bersama.map((r) => String(r.label || '').trim()));
  const dariNilai = (await labelDariNilai({ kelasIds, mapel, semester, tahun_ajaran }))
    .filter((teks) => !sudahAda.has(teks));
  if (!dariNilai.length) return bersama;

  let urutan = bersama.reduce((m, r) => Math.max(m, Number(r.urutan) || 0), 0);
  const baru = [];
  for (const teks of dariNilai) {
    urutan += 1;
    try {
      const rec = await base44.entities.LabelNilaiHarian.create({
        tingkat, mapel, semester, tahun_ajaran, label: teks, urutan,
        dibuat_oleh: 'Sinkron nilai lama',
      });
      baru.push(rec);
    } catch (err) {
      console.error('Gagal mengangkat label lama menjadi label bersama:', teks, err);
    }
  }
  return rapikan([...bersama, ...baru]);
}

/**
 * Ganti nama label pada seluruh nilai yang sudah tersimpan di tingkat tersebut.
 * Hanya teks label yang berubah; angka nilai tetap.
 */
export async function gantiLabelNilai({ kelasIds = [], mapel, semester, tahun_ajaran, dari, ke }) {
  if (!dari || !ke || dari === ke || !kelasIds.length) return;
  const dasar = { kelas_id: { $in: kelasIds }, mapel, semester, tahun_ajaran };
  await base44.entities.Nilai.updateMany(
    { ...dasar, kompetensi_bab: dari },
    { $set: { kompetensi_bab: ke, label: ke } },
  );
  await base44.entities.Nilai.updateMany(
    { ...dasar, label: dari },
    { $set: { kompetensi_bab: ke, label: ke } },
  );
}