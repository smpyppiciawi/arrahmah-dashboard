import { base44 } from '@/api/base44Client';

/**
 * Samakan struktur kolom Nilai Harian satu tingkat (label, urutan, kolom kosong)
 * mengikuti rombel tempat guru mengisi. Angka nilai yang sudah tersimpan tidak
 * pernah diubah dan tidak pernah dihapus.
 * `gantiNama` dipakai saat guru mengganti nama label agar ejaan baru ikut ke rombel lain.
 */
export async function sinkronStrukturSetingkat({
  tingkat, mapel, semester, tahun_ajaran, kelasAcuanId, gantiNama = null,
}) {
  if (!tingkat || !mapel || !semester || !tahun_ajaran) return null;
  const payload = {
    terapkan: true,
    tingkat: [tingkat],
    mapel: [mapel],
    semester,
    tahun_ajaran,
    kelas_acuan_id: kelasAcuanId || '',
    ringkas: true,
  };
  if (gantiNama?.dari && gantiNama?.ke && gantiNama.dari !== gantiNama.ke) {
    payload.ganti_nama = { dari: gantiNama.dari, ke: gantiNama.ke };
  }
  const res = await base44.functions.invoke('sinkronLabelTingkat', payload);
  return res?.data || null;
}