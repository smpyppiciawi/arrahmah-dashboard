// Perhitungan biaya SPMB: tarif dasar gelombang, biaya khusus Yatim /
// Yatim Piatu, rincian item, dan keringanan beasiswa per item.
// Fungsi di sini murni (tanpa akses data) agar dipakai server maupun layar
// dengan hasil yang sama.

export const KATEGORI_BIAYA = ['Reguler', 'Yatim', 'Yatim Piatu'];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const str = (v) => (v === null || v === undefined ? '' : String(v));

/** Rincian item yang sah: nama terisi dan nominal lebih dari nol. */
export function normalisasiRincian(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((it, i) => ({
      id: str(it?.id) || `item-${i + 1}`,
      nama: str(it?.nama).trim(),
      nominal: num(it?.nominal),
    }))
    .filter((it) => it.nama && it.nominal > 0);
}

export function totalRincian(list) {
  return normalisasiRincian(list).reduce((a, x) => a + x.nominal, 0);
}

/**
 * Usulan kategori dari data orang tua (bukan keputusan final).
 * Ayah & ibu kosong = Yatim Piatu, salah satu kosong = Yatim.
 */
export function usulKategori(pendaftar) {
  const ayahWafat = str(pendaftar?.father_status).trim() === 'Wafat';
  const ibuWafat = str(pendaftar?.mother_status).trim() === 'Wafat';
  if (ayahWafat && ibuWafat) return 'Yatim Piatu';
  if (ayahWafat) return 'Yatim';
  return 'Reguler';
}

/**
 * Susun acuan biaya satu pendaftar dari konfigurasi gelombang.
 * - Kategori terverifikasi dengan nominal khusus > 0 memakai biaya khusus
 *   sebagai total kewajiban pengganti (satu item).
 * - Selain itu memakai rincian item gelombang bila jumlahnya sama dengan
 *   tarif dasar, atau satu item biaya pendaftaran bila rincian tidak ada /
 *   tidak konsisten.
 */
export function susunBiaya(gelombang, kategori) {
  const dasar = num(gelombang?.biaya);
  const kat = KATEGORI_BIAYA.includes(str(kategori)) ? str(kategori) : 'Reguler';
  const khususAktif = gelombang?.biaya_khusus_aktif !== false;
  const khusus = !khususAktif
    ? 0
    : kat === 'Yatim Piatu'
      ? num(gelombang?.biaya_yatim_piatu)
      : kat === 'Yatim'
        ? num(gelombang?.biaya_yatim)
        : 0;

  if (kat !== 'Reguler' && khusus > 0) {
    return {
      tarif_dasar: dasar,
      khusus: true,
      rincian: [{ id: 'khusus', nama: `Biaya Khusus ${kat}`, nominal: khusus }],
    };
  }

  const rincian = normalisasiRincian(gelombang?.rincian_biaya);
  const total = rincian.reduce((a, x) => a + x.nominal, 0);
  if (rincian.length > 0 && total === dasar) {
    return { tarif_dasar: dasar, khusus: false, rincian };
  }
  return {
    tarif_dasar: dasar,
    khusus: false,
    rincian: [{ id: 'utama', nama: 'Biaya Pendaftaran', nominal: dasar }],
  };
}

/** Hitung potongan beasiswa dan kewajiban akhir dari rincian + item bebas. */
export function hitungBiaya({ rincian, beasiswa_aktif, beasiswa_item_ids }) {
  const items = normalisasiRincian(rincian);
  const ids = Array.isArray(beasiswa_item_ids) ? beasiswa_item_ids.map(str) : [];
  const unik = [...new Set(ids)];
  const itemBebas = beasiswa_aktif ? unik.filter((id) => items.some((it) => it.id === id)) : [];
  const tidakDikenal = unik.filter((id) => !items.some((it) => it.id === id));
  const total = items.reduce((a, x) => a + x.nominal, 0);
  const potongan = items.filter((it) => itemBebas.includes(it.id)).reduce((a, x) => a + x.nominal, 0);
  const akhir = Math.max(0, total - potongan);
  return { total, potongan, akhir, item_bebas: itemBebas, tidak_dikenal: tidakDikenal };
}

/** Ringkasan saldo dari kewajiban akhir dan pembayaran nyata. */
export function ringkasSaldo(biayaAkhir, dibayar) {
  const biaya = num(biayaAkhir);
  const bayar = num(dibayar);
  return {
    biaya,
    dibayar: bayar,
    sisa: Math.max(0, biaya - bayar),
    kelebihan: Math.max(0, bayar - biaya),
  };
}