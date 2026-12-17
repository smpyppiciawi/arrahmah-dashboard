import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { siapkanMigrasi, terapkanMigrasi } from '../../shared/migrasiSpmb.ts';
import { str } from '../../shared/spmbEntitas.ts';

// Menetapkan SPMBPendaftar + SPMBWawancara + SPMBPembayaran sebagai SATU database aktif.
// mode = 'audit'   → laporan saja (tidak menulis apa pun)
// mode = 'migrasi' → lengkapi field kosong dari database lama, catat wawancara & pembayaran
// mode = 'hapus'   → hapus record SiswaSPMB, hanya bila audit lulus
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const mode = str(body?.mode) || 'audit';
    const svc = base44.asServiceRole;

    if (mode === 'audit') {
      const { laporan } = await siapkanMigrasi(svc);
      return Response.json({ ok: true, mode, ...laporan });
    }

    if (mode === 'migrasi') {
      const { rencana } = await siapkanMigrasi(svc);
      const hasil = await terapkanMigrasi(svc, rencana);
      const { laporan } = await siapkanMigrasi(svc);

      await svc.entities.LogMigrasiSpmb.create({
        dijalankan_at: new Date().toISOString(),
        dijalankan_oleh: str(user.full_name) || str(user.email),
        mode: 'migrasi',
        total_lama: laporan.total_lama,
        total_aktif: laporan.total_aktif,
        cocok: laporan.cocok,
        konflik: laporan.konflik.length,
        field_diisi: hasil.field_diisi,
        wawancara_dibuat: hasil.wawancara_dibuat,
        pembayaran_dibuat: hasil.pembayaran_dibuat,
        dihapus: 0,
        lulus: laporan.siap_hapus,
        ringkasan: laporan.rincian,
        catatan_konflik: laporan.konflik,
      });

      return Response.json({ ok: true, mode, hasil, ...laporan });
    }

    if (mode === 'hapus') {
      const { laporan, rencana } = await siapkanMigrasi(svc);
      if (!laporan.siap_hapus) {
        return Response.json({
          ok: false,
          mode,
          error: 'Audit belum lulus — record database lama belum dihapus.',
          ...laporan,
        });
      }

      const ids = rencana.map((p) => str(p.legacy.id)).filter(Boolean);
      let dihapus = 0;
      if (ids.length > 0) {
        await svc.entities.SiswaSPMB.deleteMany({ id: { $in: ids } });
        dihapus = ids.length;
      }

      const sesudah = await siapkanMigrasi(svc);

      await svc.entities.LogMigrasiSpmb.create({
        dijalankan_at: new Date().toISOString(),
        dijalankan_oleh: str(user.full_name) || str(user.email),
        mode: 'hapus',
        total_lama: laporan.total_lama,
        total_aktif: laporan.total_aktif,
        cocok: laporan.cocok,
        konflik: laporan.konflik.length,
        field_diisi: laporan.field_diisi,
        wawancara_dibuat: laporan.wawancara_dibuat,
        pembayaran_dibuat: laporan.pembayaran_dibuat,
        dihapus,
        lulus: true,
        ringkasan: laporan.rincian,
        catatan_konflik: laporan.konflik,
      });

      return Response.json({
        ok: true,
        mode,
        dihapus,
        sesudah: {
          total_lama: sesudah.laporan.total_lama,
          total_aktif: sesudah.laporan.total_aktif,
          sudah_bersih: sesudah.laporan.sudah_bersih,
        },
      });
    }

    return Response.json({ error: 'mode tidak dikenal' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message || String(error) }, { status: 500 });
  }
}