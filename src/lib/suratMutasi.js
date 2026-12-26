import { formatAlamatLengkap } from '@/lib/dapodikConstants';

export const NAMA_SEKOLAH = 'SMP YPPI ARRAHMAH CIAWI';
export const KEPALA_DEFAULT = 'HADI TEGUH RAHARJO, S.Pd.';
export const NRKS_DEFAULT = 'NRKS. 19023L072020523109640';

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function parseTanggal(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export function tanggalPanjang(val) {
  const d = parseTanggal(val);
  if (!d) return '';
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function hariDariTanggal(val) {
  const d = parseTanggal(val);
  return d ? HARI[d.getDay()] : '';
}

function alamatSiswa(siswa) {
  const a = formatAlamatLengkap(siswa);
  return !a || a === '-' ? '' : a;
}

export function susunSuratKeluar(siswa, mutasi, profil) {
  const s = siswa || {};
  const m = mutasi || {};
  return {
    nomor_surat: m.nomor_surat || '',
    nama: s.nama || m.nama || '',
    nisn: s.nisn || '',
    nik: s.nik || '',
    tempat_lahir: s.tempat_lahir || '',
    tanggal_lahir: tanggalPanjang(s.tanggal_lahir),
    jenis_kelamin: s.jenis_kelamin || m.jenis_kelamin || '',
    agama: s.agama || '',
    ayah: s.nama_ayah_kandung || s.nama_ortu || '',
    ibu: s.nama_ibu_kandung || '',
    alamat: alamatSiswa(s),
    sekolah_tujuan: m.nama_sekolah_tujuan || '',
    kelas_asal: m.nama_kelas || s.nama_kelas || '',
    npsn_tujuan: m.npsn_sekolah_tujuan || '',
    hari: hariDariTanggal(m.tanggal_keluar),
    tanggal_pindah: tanggalPanjang(m.tanggal_keluar),
    tempat_surat: 'Bogor',
    tanggal_surat: tanggalPanjang(new Date()),
    nama_kepala: profil?.nama_kepala_sekolah || KEPALA_DEFAULT,
    nrks: profil?.nip_kepala_sekolah || NRKS_DEFAULT,
  };
}

export function susunSuratMasuk(siswa, mutasi, profil) {
  const s = siswa || {};
  const m = mutasi || {};
  return {
    nomor_surat: m.nomor_surat || '',
    nama: s.nama || m.nama || '',
    nisn: s.nisn || m.nisn || '',
    nik: s.nik || '',
    tempat_lahir: s.tempat_lahir || '',
    tanggal_lahir: tanggalPanjang(s.tanggal_lahir),
    jenis_kelamin: s.jenis_kelamin || m.jenis_kelamin || '',
    agama: s.agama || '',
    ayah: s.nama_ayah_kandung || s.nama_ortu || '',
    ibu: s.nama_ibu_kandung || '',
    alamat: alamatSiswa(s),
    sekolah_asal: m.nama_sekolah_asal || '',
    kelas_asal: m.kelas_asal || '',
    npsn_asal: m.npsn_sekolah_asal || '',
    tanggal_mutasi: tanggalPanjang(m.tanggal_masuk),
    kelas_tujuan: m.kelas_tujuan || s.nama_kelas || '',
    tahun_ajaran: m.tahun_ajaran || '',
    tempat_surat: 'Bogor',
    tanggal_surat: tanggalPanjang(new Date()),
    nama_kepala: profil?.nama_kepala_sekolah || KEPALA_DEFAULT,
    nrks: profil?.nip_kepala_sekolah || NRKS_DEFAULT,
  };
}

export const FIELD_KELUAR = [
  { key: 'nomor_surat', label: 'Nomor Surat' },
  { key: 'nama', label: 'Nama Siswa' },
  { key: 'nisn', label: 'NISN' },
  { key: 'nik', label: 'NIK' },
  { key: 'tempat_lahir', label: 'Tempat Lahir' },
  { key: 'tanggal_lahir', label: 'Tanggal Lahir' },
  { key: 'jenis_kelamin', label: 'Jenis Kelamin' },
  { key: 'agama', label: 'Agama' },
  { key: 'ayah', label: 'Nama Ayah' },
  { key: 'ibu', label: 'Nama Ibu' },
  { key: 'alamat', label: 'Alamat Lengkap', textarea: true },
  { key: 'sekolah_tujuan', label: 'Sekolah Tujuan' },
  { key: 'kelas_asal', label: 'Kelas Asal' },
  { key: 'npsn_tujuan', label: 'NPSN Sekolah Tujuan' },
  { key: 'hari', label: 'Hari Pindah' },
  { key: 'tanggal_pindah', label: 'Tanggal Pindah' },
  { key: 'tempat_surat', label: 'Tempat Surat' },
  { key: 'tanggal_surat', label: 'Tanggal Surat' },
  { key: 'nama_kepala', label: 'Nama Kepala Sekolah' },
  { key: 'nrks', label: 'NRKS Kepala Sekolah' },
];

export const FIELD_MASUK = [
  { key: 'nomor_surat', label: 'Nomor Surat' },
  { key: 'nama', label: 'Nama Siswa' },
  { key: 'nisn', label: 'NISN' },
  { key: 'nik', label: 'NIK' },
  { key: 'tempat_lahir', label: 'Tempat Lahir' },
  { key: 'tanggal_lahir', label: 'Tanggal Lahir' },
  { key: 'jenis_kelamin', label: 'Jenis Kelamin' },
  { key: 'agama', label: 'Agama' },
  { key: 'ayah', label: 'Nama Ayah' },
  { key: 'ibu', label: 'Nama Ibu' },
  { key: 'alamat', label: 'Alamat Lengkap', textarea: true },
  { key: 'sekolah_asal', label: 'Asal Sekolah' },
  { key: 'kelas_asal', label: 'Kelas Asal' },
  { key: 'npsn_asal', label: 'NPSN Sekolah Asal' },
  { key: 'tanggal_mutasi', label: 'Tanggal Mutasi Masuk' },
  { key: 'kelas_tujuan', label: 'Kelas Tujuan' },
  { key: 'tahun_ajaran', label: 'Tahun Ajaran' },
  { key: 'tempat_surat', label: 'Tempat Surat' },
  { key: 'tanggal_surat', label: 'Tanggal Surat' },
  { key: 'nama_kepala', label: 'Nama Kepala Sekolah' },
  { key: 'nrks', label: 'NRKS Kepala Sekolah' },
];