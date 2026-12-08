import { base44 } from '@/api/base44Client';

// Tingkat kelas dipakai sebagai jejak: "7A", "7B", "7" → "7"
export const tingkatDariNamaKelas = (nama) => String(nama || '').replace(/[^0-9]/g, '');

export const kunciLabel = ({ mapel, semester, tahun_ajaran, kelas_id }) =>
  [kelas_id || '', mapel, semester, tahun_ajaran].join('|');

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
 * Daftar label Nilai Harian milik SATU rombel, untuk mapel + semester + tahun ajaran
 * yang sama. Label rombel lain tidak ikut tampil dan tidak pernah dibuat otomatis,
 * sehingga ejaan label tiap rombel dipertahankan apa adanya.
 * Nilai lama yang belum punya label rombel tetap tampil lewat data nilai kelas itu.
 */
export async function muatLabelHarian({ mapel, semester, tahun_ajaran, kelasId }) {
  if (!mapel || !semester || !tahun_ajaran || !kelasId) return [];
  const rows = await base44.entities.LabelNilaiHarian.filter({
    kelas_id: kelasId, mapel, semester, tahun_ajaran,
  });
  return rapikan(rows);
}

/**
 * Ganti nama label pada nilai yang sudah tersimpan di rombel ini saja.
 * Hanya teks label yang berubah; angka nilai tetap.
 */
export async function gantiLabelNilai({ kelasId, mapel, semester, tahun_ajaran, dari, ke }) {
  if (!dari || !ke || dari === ke || !kelasId) return;
  const dasar = { kelas_id: kelasId, mapel, semester, tahun_ajaran };
  await base44.entities.Nilai.updateMany(
    { ...dasar, kompetensi_bab: dari },
    { $set: { kompetensi_bab: ke, label: ke } },
  );
  await base44.entities.Nilai.updateMany(
    { ...dasar, label: dari },
    { $set: { kompetensi_bab: ke, label: ke } },
  );
}