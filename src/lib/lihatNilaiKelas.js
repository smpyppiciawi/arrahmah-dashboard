import { nilaiEfektifRecord, nilaiAsliDari, konversiAktifRecord } from '@/lib/nilaiKonversi';
import { isJenisHarian, isJenisUjian, nilaiAkhirRapor } from '@/lib/nilaiAkhir';

// Urutan kolom Nilai Ujian pada Mode Lihat Nilai
export const URUTAN_UJIAN = ['PTS', 'PAS', 'US', 'UP'];

export const labelHarianRecord = (n) => n.kompetensi_bab || n.label || 'Nilai Harian';

const rata = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
const angka = (v) => typeof v === 'number' && !Number.isNaN(v);

/**
 * Menyusun tabel Mode Lihat Nilai untuk satu kelas + mapel:
 * kolom Nilai Harian (semua BAB yang sudah diinput), kolom Nilai Ujian (yang ada),
 * Nilai Akhir Rapor (rumus sama dengan Pengelolaan Nilai), serta rerata Harian & Ujian.
 * Nilai memakai nilai efektif: konversi bila record sudah dikonversi, selain itu nilai asli.
 */
export function susunLihatNilai({ nilaiRows = [], siswaList = [], kelasId, semester, tingkat, format = 1, draft = {} }) {
  // Draft dari Edit Mode Lihat hanya menimpa nilai untuk PERHITUNGAN di layar
  // (Nilai Akhir & rerata). Database tidak disentuh sampai tombol Simpan ditekan.
  const petaAsal = new Map(nilaiRows.map(n => [n.id, n]));
  const nilaiHitung = nilaiRows.map(n => {
    const teks = draft?.[n.id];
    if (teks === undefined || teks === null || String(teks).trim() === '') return n;
    const angkaDraft = Number(String(teks).replace(/[^0-9]/g, ''));
    if (Number.isNaN(angkaDraft)) return n;
    const v = Math.min(100, Math.max(0, angkaDraft));
    // Sama seperti saat Simpan: nilai asli baru, konversi tidak berlaku lagi pada sel ini
    return { ...n, nilai: v, nilai_asli: v, nilai_konversi: v, nilai_konversi_desimal: v, konversi_aktif: false };
  });

  const harianUrut = nilaiHitung
    .filter(n => isJenisHarian(n.jenis_penilaian))
    .sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')));
  const ujianRows = nilaiHitung.filter(n => isJenisUjian(n.jenis_penilaian));

  const kolomHarian = [...new Set(harianUrut.map(labelHarianRecord))];
  const kolomUjian = URUTAN_UJIAN.filter(j => ujianRows.some(n => n.jenis_penilaian === j));

  const siswaKelas = siswaList
    .filter(s => s.kelas_id === kelasId)
    .sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || '')));

  const rows = siswaKelas.map(s => {
    const milikSiswa = nilaiHitung.filter(n => n.siswa_id === s.id);
    const harian = {};
    const ujian = {};
    // sel = record asal tiap sel, dipakai tombol Edit Mode Lihat
    const sel = { harian: {}, ujian: {} };
    milikSiswa.forEach(n => {
      const v = nilaiEfektifRecord(n);
      if (!angka(v)) return;
      const asal = petaAsal.get(n.id) || n;
      const info = {
        id: n.id,
        asli: nilaiAsliDari(asal),
        konversiAktif: konversiAktifRecord(asal),
      };
      if (isJenisHarian(n.jenis_penilaian)) {
        const k = labelHarianRecord(n);
        if (harian[k] === undefined) {
          harian[k] = v;
          sel.harian[k] = info;
        }
      } else if (isJenisUjian(n.jenis_penilaian) && ujian[n.jenis_penilaian] === undefined) {
        ujian[n.jenis_penilaian] = v;
        sel.ujian[n.jenis_penilaian] = info;
      }
    });
    return {
      siswa_id: s.id,
      nis: s.nis,
      nama: s.nama,
      nama_kelas: s.nama_kelas,
      harian,
      ujian,
      sel,
      rerataHarian: rata(kolomHarian.map(k => harian[k]).filter(angka)),
      rerataUjian: rata(kolomUjian.map(j => ujian[j]).filter(angka)),
      nilaiAkhir: nilaiAkhirRapor(milikSiswa, { semester, tingkat, format }),
    };
  });

  const semuaHarian = [];
  const semuaUjian = [];
  rows.forEach(r => {
    kolomHarian.forEach(k => { if (angka(r.harian[k])) semuaHarian.push(r.harian[k]); });
    kolomUjian.forEach(j => { if (angka(r.ujian[j])) semuaUjian.push(r.ujian[j]); });
  });

  // Penanda konversi per kategori & jenis ujian — PTS yang dikonversi tidak menandai PAS/US/UP.
  const harianKonversi = new Set();
  const ujianKonversi = new Set();
  nilaiHitung.forEach(n => {
    if (!konversiAktifRecord(n)) return;
    if (isJenisHarian(n.jenis_penilaian)) harianKonversi.add(labelHarianRecord(n));
    else if (isJenisUjian(n.jenis_penilaian)) ujianKonversi.add(n.jenis_penilaian);
  });

  return {
    kolomHarian,
    kolomUjian,
    rows,
    rerataHarian: rata(semuaHarian),
    rerataUjian: rata(semuaUjian),
    kolomHarianKonversi: [...harianKonversi],
    kolomUjianKonversi: [...ujianKonversi],
    konversiHarian: harianKonversi.size > 0,
    konversiUjian: ujianKonversi.size > 0,
    konversiAktif: harianKonversi.size > 0 || ujianKonversi.size > 0,
  };
}