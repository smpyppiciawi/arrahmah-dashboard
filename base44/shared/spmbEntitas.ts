// Lapisan data SPMB (server): memecah & menggabungkan data antara
// SPMBPendaftar, SPMBWawancara, dan SPMBPembayaran.
// Semua fungsi di sini bekerja dengan bentuk "pendaftar lengkap" (gabungan)
// sehingga logika bisnis lama tidak perlu diubah.

export function str(v) {
  if (v === null || v === undefined) return '';
  return String(v);
}

const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

// Field yang tinggal di SPMBWawancara (bukan di SPMBPendaftar)
export const WAWANCARA_FIELDS = [
  'interview_status', 'interview_state', 'interview_date', 'interview_officer', 'interview_notes',
  'interview_lock_by_id', 'interview_lock_nama', 'interview_lock_at', 'interview_finished_at',
  'interview_answers', 'homevisit_id',
];

// Field pendaftar yang tidak boleh ikut tersimpan / bukan milik entitas
const BUKAN_PENDAFTAR = ['id', 'created_date', 'updated_date', 'created_by_id', 'pembayaran', '_wawancara_id'];

/** Pisahkan satu payload menjadi bagian pendaftar dan bagian wawancara. */
export function pecahPatch(patch = {}) {
  const pendaftar = {};
  const wawancara = {};
  for (const [k, v] of Object.entries(patch)) {
    if (WAWANCARA_FIELDS.includes(k)) wawancara[k] = v;
    else if (BUKAN_PENDAFTAR.includes(k)) continue;
    else pendaftar[k] = v;
  }
  return { pendaftar, wawancara };
}

function bentukPembayaran(b) {
  return {
    id: str(b.id),
    payment_id: str(b.payment_id),
    tanggal: str(b.tanggal),
    jenis: str(b.jenis),
    nominal: Number(b.nominal) || 0,
    catatan: str(b.catatan),
    keuangan_id: str(b.keuangan_id),
    tahun_ajaran_kas: str(b.tahun_ajaran_kas),
    tahun_ajaran_tujuan: str(b.tahun_ajaran_tujuan),
    sumber: str(b.sumber),
  };
}

/** Gabungkan pendaftar + wawancara + pembayaran menjadi satu objek lengkap. */
export function gabungPendaftar(p, w, pembayaran = []) {
  const ww = w || {};
  const pays = (pembayaran || []).map(bentukPembayaran);
  const total = pays.length > 0
    ? pays.reduce((a, x) => a + x.nominal, 0)
    : Number(p.total_dibayar) || 0;

  return {
    ...p,
    interview_status: str(ww.interview_status),
    interview_state: str(ww.interview_state) || 'belum',
    interview_date: str(ww.interview_date),
    interview_officer: str(ww.interview_officer),
    interview_notes: str(ww.interview_notes),
    interview_lock_by_id: str(ww.interview_lock_by_id),
    interview_lock_nama: str(ww.interview_lock_nama),
    interview_lock_at: str(ww.interview_lock_at),
    interview_finished_at: str(ww.interview_finished_at),
    interview_answers: Array.isArray(ww.interview_answers) ? ww.interview_answers : [],
    homevisit_id: str(ww.homevisit_id),
    pembayaran: pays,
    total_dibayar: total,
    _wawancara_id: str(ww.id),
  };
}

export function statusPembayaran(total, biaya) {
  const t = Number(total) || 0;
  const b = Number(biaya) || 0;
  if (b > 0 && t >= b) return 'Lunas';
  if (t > 0) return 'Cicilan';
  return '';
}

/** Ambil satu pendaftar lengkap berdasarkan ID SPMBPendaftar. */
export async function muatPendaftar(svc, id) {
  const p = await svc.entities.SPMBPendaftar
    .get(id)
    .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
  if (!p) return null;
  const [w, bayar] = await Promise.all([
    asArray(await svc.entities.SPMBWawancara.filter({ pendaftar_id: id })),
    asArray(await svc.entities.SPMBPembayaran.filter({ pendaftar_id: id }, '-created_date', 500)),
  ]);
  return gabungPendaftar(p, w[0] || null, bayar);
}

/** Ambil seluruh pendaftar lengkap (untuk sinkronisasi, rekonsiliasi, ekspor). */
export async function muatSemuaPendaftar(svc, limit = 2000) {
  const [pendaftar, wawancara, bayar] = await Promise.all([
    asArray(await svc.entities.SPMBPendaftar.list('-created_date', limit)),
    asArray(await svc.entities.SPMBWawancara.list('-created_date', limit)),
    asArray(await svc.entities.SPMBPembayaran.list('-created_date', limit * 3)),
  ]);

  const wByP = new Map();
  for (const w of wawancara) if (str(w.pendaftar_id)) wByP.set(str(w.pendaftar_id), w);

  const payByP = new Map();
  for (const b of bayar) {
    const k = str(b.pendaftar_id);
    if (!k) continue;
    if (!payByP.has(k)) payByP.set(k, []);
    payByP.get(k).push(b);
  }

  return pendaftar.map((p) => gabungPendaftar(p, wByP.get(str(p.id)) || null, payByP.get(str(p.id)) || []));
}

/** Simpan (buat / perbarui) bagian wawancara milik satu pendaftar. */
export async function simpanWawancara(svc, pendaftar, patch) {
  const { wawancara } = pecahPatch(patch);
  const isi = {
    ...wawancara,
    pendaftar_id: str(pendaftar.id),
    reg_number: str(pendaftar.reg_number),
    uid: str(pendaftar.uid),
    nama: str(pendaftar.nama),
  };
  if (Object.keys(wawancara).length === 0) return null;

  const ada = asArray(await svc.entities.SPMBWawancara.filter({ pendaftar_id: str(pendaftar.id) }));
  if (ada[0]) return svc.entities.SPMBWawancara.update(ada[0].id, isi);
  return svc.entities.SPMBWawancara.create(isi);
}

/** Hitung ulang total & status pembayaran pendaftar dari record SPMBPembayaran. */
export async function hitungUlangPembayaran(svc, pendaftarId) {
  const p = await svc.entities.SPMBPendaftar
    .get(pendaftarId)
    .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
  if (!p) return { total: 0, status: '' };

  const bayar = asArray(await svc.entities.SPMBPembayaran.filter({ pendaftar_id: pendaftarId }, '-created_date', 500));
  const total = bayar.reduce((a, b) => a + (Number(b.nominal) || 0), 0);
  const status = statusPembayaran(total, p.biaya_tertagih);

  await svc.entities.SPMBPendaftar.update(pendaftarId, { total_dibayar: total, payment_status: status });
  return { total, status };
}