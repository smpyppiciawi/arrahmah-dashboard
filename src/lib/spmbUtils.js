import { base44 } from '@/api/base44Client';
import { perbaruiPendaftar } from '@/lib/spmbRepo';

export const fmtRp = (n) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n) || 0);

export function tanggalHariIni() {
  return new Date().toISOString().slice(0, 10);
}

// Buat draf HomeVisit dari data wawancara SPMB (dipanggil saat finalisasi atau manual dari tab Wawancara)
export async function buatDrafHomeVisit(bridge, siswa, tahunAjaran) {
  if (!bridge.finalized || !bridge.siswa_id) return null;
  if (bridge.homevisit_id) return bridge.homevisit_id;
  let s = siswa;
  if (!s) {
    try { s = await base44.entities.Siswa.get(bridge.siswa_id); } catch (e) { s = null; }
  }
  const jawaban = (bridge.interview_answers || []).map((a) => `${a.no}: ${a.jawaban}`).join('; ');
  const catatan =
    `Hasil wawancara SPMB (${bridge.interview_officer || '-'}${bridge.interview_date ? ', ' + bridge.interview_date : ''}). ` +
    `${bridge.interview_notes || ''}${jawaban ? ' | Jawaban: ' + jawaban : ''}`;
  const hv = await base44.entities.HomeVisit.create({
    siswa_id: bridge.siswa_id,
    nis: s?.nis || '',
    nama_siswa: bridge.nama,
    kelas_id: s?.kelas_id || '',
    nama_kelas: s?.nama_kelas || '',
    tanggal_homevisit: tanggalHariIni(),
    tahun_ajaran: tahunAjaran || '',
    catatan_tambahan: catatan.slice(0, 2000),
  });
  await perbaruiPendaftar(bridge.id, { homevisit_id: hv.id });
  return hv.id;
}

// Finalisasi pendaftar Diterima menjadi Siswa aktif.
// Dijalankan di server: gerbang tahun ajaran divalidasi ulang, proses idempoten
// (tidak membuat siswa/tagihan/transaksi ganda bila dijalankan berulang), dan
// kewajiban PPDB siswa dibuat dari snapshot tarif pendaftar.
export async function finalisasiPendaftar(bridge, kelas, tahunAjaran) {
  let res;
  try {
    res = await base44.functions.invoke('finalisasiSpmb', {
      pendaftar_id: bridge.id,
      kelas_id: kelas.id,
    });
  } catch (e) {
    const pesan = e?.response?.data?.error || e?.message || 'Finalisasi gagal.';
    throw new Error(pesan);
  }

  const data = res?.data || {};
  if (!data.success) throw new Error(data.error || 'Finalisasi gagal.');

  // Draf HomeVisit otomatis dari data wawancara
  const hasInterview = (bridge.interview_answers || []).length > 0 || (bridge.interview_notes || '').trim();
  let homevisit_id = '';
  if (hasInterview && data.siswa_id && !bridge.homevisit_id) {
    try {
      const siswaRingkas = { id: data.siswa_id, nis: '', kelas_id: kelas.id, nama_kelas: kelas.nama_kelas };
      homevisit_id = (await buatDrafHomeVisit(
        { ...bridge, finalized: true, siswa_id: data.siswa_id },
        siswaRingkas,
        data.tahun_ajaran || tahunAjaran
      )) || '';
    } catch (e) { /* non-fatal */ }
  }

  return {
    siswa_id: data.siswa_id,
    homevisit_id,
    sudah_finalisasi: !!data.sudah_finalisasi,
    status_bayar: data.status_bayar || null,
    peringatan: data.peringatan || '',
  };
}