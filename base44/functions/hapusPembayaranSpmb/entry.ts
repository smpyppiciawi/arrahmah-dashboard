import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { hitungUlangPembayaran, str } from '../../shared/spmbEntitas.ts';

const ROLES = ['admin', 'tu', 'kepsek', 'bendahara'];
const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

// Hapus satu pembayaran SPMB beserta transaksi buku kas yang benar-benar tertaut,
// lalu hitung ulang total & status pembayaran pendaftar. Pendaftar tetap utuh.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ROLES.includes(user.role)) return Response.json({ error: 'Akses ditolak.' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const pendaftarId = str(body?.pendaftar_id);
    const paymentId = str(body?.payment_id);
    if (!pendaftarId || !paymentId) {
      return Response.json({ error: 'pendaftar_id dan payment_id wajib diisi.' }, { status: 400 });
    }

    const svc = base44.asServiceRole;

    const pendaftar = await svc.entities.SPMBPendaftar
      .get(pendaftarId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!pendaftar) return Response.json({ error: 'Pendaftar tidak ditemukan.' }, { status: 404 });

    const baris = asArray(
      await svc.entities.SPMBPembayaran.filter({ pendaftar_id: pendaftarId, payment_id: paymentId }, '-created_date', 10)
    );
    if (baris.length === 0) {
      return Response.json({ error: 'Pembayaran tidak ditemukan atau sudah dihapus.' }, { status: 404 });
    }
    if (baris.length > 1) {
      return Response.json(
        { error: 'Ditemukan lebih dari satu record dengan payment_id ini. Periksa dulu di halaman Data.' },
        { status: 409 }
      );
    }

    const catatan = baris[0];
    const nominal = Number(catatan.nominal) || 0;
    const keuanganId = str(catatan.keuangan_id);
    let keuanganDihapus = '';

    // Transaksi buku kas hanya dihapus bila benar-benar milik pembayaran ini
    if (keuanganId) {
      const keu = await svc.entities.Keuangan
        .get(keuanganId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));

      if (keu) {
        if (str(keu.ref_payment_id) !== paymentId) {
          return Response.json(
            { error: 'Transaksi buku kas tertaut bukan milik pembayaran ini. Penghapusan dibatalkan.' },
            { status: 409 }
          );
        }
        await svc.entities.LogAuditKeuangan.create({
          transaksi_id: keu.id,
          aksi: 'Hapus',
          operator_id: str(user.id),
          operator_nama: str(user.full_name),
          waktu: new Date().toISOString(),
          tanggal: str(keu.tanggal),
          uraian: str(keu.uraian) || `SPMB ${str(pendaftar.reg_number)}`,
          jumlah_sebelum: Number(keu.jumlah) || 0,
          jumlah_sesudah: 0,
          ringkasan: `Hapus pembayaran SPMB ${str(pendaftar.reg_number)} (${paymentId}) — ${str(pendaftar.nama)}`,
        });
        await svc.entities.Keuangan.delete(keu.id);
        keuanganDihapus = keu.id;
      }
    }

    await svc.entities.SPMBPembayaran.delete(catatan.id);

    // Kewajiban PPDB siswa aktif: pembayaran dari tahun kas lain sempat menambah sudah_bayar
    const tahunKas = str(catatan.tahun_ajaran_kas);
    const tahunTujuan = str(catatan.tahun_ajaran_tujuan);
    const tagihanId = str(pendaftar.tagihan_biaya_khusus_id);
    if (pendaftar.finalized && tagihanId && tahunKas && tahunTujuan && tahunKas !== tahunTujuan) {
      const tgh = await svc.entities.BiayaKhusus
        .get(tagihanId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (tgh) {
        const sisa = Math.max(0, (Number(tgh.sudah_bayar) || 0) - nominal);
        await svc.entities.BiayaKhusus.update(tgh.id, { sudah_bayar: sisa });
      }
    }

    const hasil = await hitungUlangPembayaran(svc, pendaftarId);

    return Response.json({
      ok: true,
      pendaftar: str(pendaftar.nama),
      reg_number: str(pendaftar.reg_number),
      nominal_dihapus: nominal,
      keuangan_dihapus: keuanganDihapus,
      total_dibayar: hasil.total,
      payment_status: hasil.status,
    });
  } catch (error) {
    return Response.json({ error: error.message || String(error) }, { status: 500 });
  }
}