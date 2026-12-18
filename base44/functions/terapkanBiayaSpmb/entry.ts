import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { statusPembayaran, str } from '../../shared/spmbEntitas.ts';
import { KATEGORI_BIAYA, hitungBiaya, ringkasSaldo, susunBiaya, usulKategori } from '../../shared/biayaSpmb.ts';

// Menetapkan biaya akhir satu pendaftar: kategori Yatim / Yatim Piatu yang
// terverifikasi dan keringanan beasiswa per item. Hasilnya disimpan sebagai
// snapshot pada pendaftar, dan kewajiban PPDB siswa aktif ikut diperbarui
// bila pendaftar sudah difinalisasi. Pembayaran dan kas tidak disentuh.
const ROLES = ['admin', 'tu', 'kepsek', 'bendahara'];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

function kategoriKhusus(kategoriBiaya, beasiswaAktif) {
  if (kategoriBiaya === 'Yatim Piatu') return 'Yatim/Yatim Piatu Full';
  if (kategoriBiaya === 'Yatim') return 'Yatim';
  if (beasiswaAktif) return 'Beasiswa Yayasan';
  return 'Lainnya';
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ROLES.includes(user.role)) {
      return Response.json({ error: 'Akses ditolak. Penetapan biaya & keringanan hanya untuk Admin, Tata Usaha, Kepala Sekolah, atau Bendahara.' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const pendaftarId = str(body?.pendaftar_id);
    if (!pendaftarId) return Response.json({ error: 'pendaftar_id wajib diisi.' }, { status: 400 });

    const svc = base44.asServiceRole;
    const pendaftar = await svc.entities.SPMBPendaftar
      .get(pendaftarId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!pendaftar) return Response.json({ error: 'Pendaftar tidak ditemukan.' }, { status: 404 });

    // ===== Acuan gelombang (fallback ke Tarif Iuran bila gelombang kosong) =====
    let gelombang = null;
    if (str(pendaftar.gelombang_id)) {
      gelombang = await svc.entities.GelombangSPMB
        .get(str(pendaftar.gelombang_id))
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    }
    if (!gelombang) {
      let tarif = null;
      if (str(pendaftar.tarif_iuran_id)) {
        tarif = await svc.entities.TarifIuran
          .get(str(pendaftar.tarif_iuran_id))
          .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      }
      if (!tarif) {
        return Response.json(
          { error: 'Pendaftar belum terhubung ke gelombang atau tarif PPDB. Lengkapi data pendaftaran dulu.' },
          { status: 400 }
        );
      }
      gelombang = { biaya: num(tarif.nominal), rincian_biaya: [], biaya_khusus_aktif: false };
    }

    // ===== Kategori & keringanan =====
    const kategoriDiminta = KATEGORI_BIAYA.includes(str(body?.kategori_biaya)) ? str(body.kategori_biaya) : 'Reguler';
    const terverifikasi = body?.terverifikasi === true;
    const kategori = terverifikasi ? kategoriDiminta : 'Reguler';
    // Kategori kandidat tetap tersimpan (otomatis dari status orang tua),
    // tetapi tarif khusus baru dipakai setelah diverifikasi petugas.
    const kategoriKandidat = terverifikasi ? kategoriDiminta : usulKategori(pendaftar);
    const beasiswaAktif = body?.beasiswa_aktif === true;
    const beasiswaIds = Array.isArray(body?.beasiswa_item_ids) ? body.beasiswa_item_ids.map(str) : [];

    const acuan = susunBiaya(gelombang, kategori);
    const hitung = hitungBiaya({
      rincian: acuan.rincian,
      beasiswa_aktif: beasiswaAktif,
      beasiswa_item_ids: beasiswaIds,
    });
    if (hitung.tidak_dikenal.length > 0) {
      return Response.json({ error: 'Ada item beasiswa yang tidak dikenal pada rincian biaya.' }, { status: 400 });
    }

    const biayaAkhir = hitung.akhir;
    const sekarang = new Date().toISOString();
    const aktor = str(user.full_name) || 'Pengguna';

    // ===== Pembayaran nyata (tidak diubah) =====
    const bayar = asArray(await svc.entities.SPMBPembayaran.filter({ pendaftar_id: pendaftarId }, '-created_date', 500));
    const dibayar = bayar.reduce((a, b) => a + (Number(b.nominal) || 0), 0);

    const sebelum = {
      kategori_biaya: str(pendaftar.kategori_biaya) || 'Reguler',
      kategori_biaya_terverifikasi: !!pendaftar.kategori_biaya_terverifikasi,
      beasiswa_aktif: !!pendaftar.beasiswa_aktif,
      beasiswa_item_ids: Array.isArray(pendaftar.beasiswa_item_ids) ? pendaftar.beasiswa_item_ids : [],
      tarif_dasar: num(pendaftar.tarif_dasar),
      biaya_akhir: num(pendaftar.biaya_akhir) || num(pendaftar.biaya_tertagih),
    };
    const sesudah = {
      kategori_biaya: kategoriKandidat,
      kategori_biaya_terverifikasi: terverifikasi,
      beasiswa_aktif: beasiswaAktif,
      beasiswa_item_ids: hitung.item_bebas,
      tarif_dasar: acuan.tarif_dasar,
      biaya_akhir: biayaAkhir,
      potongan_beasiswa: hitung.potongan,
    };

    const patch = {
      tarif_dasar: acuan.tarif_dasar,
      rincian_biaya: acuan.rincian,
      kategori_biaya: kategoriKandidat,
      kategori_biaya_terverifikasi: terverifikasi,
      kategori_biaya_oleh: terverifikasi ? aktor : '',
      kategori_biaya_at: terverifikasi ? sekarang : '',
      beasiswa_aktif: beasiswaAktif,
      beasiswa_item_ids: hitung.item_bebas,
      beasiswa_keterangan: str(body?.keterangan),
      beasiswa_oleh: beasiswaAktif || terverifikasi ? aktor : '',
      beasiswa_at: beasiswaAktif || terverifikasi ? sekarang : '',
      biaya_akhir: biayaAkhir,
      biaya_tertagih: biayaAkhir,
      gelombang_versi: num(gelombang.versi_konfigurasi) || 0,
      biaya_ditetapkan_at: sekarang,
      biaya_ditetapkan_oleh: aktor,
      payment_status: statusPembayaran(dibayar, biayaAkhir),
      spmb_updated_at: sekarang,
    };

    await svc.entities.SPMBPendaftar.update(pendaftarId, patch);

    await svc.entities.LogBiayaSpmb.create({
      jenis: 'Keringanan Pendaftar',
      ref_id: pendaftarId,
      ref_label: `${str(pendaftar.nama)} — ${str(pendaftar.reg_number)}`,
      aktor,
      waktu: sekarang,
      sebelum,
      sesudah,
      alasan: str(body?.keterangan) || 'Penetapan biaya & keringanan pendaftar',
    });

    // ===== Kewajiban PPDB siswa aktif: perbarui snapshot, jangan ubah kas =====
    let tagihanId = str(pendaftar.tagihan_biaya_khusus_id);
    if (pendaftar.finalized && tagihanId) {
      const tgh = await svc.entities.BiayaKhusus
        .get(tagihanId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (tgh) {
        await svc.entities.BiayaKhusus.update(tgh.id, {
          nominal_khusus: biayaAkhir,
          biaya_akhir: biayaAkhir,
          tarif_dasar: acuan.tarif_dasar,
          rincian_biaya: acuan.rincian,
          kategori_biaya: kategori,
          beasiswa_aktif: beasiswaAktif,
          beasiswa_item_ids: hitung.item_bebas,
          kategori: kategoriKhusus(kategori, beasiswaAktif),
          snapshot_at: sekarang,
          snapshot_versi: num(gelombang.versi_konfigurasi) || 0,
        });
      }
    }

    const saldo = ringkasSaldo(biayaAkhir, dibayar);
    return Response.json({
      ok: true,
      biaya_akhir: biayaAkhir,
      tarif_dasar: acuan.tarif_dasar,
      rincian_biaya: acuan.rincian,
      potongan_beasiswa: hitung.potongan,
      item_bebas: hitung.item_bebas,
      dibayar: saldo.dibayar,
      sisa: saldo.sisa,
      kelebihan: saldo.kelebihan,
      tagihan_id: tagihanId,
    });
  } catch (error) {
    return Response.json({ error: error.message || String(error) }, { status: 500 });
  }
}