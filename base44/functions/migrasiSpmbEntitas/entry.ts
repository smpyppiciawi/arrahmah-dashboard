import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { pecahPatch, hitungUlangPembayaran, str } from '../../shared/spmbEntitas.ts';

const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

// Migrasi data SPMB lama (SiswaSPMB) ke entitas terpisah:
// SPMBPendaftar (biodata), SPMBWawancara (hasil wawancara), SPMBPembayaran (pembayaran).
// Idempoten: aman dijalankan berulang tanpa membuat duplikat.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const dryRun = body?.dry_run === true;

    const svc = base44.asServiceRole;

    const lama = asArray(await svc.entities.SiswaSPMB.list('-created_date', 2000));
    if (lama.length === 0) {
      return Response.json({ ok: true, pesan: 'Tidak ada data SPMB lama untuk dimigrasikan.', total_lama: 0 });
    }

    const pendaftarAda = asArray(await svc.entities.SPMBPendaftar.list('-created_date', 2000));
    const byReg = new Map();
    for (const p of pendaftarAda) if (str(p.reg_number)) byReg.set(str(p.reg_number), p);

    const wawancaraAda = asArray(await svc.entities.SPMBWawancara.list('-created_date', 2000));
    const wByReg = new Map();
    for (const w of wawancaraAda) if (str(w.reg_number)) wByReg.set(str(w.reg_number), w);

    const bayarAda = asArray(await svc.entities.SPMBPembayaran.list('-created_date', 5000));
    const pidAda = new Set(bayarAda.map((b) => str(b.payment_id)).filter(Boolean));

    const laporan = {
      total_lama: lama.length,
      pendaftar_dibuat: 0,
      pendaftar_dilewati: 0,
      wawancara_dibuat: 0,
      pembayaran_dibuat: 0,
      pembayaran_dilewati: 0,
      total_nilai_lama: 0,
      total_nilai_baru: 0,
      errors: [],
    };

    for (const l of lama) {
      const reg = str(l.reg_number);
      if (!reg) continue;

      const totalLama = (Array.isArray(l.pembayaran) ? l.pembayaran : [])
        .reduce((a, p) => a + (Number(p.nominal) || 0), 0);
      laporan.total_nilai_lama += totalLama;

      const bersih = { ...l };
      delete bersih.id;
      delete bersih.created_date;
      delete bersih.updated_date;
      delete bersih.created_by_id;
      const { pendaftar, wawancara } = pecahPatch(bersih);

      let induk = byReg.get(reg) || null;
      if (!induk) {
        if (!dryRun) {
          induk = await svc.entities.SPMBPendaftar.create(pendaftar);
          byReg.set(reg, induk);
        }
        laporan.pendaftar_dibuat++;
      } else {
        laporan.pendaftar_dilewati++;
      }

      const adaIsiWawancara = Object.entries(wawancara).some(([k, v]) => {
        if (k === 'interview_answers') return Array.isArray(v) && v.length > 0;
        return str(v) !== '';
      });

      if (adaIsiWawancara && !wByReg.has(reg) && !dryRun && induk) {
        await svc.entities.SPMBWawancara.create({
          ...wawancara,
          pendaftar_id: induk.id,
          reg_number: reg,
          uid: str(induk.uid),
          nama: str(induk.nama),
        });
        laporan.wawancara_dibuat++;
      }

      const bayar = Array.isArray(l.pembayaran) ? l.pembayaran : [];
      for (const b of bayar) {
        const pid = str(b.payment_id);
        if (!pid || pidAda.has(pid)) {
          laporan.pembayaran_dilewati++;
          continue;
        }
        if (!dryRun && induk) {
          await svc.entities.SPMBPembayaran.create({
            pendaftar_id: induk.id,
            reg_number: reg,
            uid: str(induk.uid),
            nama: str(induk.nama),
            payment_id: pid,
            tanggal: str(b.tanggal),
            jenis: str(b.jenis) || 'Biaya Pendaftaran',
            nominal: Number(b.nominal) || 0,
            catatan: str(b.catatan),
            keuangan_id: str(b.keuangan_id),
            tahun_ajaran_kas: str(b.tahun_ajaran_kas),
            tahun_ajaran_tujuan: str(b.tahun_ajaran_tujuan) || str(l.tahun_ajaran),
            dicatat_oleh: 'Migrasi SPMB',
            sumber: 'Input Manual',
          });
          pidAda.add(pid);
        }
        laporan.pembayaran_dibuat++;
      }

      if (!dryRun && induk && bayar.length > 0) {
        await hitungUlangPembayaran(svc, induk.id);
      }
    }

    // Verifikasi: jumlah record & total nilai harus cocok
    const pendaftarBaru = asArray(await svc.entities.SPMBPendaftar.list('-created_date', 2000));
    const bayarBaru = asArray(await svc.entities.SPMBPembayaran.list('-created_date', 5000));
    laporan.total_nilai_baru = bayarBaru.reduce((a, b) => a + (Number(b.nominal) || 0), 0);

    return Response.json({
      ok: true,
      dry_run: dryRun,
      ...laporan,
      verifikasi: {
        pendaftar_lama: lama.length,
        pendaftar_baru: pendaftarBaru.length,
        nilai_cocok: laporan.total_nilai_lama === laporan.total_nilai_baru,
      },
    });
  } catch (error) {
    return Response.json({ error: error.message || String(error) }, { status: 500 });
  }
}