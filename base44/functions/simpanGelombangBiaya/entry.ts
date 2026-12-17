import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { normalisasiRincian } from '../../shared/biayaSpmb.ts';

// Menyimpan pengaturan biaya satu gelombang SPMB:
// tarif dasar (mengikuti Tarif Iuran), rincian item, dan biaya khusus
// Yatim / Yatim Piatu. Perubahan TIDAK menyentuh pendaftar yang sudah ada
// (snapshot mereka tetap), juga tidak menyentuh pembayaran dan kas.
const ROLES = ['admin', 'tu', 'kepsek', 'bendahara'];

const str = (v) => (v === null || v === undefined ? '' : String(v));
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

function ringkas(g) {
  return {
    biaya: num(g?.biaya),
    biaya_khusus_aktif: !!g?.biaya_khusus_aktif,
    biaya_yatim: num(g?.biaya_yatim),
    biaya_yatim_piatu: num(g?.biaya_yatim_piatu),
    rincian_biaya: Array.isArray(g?.rincian_biaya) ? g.rincian_biaya : [],
    versi_konfigurasi: num(g?.versi_konfigurasi) || 1,
  };
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ROLES.includes(user.role)) {
      return Response.json({ error: 'Akses ditolak. Pengaturan biaya gelombang hanya untuk Admin, Tata Usaha, Kepala Sekolah, atau Bendahara.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const svc = base44.asServiceRole;
    const id = str(body?.id);

    const nama = str(body?.nama).trim();
    if (!nama) return Response.json({ error: 'Nama gelombang wajib diisi.' }, { status: 400 });

    const tarifId = str(body?.tarif_iuran_id);
    if (!tarifId) return Response.json({ error: 'Pilih Tarif Iuran terlebih dahulu.' }, { status: 400 });

    const tarif = await svc.entities.TarifIuran
      .get(tarifId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!tarif) return Response.json({ error: 'Tarif Iuran tidak ditemukan.' }, { status: 404 });

    const biaya = num(tarif.nominal);

    // ===== Rincian item: nama terisi, nominal > 0, id unik, total = biaya =====
    const rincianMasukan = Array.isArray(body?.rincian_biaya) ? body.rincian_biaya : [];
    const rincian = normalisasiRincian(rincianMasukan);
    if (rincian.length !== rincianMasukan.length) {
      return Response.json({ error: 'Setiap item rincian wajib punya nama dan nominal lebih dari nol.' }, { status: 400 });
    }
    const idItem = rincian.map((it) => it.id);
    if (new Set(idItem).size !== idItem.length) {
      return Response.json({ error: 'ID item rincian tidak boleh ganda.' }, { status: 400 });
    }
    const totalItem = rincian.reduce((a, x) => a + x.nominal, 0);
    if (rincian.length > 0 && totalItem !== biaya) {
      return Response.json(
        {
          error: `Total rincian (${totalItem.toLocaleString('id-ID')}) harus sama dengan biaya gelombang (${biaya.toLocaleString('id-ID')}).`,
          total_rincian: totalItem,
          biaya,
        },
        { status: 400 }
      );
    }

    // ===== Biaya khusus Yatim / Yatim Piatu =====
    const khususAktif = body?.biaya_khusus_aktif === true;
    const biayaYatim = num(body?.biaya_yatim);
    const biayaYatimPiatu = num(body?.biaya_yatim_piatu);
    if (biayaYatim < 0 || biayaYatimPiatu < 0) {
      return Response.json({ error: 'Nominal biaya khusus tidak boleh negatif.' }, { status: 400 });
    }
    if (khususAktif && (biayaYatim > biaya || biayaYatimPiatu > biaya)) {
      return Response.json({ error: 'Nominal biaya khusus tidak boleh melebihi biaya gelombang.' }, { status: 400 });
    }

    const sekarang = new Date().toISOString();
    const lama = id
      ? await svc.entities.GelombangSPMB.get(id).catch((e) => (e.status === 404 ? null : Promise.reject(e)))
      : null;

    const sebelum = lama ? ringkas(lama) : {};
    const versiLama = num(lama?.versi_konfigurasi) || 1;
    const berubah =
      !lama ||
      num(lama.biaya) !== biaya ||
      !!lama.biaya_khusus_aktif !== khususAktif ||
      num(lama.biaya_yatim) !== biayaYatim ||
      num(lama.biaya_yatim_piatu) !== biayaYatimPiatu ||
      JSON.stringify(ringkas(lama).rincian_biaya) !== JSON.stringify(rincian);

    const payload = {
      nama,
      tanggal_mulai: str(body?.tanggal_mulai),
      tanggal_selesai: str(body?.tanggal_selesai),
      tarif_iuran_id: tarifId,
      biaya,
      keterangan: str(body?.keterangan),
      tahun_ajaran: str(body?.tahun_ajaran) || str(tarif.tahun_ajaran),
      status: str(body?.status) || 'Aktif',
      biaya_khusus_aktif: khususAktif,
      biaya_yatim: biayaYatim,
      biaya_yatim_piatu: biayaYatimPiatu,
      rincian_biaya: rincian,
      versi_konfigurasi: berubah ? versiLama + 1 : versiLama,
      konfigurasi_diubah_at: berubah ? sekarang : str(lama?.konfigurasi_diubah_at),
      konfigurasi_diubah_oleh: berubah ? (str(user.full_name) || 'Pengguna') : str(lama?.konfigurasi_diubah_oleh),
    };

    const tersimpan = lama
      ? await svc.entities.GelombangSPMB.update(lama.id, payload)
      : await svc.entities.GelombangSPMB.create(payload);

    if (berubah) {
      await svc.entities.LogBiayaSpmb.create({
        jenis: 'Konfigurasi Gelombang',
        ref_id: str(tersimpan.id),
        ref_label: nama,
        aktor: str(user.full_name) || 'Pengguna',
        waktu: sekarang,
        sebelum,
        sesudah: ringkas(tersimpan),
        alasan: str(body?.alasan) || 'Perubahan pengaturan biaya gelombang',
      });
    }

    return Response.json({ ok: true, berubah, gelombang: tersimpan });
  } catch (error) {
    return Response.json({ error: error.message || String(error) }, { status: 500 });
  }
}