import { base44 } from '@/api/base44Client';

// Lapisan data SPMB di layar: membaca/menulis ke entitas terpisah
// SPMBPendaftar, SPMBWawancara, dan SPMBPembayaran, lalu menyajikan
// bentuk "pendaftar lengkap" yang dipakai seluruh komponen SPMB.
// Kunci cache sengaja tetap ['SiswaSPMB'] agar invalidasi di semua layar berlaku.

export const KUNCI_SPMB = ['SiswaSPMB'];

const arr = (res) => (Array.isArray(res) ? res : (res?.items || []));

const WAWANCARA_FIELDS = [
  'interview_status', 'interview_state', 'interview_date', 'interview_officer', 'interview_notes',
  'interview_lock_by_id', 'interview_lock_nama', 'interview_lock_at', 'interview_finished_at',
  'interview_answers', 'homevisit_id',
];

const BUKAN_PENDAFTAR = ['id', 'created_date', 'updated_date', 'created_by_id', 'pembayaran', '_wawancara_id'];

function pecahPatch(patch = {}) {
  const pendaftar = {};
  const wawancara = {};
  for (const [k, v] of Object.entries(patch)) {
    if (WAWANCARA_FIELDS.includes(k)) wawancara[k] = v;
    else if (BUKAN_PENDAFTAR.includes(k)) continue;
    else pendaftar[k] = v;
  }
  return { pendaftar, wawancara };
}

const teks = (v) => (v === null || v === undefined ? '' : String(v));

function bentukPembayaran(b) {
  return {
    id: teks(b.id),
    pendaftar_id: teks(b.pendaftar_id),
    payment_id: teks(b.payment_id),
    tanggal: teks(b.tanggal),
    jenis: teks(b.jenis),
    nominal: Number(b.nominal) || 0,
    catatan: teks(b.catatan),
    keuangan_id: teks(b.keuangan_id),
    tahun_ajaran_kas: teks(b.tahun_ajaran_kas),
    tahun_ajaran_tujuan: teks(b.tahun_ajaran_tujuan),
    sumber: teks(b.sumber),
  };
}

function gabung(p, w, bayar = []) {
  const ww = w || {};
  const pays = bayar.map(bentukPembayaran);
  const total = pays.length > 0 ? pays.reduce((a, x) => a + x.nominal, 0) : Number(p.total_dibayar) || 0;
  return {
    ...p,
    interview_status: teks(ww.interview_status),
    interview_state: teks(ww.interview_state) || 'belum',
    interview_date: teks(ww.interview_date),
    interview_officer: teks(ww.interview_officer),
    interview_notes: teks(ww.interview_notes),
    interview_lock_by_id: teks(ww.interview_lock_by_id),
    interview_lock_nama: teks(ww.interview_lock_nama),
    interview_lock_at: teks(ww.interview_lock_at),
    interview_finished_at: teks(ww.interview_finished_at),
    interview_answers: Array.isArray(ww.interview_answers) ? ww.interview_answers : [],
    homevisit_id: teks(ww.homevisit_id),
    pembayaran: pays,
    total_dibayar: total,
    _wawancara_id: teks(ww.id),
  };
}

export function statusPembayaran(total, biaya) {
  const t = Number(total) || 0;
  const b = Number(biaya) || 0;
  if (b > 0 && t >= b) return 'Lunas';
  if (t > 0) return 'Cicilan';
  return '';
}

/** Daftar seluruh pendaftar lengkap (biodata + wawancara + pembayaran). */
export async function daftarPendaftar(limit = 200) {
  const [pendaftar, wawancara, bayar] = await Promise.all([
    base44.entities.SPMBPendaftar.list('-created_date', limit),
    base44.entities.SPMBWawancara.list('-created_date', 500),
    base44.entities.SPMBPembayaran.list('-created_date', 1000),
  ]);

  const wByP = new Map();
  for (const w of arr(wawancara)) if (teks(w.pendaftar_id)) wByP.set(teks(w.pendaftar_id), w);

  const payByP = new Map();
  for (const b of arr(bayar)) {
    const k = teks(b.pendaftar_id);
    if (!k) continue;
    if (!payByP.has(k)) payByP.set(k, []);
    payByP.get(k).push(b);
  }

  return arr(pendaftar).map((p) => gabung(p, wByP.get(teks(p.id)) || null, payByP.get(teks(p.id)) || []));
}

/** Satu pendaftar lengkap berdasarkan ID. */
export async function ambilPendaftar(id) {
  const p = await base44.entities.SPMBPendaftar.get(id);
  const [w, bayar] = await Promise.all([
    base44.entities.SPMBWawancara.filter({ pendaftar_id: id }),
    base44.entities.SPMBPembayaran.filter({ pendaftar_id: id }, '-created_date', 500),
  ]);
  return gabung(p, arr(w)[0] || null, arr(bayar));
}

/** Simpan pendaftar baru — biodata ke SPMBPendaftar, wawancara ke SPMBWawancara. */
export async function buatPendaftar(payload) {
  const { pendaftar, wawancara } = pecahPatch(payload);
  const dibuat = await base44.entities.SPMBPendaftar.create(pendaftar);
  if (Object.keys(wawancara).length > 0) {
    await base44.entities.SPMBWawancara.create({
      ...wawancara,
      pendaftar_id: dibuat.id,
      reg_number: teks(dibuat.reg_number),
      uid: teks(dibuat.uid),
      nama: teks(dibuat.nama),
    });
  }
  return dibuat;
}

/** Perbarui pendaftar — patch dipilah otomatis ke entitas yang tepat. */
export async function perbaruiPendaftar(id, patch) {
  const { pendaftar, wawancara } = pecahPatch(patch);
  let hasil = null;
  if (Object.keys(pendaftar).length > 0) {
    hasil = await base44.entities.SPMBPendaftar.update(id, pendaftar);
  }
  if (Object.keys(wawancara).length > 0) {
    const induk = hasil || (await base44.entities.SPMBPendaftar.get(id));
    const ada = arr(await base44.entities.SPMBWawancara.filter({ pendaftar_id: id }));
    const isi = {
      ...wawancara,
      pendaftar_id: id,
      reg_number: teks(induk.reg_number),
      uid: teks(induk.uid),
      nama: teks(induk.nama),
    };
    if (ada[0]) await base44.entities.SPMBWawancara.update(ada[0].id, isi);
    else await base44.entities.SPMBWawancara.create(isi);
  }
  return hasil;
}

/** Hapus pendaftar beserta record wawancara & pembayarannya. */
export async function hapusPendaftar(id) {
  await Promise.all([
    base44.entities.SPMBWawancara.deleteMany({ pendaftar_id: id }),
    base44.entities.SPMBPembayaran.deleteMany({ pendaftar_id: id }),
  ]);
  return base44.entities.SPMBPendaftar.delete(id);
}

/** Hitung ulang total & status pembayaran dari record SPMBPembayaran. */
export async function hitungUlangPembayaran(pendaftarId) {
  const p = await base44.entities.SPMBPendaftar.get(pendaftarId);
  const bayar = arr(await base44.entities.SPMBPembayaran.filter({ pendaftar_id: pendaftarId }, '-created_date', 500));
  const total = bayar.reduce((a, b) => a + (Number(b.nominal) || 0), 0);
  const status = statusPembayaran(total, p.biaya_tertagih);
  await base44.entities.SPMBPendaftar.update(pendaftarId, { total_dibayar: total, payment_status: status });
  return { total, status };
}