/**
 * Penentuan Semester Ganjil / Genap secara otomatis dari bulan berjalan.
 * Rentang bulan dapat diubah oleh Admin pada Pengaturan > Tahun Pelajaran Aktif
 * (untuk mengantisipasi perubahan kurikulum).
 * Default: Ganjil = Juli–Desember (7–12), Genap = Januari–Juni (1–6).
 */

export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const angkaBulan = (nilai, cadangan) => {
  const n = Number(nilai);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : cadangan;
};

/** Rentang bulan semester yang berlaku (dari PengaturanAplikasi). */
export function ambilRentangSemester(pengaturan) {
  return {
    ganjil: {
      mulai: angkaBulan(pengaturan?.semester_ganjil_mulai, 7),
      selesai: angkaBulan(pengaturan?.semester_ganjil_selesai, 12),
    },
    genap: {
      mulai: angkaBulan(pengaturan?.semester_genap_mulai, 1),
      selesai: angkaBulan(pengaturan?.semester_genap_selesai, 6),
    },
  };
}

const dalamRentang = (bulan, rentang) => (
  rentang.mulai <= rentang.selesai
    ? bulan >= rentang.mulai && bulan <= rentang.selesai
    : bulan >= rentang.mulai || bulan <= rentang.selesai
);

/** Semester dari sebuah bulan (1-12). Bila rentang tumpang tindih, bulan penutup milik semester yang berakhir di bulan itu. */
export function semesterDariBulan(rentang, bulan) {
  const ganjil = dalamRentang(bulan, rentang.ganjil);
  const genap = dalamRentang(bulan, rentang.genap);
  if (ganjil && genap) return rentang.ganjil.selesai === bulan ? 'Ganjil' : 'Genap';
  if (genap) return 'Genap';
  return 'Ganjil';
}

/** Semester yang sedang aktif saat ini. */
export function semesterAktifSekarang(pengaturan, tanggal = new Date()) {
  return semesterDariBulan(ambilRentangSemester(pengaturan), tanggal.getMonth() + 1);
}

/**
 * Semester yang BELUM aktif pada tahun ajaran berjalan (tidak boleh dipilih).
 * Hanya berlaku untuk tahun ajaran aktif: bila kini Semester Ganjil, Genap belum dimulai.
 */
export function semesterTerkunci(pengaturan, tahunAjaran, tahunAjaranAktif) {
  if (!tahunAjaranAktif || (tahunAjaran || '') !== tahunAjaranAktif) return null;
  return semesterAktifSekarang(pengaturan) === 'Ganjil' ? 'Genap' : null;
}

/** Label ringkas rentang, contoh: "Juli – Desember". */
export function labelRentang(rentang) {
  return `${NAMA_BULAN[rentang.mulai - 1]} – ${NAMA_BULAN[rentang.selesai - 1]}`;
}