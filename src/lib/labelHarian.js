import { base44 } from '@/api/base44Client';

// Tingkat kelas dipakai sebagai kunci: "7A", "7B", "7" → "7"
export const tingkatDariNamaKelas = (nama) => String(nama || '').replace(/[^0-9]/g, '');

export const kunciLabel = ({ tingkat, mapel, semester, tahun_ajaran }) =>
  [tingkat, mapel, semester, tahun_ajaran].join('|');

/**
 * Daftar label Nilai Harian yang dipakai bersama seluruh rombel pada tingkat
 * yang sama, untuk mapel + semester + tahun ajaran yang sama.
 */
export async function muatLabelHarian({ tingkat, mapel, semester, tahun_ajaran }) {
  if (!tingkat || !mapel || !semester || !tahun_ajaran) return [];
  const rows = await base44.entities.LabelNilaiHarian.filter({ tingkat, mapel, semester, tahun_ajaran });
  return (rows || []).sort((a, b) =>
    (Number(a.urutan) || 0) - (Number(b.urutan) || 0)
    || String(a.created_date || '').localeCompare(String(b.created_date || '')));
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