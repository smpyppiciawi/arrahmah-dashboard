// Pratinjau perhitungan biaya SPMB di layar. Logikanya sama dengan
// base44/shared/biayaSpmb.ts; server tetap menjadi penentu saat menyimpan.

export const KATEGORI_BIAYA = ['Reguler', 'Yatim', 'Yatim Piatu'];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const teks = (v) => (v === null || v === undefined ? '' : String(v));

export function normalisasiRincian(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((it, i) => ({
      id: teks(it?.id) || `item-${i + 1}`,
      nama: teks(it?.nama).trim(),
      nominal: num(it?.nominal),
    }))
    .filter((it) => it.nama && it.nominal > 0);
}

export function totalRincian(list) {
  return normalisasiRincian(list).reduce((a, x) => a + x.nominal, 0);
}

// Deteksi kategori dari status orang tua: Ayah wafat = Yatim,
// Ayah & Ibu wafat = Yatim Piatu. Status wali tidak memengaruhi.
export function usulKategori(pendaftar) {
  const ayahWafat = teks(pendaftar?.father_status).trim() === 'Wafat';
  const ibuWafat = teks(pendaftar?.mother_status).trim() === 'Wafat';
  if (ayahWafat && ibuWafat) return 'Yatim Piatu';
  if (ayahWafat) return 'Yatim';
  return 'Reguler';
}

export function susunBiaya(gelombang, kategori) {
  const dasar = num(gelombang?.biaya);
  const kat = KATEGORI_BIAYA.includes(teks(kategori)) ? teks(kategori) : 'Reguler';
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

export function hitungBiaya({ rincian, beasiswa_aktif, beasiswa_item_ids }) {
  const items = normalisasiRincian(rincian);
  const ids = Array.isArray(beasiswa_item_ids) ? beasiswa_item_ids.map(teks) : [];
  const unik = [...new Set(ids)];
  const itemBebas = beasiswa_aktif ? unik.filter((id) => items.some((it) => it.id === id)) : [];
  const total = items.reduce((a, x) => a + x.nominal, 0);
  const potongan = items.filter((it) => itemBebas.includes(it.id)).reduce((a, x) => a + x.nominal, 0);
  return { total, potongan, akhir: Math.max(0, total - potongan), item_bebas: itemBebas };
}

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