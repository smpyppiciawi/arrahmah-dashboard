// Data wilayah administrasi Indonesia (Kemendagri) + kode pos.
// Sumber: API statis emsifa/api-wilayah-indonesia (v2). Hasil disimpan di localStorage 24 jam.
const BASE = 'https://www.emsifa.com/api-wilayah-indonesia/v2';
const TTL = 24 * 60 * 60 * 1000;

export const LEVEL = {
  provinsi: 'Provinsi',
  kabupaten: 'Kota/Kabupaten',
  kecamatan: 'Kecamatan',
  kelurahan: 'Kelurahan/Desa',
};

function bacaCache(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { t, v } = JSON.parse(raw);
    return Date.now() - t > TTL ? null : v;
  } catch {
    return null;
  }
}

function tulisCache(key, v) {
  try {
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), v }));
  } catch {
    /* penyimpanan penuh / mode privat: abaikan */
  }
}

export async function ambilWilayah(path) {
  const key = `spmb:wilayah:${path}`;
  const cached = bacaCache(key);
  if (cached) return cached;
  const res = await fetch(`${BASE}/${path}.json`);
  if (!res.ok) throw new Error('Gagal memuat data wilayah');
  const json = await res.json();
  const list = (json?.data || []).map((w) => ({
    id: w.id,
    name: w.name,
    postal_code: w.postal_code || '',
  }));
  tulisCache(key, list);
  return list;
}

export const endpointWilayah = {
  provinsi: 'provinces',
  kabupaten: (kode) => `regencies/${kode}`,
  kecamatan: (kode) => `districts/${kode}`,
  kelurahan: (kode) => `villages/${kode}`,
};