// Aturan kelayakan finalisasi SPMB di layar — cermin dari aturan server
// (base44/shared/spmbIntegrasi.ts) agar tombol nonaktif dengan alasan yang sama.

export const STATUS_ARSIP_SPMB = ['tarik_berkas', 'undur_diri'];

export function cekKelayakanFinalisasi(pendaftar, gerbang) {
  if (STATUS_ARSIP_SPMB.includes(String(pendaftar?.status || ''))) {
    return {
      boleh: false,
      kode: 'ARSIP',
      alasan: 'Tarik berkas / undur diri — tetap diarsipkan dengan riwayat pembayaran, tanpa tagihan siswa aktif.',
    };
  }
  if (String(pendaftar?.status || '') !== 'accepted') {
    return { boleh: false, kode: 'BELUM_DITERIMA', alasan: 'Pendaftar belum berstatus Diterima.' };
  }
  if (!gerbang?.tahun_ajaran_aktif) {
    return { boleh: false, kode: 'TA_KOSONG', alasan: 'Tahun ajaran aktif sistem belum ditetapkan.' };
  }
  if (!gerbang?.rollover_selesai) {
    return {
      boleh: false,
      kode: 'ROLLOVER_BELUM',
      alasan: `Proses Finalisasi & Pergantian Tahun Ajaran ke ${gerbang.tahun_ajaran_aktif} belum berhasil.`,
    };
  }
  const taTujuan = String(pendaftar?.tahun_ajaran || '');
  if (!taTujuan) {
    return { boleh: false, kode: 'TA_TUJUAN_KOSONG', alasan: 'Tahun ajaran tujuan pendaftar belum diisi.' };
  }
  if (taTujuan !== gerbang.tahun_ajaran_aktif) {
    return {
      boleh: false,
      kode: 'TA_TIDAK_COCOK',
      alasan: `Menunggu pergantian tahun ajaran: aktif ${gerbang.tahun_ajaran_aktif}, tujuan pendaftar ${taTujuan}.`,
    };
  }
  return { boleh: true, kode: 'SIAP', alasan: '' };
}