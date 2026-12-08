import { nilaiAsliDari } from '@/lib/nilaiKonversi';

/**
 * Konversi Nilai berlaku untuk SELURUH rombel pada tingkat yang sama.
 * Kunci setelan: tingkat + mapel + kategori + jenis ujian + semester + tahun ajaran.
 */
export function filterKonversiTingkat({ tingkat, mapel, semester, tahun_ajaran, kategori, jenis_penilaian }) {
  const f = { tingkat, mapel, semester, tahun_ajaran, kategori };
  if (jenis_penilaian) f.jenis_penilaian = jenis_penilaian;
  return f;
}

/**
 * Batas Nilai Asli Terendah & Tertinggi dihitung dari nilai asli yang TERISI:
 * - seluruh record Nilai tersimpan pada rombel setingkat (kombinasi yang sama)
 * - ditambah nilai yang sedang diketik di kelas ini (belum disimpan), realtime
 * Sel kosong diabaikan; nilai konversi tidak pernah dipakai sebagai nilai asli.
 */
export function hitungRentangAsli({ nilaiTingkat = [], rows = [], kolomList = [] }) {
  const peta = new Map();
  nilaiTingkat.forEach((rec) => {
    const asli = nilaiAsliDari(rec);
    if (typeof asli !== 'number' || Number.isNaN(asli)) return;
    peta.set(`${rec.siswa_id}|${String(rec.kompetensi_bab || rec.label || '').trim()}`, asli);
  });
  rows.forEach((row) => {
    kolomList.forEach((k) => {
      const kunci = `${row.siswa_id}|${String(k.text || '').trim()}`;
      const v = row.values?.[k.id];
      if (v === '' || v === null || v === undefined) {
        // Sel yang dikosongkan guru tidak lagi dihitung
        if (row.values && k.id in row.values) peta.delete(kunci);
        return;
      }
      const n = Number(v);
      if (Number.isNaN(n)) return;
      peta.set(kunci, n);
    });
  });
  if (!peta.size) return { min: '', max: '', jumlah: 0 };
  const semua = [...peta.values()];
  return { min: Math.min(...semua), max: Math.max(...semua), jumlah: peta.size };
}