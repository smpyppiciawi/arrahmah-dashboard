// Daftar berkas pendaftaran SPMB + label & status
export const DOC_FIELDS = [
  { key: 'doc_birth_certificate', label: 'Akta Kelahiran' },
  { key: 'doc_family_card', label: 'Kartu Keluarga' },
  { key: 'doc_ktp_father', label: 'KTP Ayah' },
  { key: 'doc_ktp_mother', label: 'KTP Ibu' },
  { key: 'doc_photo_3x4', label: 'Foto 3x4' },
  { key: 'doc_ijazah', label: 'Ijazah SD/MI' },
  { key: 'doc_skhun', label: 'SKHUN' },
  { key: 'doc_nisn_card', label: 'Kartu NISN' },
  { key: 'doc_kip', label: 'KIP (jika ada)' },
];

export const PENDIDIKAN = [
  'Tidak/Belum Sekolah',
  'SD/Sederajat',
  'SMP/Sederajat',
  'SMA/SMK/Sederajat',
  'D1-D3',
  'D4/S1',
  'S2',
  'S3',
];

export const PEKERJAAN = [
  'Tidak Bekerja',
  'Ibu Rumah Tangga',
  'Petani/Pekebun',
  'Nelayan',
  'Buruh',
  'Pedagang',
  'Wiraswasta',
  'Karyawan Swasta',
  'PNS/ASN',
  'TNI/Polri',
  'Guru/Dosen',
  'Tenaga Kesehatan',
  'Pensiunan',
  'Lainnya',
];

export const PENGHASILAN = [
  'Tidak Berpenghasilan',
  '< Rp 1.000.000',
  'Rp 1.000.000 - Rp 2.000.000',
  'Rp 2.000.000 - Rp 3.000.000',
  'Rp 3.000.000 - Rp 5.000.000',
  'Rp 5.000.000 - Rp 7.500.000',
  'Rp 7.500.000 - Rp 10.000.000',
  '> Rp 10.000.000',
];

export const JENIS_SEKOLAH = ['Negeri', 'Swasta', 'MI', 'Paket'];

export const TAHUN_LULUS = ['2027', '2026', '2025', '2024', '2023', '2022', '2021', '2020'];

export const KEWARGANEGARAAN = ['WNI', 'WNA'];

export const YA_TIDAK = ['Ya', 'Tidak'];

export const UKURAN_SERAGAM = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];

export const LEVEL_MENGAJI = ["Al-Qur'an", 'Iqro'];

export const LEVEL_IQRO = ['1', '2', '3', '4', '5', '6'];

export const JENIS_PEMBIAYAAN = [
  'Biaya Pendaftaran',
  'Daftar Ulang',
  'Seragam',
  'Buku & Perlengkapan',
  'Lainnya',
];

// Nomor pendaftaran otomatis: P272807-<urut 3 digit> (001, 002, ...)
export const PREFIX_NOMOR_PENDAFTARAN = 'P272807';

export function buatNomorPendaftaran(urut) {
  return `${PREFIX_NOMOR_PENDAFTARAN}-${String(urut).padStart(3, '0')}`;
}

// Nomor pendaftaran berikutnya berdasarkan urut tertinggi yang sudah ada
export function nomorPendaftaranBerikutnya(list) {
  const prefix = `${PREFIX_NOMOR_PENDAFTARAN}-`;
  const maks = (list || []).reduce((m, d) => {
    const reg = String(d?.reg_number || '');
    if (!reg.startsWith(prefix)) return m;
    const n = parseInt(reg.slice(prefix.length), 10);
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  return buatNomorPendaftaran(maks + 1);
}

// Gelombang yang berlaku pada tanggal tertentu
export function gelombangBerlaku(list, tanggal) {
  const t = tanggal || new Date().toISOString().slice(0, 10);
  return (list || []).find(
    (g) => g.status !== 'Tidak Aktif' &&
      (!g.tanggal_mulai || g.tanggal_mulai <= t) &&
      (!g.tanggal_selesai || g.tanggal_selesai >= t)
  );
}