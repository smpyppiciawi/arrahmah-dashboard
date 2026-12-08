// Konversi rentang nilai (Menu Nilai > Input Nilai Per Kelas)
// P = (targetTertinggi - targetTerendah) / (asliTertinggi - asliTerendah)
// Q = targetTerendah - (P × asliTerendah)
// hasil = clamp(P × nilai + Q, targetTerendah, targetTertinggi)

export const KONVERSI_KOSONG = {
  aktif: false,
  asliMin: '',
  asliMax: '',
  targetMin: '',
  targetMax: '',
};

const angka = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));

export function validasiKonversi(k) {
  if (!k?.aktif) return null;
  const aMin = angka(k.asliMin), aMax = angka(k.asliMax);
  const tMin = angka(k.targetMin), tMax = angka(k.targetMax);
  if ([aMin, aMax, tMin, tMax].some((v) => isNaN(v))) {
    return 'Lengkapi keempat batas rentang konversi.';
  }
  if (aMax <= aMin) return 'Nilai asli tertinggi harus lebih besar dari nilai asli terendah.';
  if (tMax <= tMin) return 'Nilai tujuan tertinggi harus lebih besar dari nilai tujuan terendah.';
  return null;
}

export function hitungPQ(k) {
  if (!k) return null;
  const aMin = angka(k.asliMin), aMax = angka(k.asliMax);
  const tMin = angka(k.targetMin), tMax = angka(k.targetMax);
  if ([aMin, aMax, tMin, tMax].some((v) => isNaN(v))) return null;
  if (aMax <= aMin) return null;
  const p = (tMax - tMin) / (aMax - aMin);
  const q = tMin - p * aMin;
  return { p, q, aMin, aMax, tMin, tMax };
}

// Hasil konversi: desimal (2 angka), bulat (dipakai sistem), dan penanda pembatasan.
export function konversiNilai(nilai, k) {
  const pq = hitungPQ(k);
  if (!pq) return null;
  const n = angka(nilai);
  if (isNaN(n)) return null;
  const mentah = pq.p * n + pq.q;
  const dibatasi = Math.min(pq.tMax, Math.max(pq.tMin, mentah));
  return {
    desimal: Math.round(dibatasi * 100) / 100,
    bulat: Math.round(dibatasi),
    mentah: Math.round(mentah * 100) / 100,
    diClamp: Math.abs(dibatasi - mentah) > 1e-9,
  };
}

// Pengaturan konversi yang tersimpan (entitas KonversiNilai) -> bentuk state KonversiRentangBar.
export function konversiDariRecord(rec) {
  if (!rec) return { ...KONVERSI_KOSONG };
  const tulis = (v) => (typeof v === 'number' ? String(v) : '');
  return {
    aktif: !!rec.aktif,
    asliMin: tulis(rec.asli_min),
    asliMax: tulis(rec.asli_max),
    targetMin: tulis(rec.target_min),
    targetMax: tulis(rec.target_max),
  };
}

// Bandingkan dua pengaturan konversi (abaikan beda format angka).
export function samaKonversi(a, b) {
  const bulat = (v) => {
    const n = angka(v);
    return isNaN(n) ? '' : n;
  };
  return (
    !!a?.aktif === !!b?.aktif &&
    bulat(a?.asliMin) === bulat(b?.asliMin) &&
    bulat(a?.asliMax) === bulat(b?.asliMax) &&
    bulat(a?.targetMin) === bulat(b?.targetMin) &&
    bulat(a?.targetMax) === bulat(b?.targetMax)
  );
}

// Filter pengaturan konversi untuk satu kombinasi kelas + mapel + semester + TA + kategori.
export function filterKonversiNilai({ kelas_id, mapel, semester, tahun_ajaran, kategori, jenis_penilaian }) {
  const f = { kelas_id, mapel, semester, tahun_ajaran, kategori };
  if (jenis_penilaian) f.jenis_penilaian = jenis_penilaian;
  return f;
}

// Nilai real asli — record lama tanpa nilai_asli memakai field nilai.
export const nilaiAsliDari = (row) =>
  (typeof row?.nilai_asli === 'number' ? row.nilai_asli : row?.nilai);

/**
 * Status konversi pada sebuah record Nilai (mengikuti tombol Konversi saat nilai disimpan).
 * Record lama sebelum ada penanda: konversi dianggap aktif bila pernah dikonversi,
 * supaya laporan lama tidak berubah diam-diam.
 */
export function konversiAktifRecord(row) {
  if (!row) return false;
  if (row.konversi_aktif === true || row.konversi_aktif === false) return row.konversi_aktif;
  const konv = typeof row.nilai_konversi === 'number' ? row.nilai_konversi : null;
  const asli = typeof row.nilai_asli === 'number' ? row.nilai_asli : null;
  return !!row.konversi || (konv !== null && asli !== null && konv !== asli);
}

/**
 * Nilai yang DIPAKAI laporan (Pengelolaan Nilai Akhir, Rapor Cetak, Buku Induk, PTS,
 * Mode Lihat Nilai):
 * - konversi AKTIF  -> nilai konversi (hasil pembulatan)
 * - konversi NONAKTIF -> nilai asli yang diketik guru
 * Nilai asli selalu tersimpan di nilai_asli (dan field nilai) untuk riwayat input guru.
 * Mengembalikan null bila record belum punya nilai sama sekali.
 */
export function nilaiEfektifRecord(row) {
  if (!row) return null;
  const konv = typeof row.nilai_konversi === 'number' ? row.nilai_konversi : null;
  const asli = nilaiAsliDari(row);
  if (konversiAktifRecord(row) && konv !== null) return konv;
  if (typeof asli === 'number') return asli;
  return typeof row.nilai === 'number' ? row.nilai : null;
}