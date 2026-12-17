import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { hitungUlangPembayaran, str } from '../../shared/spmbEntitas.ts';

// Satu pintu pencatatan pembayaran SPMB: rincian pembayaran (SPMBPembayaran)
// dan transaksi buku kas (Keuangan) dibuat berpasangan lewat payment_id.
// Idempoten: payment_id yang sama tidak pernah membuat dua record/transaksi.
const ROLES = ['admin', 'tu', 'kepsek', 'bendahara', 'guru', 'operator'];
const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ROLES.includes(user.role)) return Response.json({ error: 'Akses ditolak.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const pendaftarId = str(body?.pendaftar_id);
    const paymentId = str(body?.payment_id);
    const tanggal = str(body?.tanggal);
    const nominal = Number(body?.nominal) || 0;
    const catatan = str(body?.catatan);
    const gelombangId = str(body?.gelombang_id);

    if (!pendaftarId || !paymentId) {
      return Response.json({ error: 'pendaftar_id dan payment_id wajib diisi.' }, { status: 400 });
    }
    if (nominal <= 0) return Response.json({ error: 'Nominal harus lebih dari nol.' }, { status: 400 });
    if (!tanggal) return Response.json({ error: 'Tanggal pembayaran wajib diisi.' }, { status: 400 });

    const svc = base44.asServiceRole;

    // Klik ulang / kiriman ganda dengan payment_id yang sama tidak membuat apa pun lagi
    const sudahAda = asArray(
      await svc.entities.SPMBPembayaran.filter({ payment_id: paymentId }, '-created_date', 5)
    );
    if (sudahAda.length > 0) {
      const ulang = await hitungUlangPembayaran(svc, pendaftarId);
      return Response.json({
        ok: true,
        sudah_ada: true,
        payment_id: paymentId,
        keuangan_id: str(sudahAda[0].keuangan_id),
        total_dibayar: ulang.total,
        payment_status: ulang.status,
      });
    }

    const pendaftar = await svc.entities.SPMBPendaftar
      .get(pendaftarId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!pendaftar) return Response.json({ error: 'Pendaftar tidak ditemukan.' }, { status: 404 });

    const pengaturan = asArray(await svc.entities.PengaturanAplikasi.list());
    const tahunKas = str(pengaturan[0]?.tahun_ajaran_aktif);

    let gelombang = null;
    const gelId = gelombangId || str(pendaftar.gelombang_id);
    if (gelId) {
      gelombang = await svc.entities.GelombangSPMB
        .get(gelId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    }

    const tahunTujuan = str(pendaftar.tahun_ajaran) || str(gelombang?.tahun_ajaran);
    if (!tahunTujuan) {
      return Response.json(
        { error: 'Tahun ajaran tujuan pendaftar belum diisi. Lengkapi data pendaftar dulu.' },
        { status: 400 }
      );
    }

    let tarifId = str(pendaftar.tarif_iuran_id) || str(gelombang?.tarif_iuran_id);
    let tarif = null;
    if (tarifId) {
      tarif = await svc.entities.TarifIuran
        .get(tarifId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    }
    if (!tarif) tarifId = '';

    // Total tagihan = snapshot biaya pendaftar; bila kosong, ambil dari tarif/gelombang
    const biayaTertagih =
      Number(pendaftar.biaya_tertagih) || Number(tarif?.nominal) || Number(gelombang?.biaya) || 0;

    // 1) Rincian pembayaran SPMB (sumber kebenaran)
    const baris = await svc.entities.SPMBPembayaran.create({
      pendaftar_id: pendaftarId,
      reg_number: str(pendaftar.reg_number),
      uid: str(pendaftar.uid),
      nama: str(pendaftar.nama),
      payment_id: paymentId,
      tanggal,
      jenis: 'Biaya Pendaftaran',
      nominal,
      catatan,
      keuangan_id: '',
      tahun_ajaran_kas: tahunKas,
      tahun_ajaran_tujuan: tahunTujuan,
      dicatat_oleh: str(user.full_name) || 'Petugas SPMB',
      sumber: 'Input Manual',
    });

    // 2) Transaksi buku kas yang tertaut — gagal di sini membatalkan rinciannya,
    //    supaya tidak pernah ada pembayaran tercatat tanpa transaksi kas.
    let keuanganId = '';
    try {
      const keu = await svc.entities.Keuangan.create({
        tanggal,
        jenis: 'Pemasukan',
        tipe_transaksi: 'Daftar Ulang',
        kategori: 'Daftar Ulang',
        uraian:
          `SPMB ${str(pendaftar.reg_number)} — ${str(pendaftar.nama)} (Biaya Pendaftaran` +
          `${gelombang ? ' · ' + str(gelombang.nama) : ''})${catatan ? ' — ' + catatan : ''}`,
        jumlah: nominal,
        siswa_id: pendaftar.finalized && str(pendaftar.siswa_id) ? str(pendaftar.siswa_id) : '',
        siswa_uid: pendaftar.finalized ? str(pendaftar.uid) : '',
        tarif_iuran_id: tarifId,
        ref_payment_id: paymentId,
        nama_siswa: str(pendaftar.nama),
        sumber_rekening: 'SPMB',
        pic: str(user.full_name) || 'Petugas SPMB',
        status_bayar: 'Lunas',
        tahun_ajaran: tahunKas,
        spmb_uid: str(pendaftar.uid),
        spmb_reg_number: str(pendaftar.reg_number),
        spmb_tahun_ajaran: tahunTujuan,
      });
      keuanganId = str(keu.id);
      await svc.entities.SPMBPembayaran.update(baris.id, { keuangan_id: keuanganId });
    } catch (e) {
      await svc.entities.SPMBPembayaran.delete(baris.id).catch(() => null);
      return Response.json(
        { error: `Gagal mencatat transaksi buku kas: ${e?.message || e}. Pembayaran dibatalkan.` },
        { status: 500 }
      );
    }

    // 3) Lengkapi snapshot pendaftar yang masih kosong (tidak menimpa yang sudah ada)
    const patch = {};
    if (!str(pendaftar.tahun_ajaran)) patch.tahun_ajaran = tahunTujuan;
    if (!str(pendaftar.tarif_iuran_id) && tarifId) patch.tarif_iuran_id = tarifId;
    if (!Number(pendaftar.biaya_tertagih) && biayaTertagih) patch.biaya_tertagih = biayaTertagih;
    if (!str(pendaftar.gelombang_id) && gelombang) {
      patch.gelombang_id = str(gelombang.id);
      if (!str(pendaftar.wave)) patch.wave = str(gelombang.nama);
    }
    if (Object.keys(patch).length > 0) await svc.entities.SPMBPendaftar.update(pendaftarId, patch);

    // 4) Kewajiban PPDB siswa aktif: pembayaran dari tahun kas lain sudah masuk kas
    //    tahun tersebut, jadi diakui sebagai sudah dibayar pada tagihan tahun tujuan.
    const tagihanId = str(pendaftar.tagihan_biaya_khusus_id);
    if (pendaftar.finalized && tagihanId && tahunKas && tahunKas !== tahunTujuan) {
      const tgh = await svc.entities.BiayaKhusus
        .get(tagihanId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (tgh) {
        await svc.entities.BiayaKhusus.update(tgh.id, {
          sudah_bayar: (Number(tgh.sudah_bayar) || 0) + nominal,
        });
      }
    }

    const hasil = await hitungUlangPembayaran(svc, pendaftarId);

    return Response.json({
      ok: true,
      sudah_ada: false,
      payment_id: paymentId,
      keuangan_id: keuanganId,
      total_dibayar: hasil.total,
      payment_status: hasil.status,
    });
  } catch (error) {
    return Response.json({ error: error.message || String(error) }, { status: 500 });
  }
}