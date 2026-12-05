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

// Nilai real asli — record lama tanpa nilai_asli memakai field nilai.
export const nilaiAsliDari = (row) =>
  (typeof row?.nilai_asli === 'number' ? row.nilai_asli : row?.nilai);

/**
 * Nilai yang DIPAKAI laporan (Pengelolaan Nilai Akhir, Rapor Cetak, Buku Induk, PTS):
 * - record yang dikonversi  -> nilai konversi (hasil pembulatan)
 * - record tanpa konversi   -> nilai asli yang diketik guru
 * Nilai asli tetap tersimpan di nilai_asli untuk riwayat input guru.
 * Mengembalikan null bila record belum punya nilai sama sekali.
 */
export function nilaiEfektifRecord(row) {
  if (!row) return null;
  const konv = typeof row.nilai_konversi === 'number' ? row.nilai_konversi : null;
  const asli = typeof row.nilai_asli === 'number' ? row.nilai_asli : null;
  const dikonversi = !!row.konversi || (konv !== null && asli !== null && konv !== asli);
  if (dikonversi && konv !== null) return konv;
  if (asli !== null) return asli;
  return typeof row.nilai === 'number' ? row.nilai : null;
}