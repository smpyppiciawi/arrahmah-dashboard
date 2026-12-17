// Menyelaraskan nominal biaya SPMB dengan Tarif Iuran yang ditetapkan Bendahara.
// 1. Nominal GelombangSPMB disamakan dengan Tarif Iuran tertaut (tarif_iuran_id).
// 2. biaya_tertagih seluruh pendaftar disamakan dengan gelombangnya (atau tarifnya
//    bila pendaftar belum punya gelombang), lalu status pembayaran dihitung ulang.
// Riwayat pembayaran (SPMBPembayaran) dan transaksi kas (Keuangan) tidak disentuh.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

const ALLOWED_ROLES = ['admin', 'tu', 'kepsek', 'bendahara'];
const CHUNK = 200;

const str = (v) => (v === null || v === undefined ? '' : String(v));
const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

function statusPembayaran(total, biaya) {
  const t = Number(total) || 0;
  const b = Number(biaya) || 0;
  if (b > 0 && t >= b) return 'Lunas';
  if (t > 0) return 'Cicilan';
  return '';
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ALLOWED_ROLES.includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const gelombangId = str(body.gelombang_id);
    const svc = base44.asServiceRole;

    const [gelombangList, tarifList, pendaftarList, bayarList] = await Promise.all([
      asArray(await svc.entities.GelombangSPMB.list()),
      asArray(await svc.entities.TarifIuran.list()),
      asArray(await svc.entities.SPMBPendaftar.list('-created_date', 2000)),
      asArray(await svc.entities.SPMBPembayaran.list('-created_date', 5000)),
    ]);

    const tarifById = new Map(tarifList.map((t) => [str(t.id), t]));

    // ===== 1. Nominal gelombang mengikuti Tarif Iuran tertaut =====
    const gelById = new Map();
    let gelombangDiperbarui = 0;
    for (const g of gelombangList) {
      const tarif = tarifById.get(str(g.tarif_iuran_id));
      let biaya = Number(g.biaya) || 0;
      if (tarif && Number(tarif.nominal) !== biaya) {
        biaya = Number(tarif.nominal) || 0;
        await svc.entities.GelombangSPMB.update(g.id, { biaya });
        gelombangDiperbarui++;
      }
      gelById.set(str(g.id), { ...g, biaya });
    }

    // ===== 2. Total pembayaran tercatat per pendaftar =====
    const totalByP = new Map();
    for (const b of bayarList) {
      const k = str(b.pendaftar_id);
      if (!k) continue;
      totalByP.set(k, (totalByP.get(k) || 0) + (Number(b.nominal) || 0));
    }

    // ===== 3. biaya_tertagih pendaftar disamakan dengan acuannya =====
    const patches = [];
    let tanpaAcuan = 0;
    let dilewati = 0;
    for (const p of pendaftarList) {
      if (gelombangId && str(p.gelombang_id) !== gelombangId) continue;

      // Pendaftar yang sudah punya snapshot biaya (termasuk hasil keringanan
      // Bendahara) tidak diubah otomatis — snapshotnya tetap.
      if (Number(p.biaya_akhir) > 0 || str(p.biaya_ditetapkan_at)) { dilewati++; continue; }

      let biaya = null;
      const gel = gelById.get(str(p.gelombang_id));
      if (gel) {
        biaya = Number(gel.biaya) || 0;
      } else {
        const tarif = tarifById.get(str(p.tarif_iuran_id));
        if (tarif) biaya = Number(tarif.nominal) || 0;
      }
      if (biaya === null) { tanpaAcuan++; continue; }

      const kunci = str(p.id);
      const total = totalByP.has(kunci) ? totalByP.get(kunci) : (Number(p.total_dibayar) || 0);
      const status = statusPembayaran(total, biaya);

      const patch = { id: p.id };
      let ubah = false;
      if (Number(p.biaya_tertagih) !== biaya) { patch.biaya_tertagih = biaya; ubah = true; }
      if (str(p.payment_status) !== status) { patch.payment_status = status; ubah = true; }
      if (ubah) patches.push(patch);
    }

    for (let i = 0; i < patches.length; i += CHUNK) {
      await svc.entities.SPMBPendaftar.bulkUpdate(patches.slice(i, i + CHUNK));
    }

    return Response.json({
      ok: true,
      gelombang_diperiksa: gelombangList.length,
      gelombang_diperbarui: gelombangDiperbarui,
      pendaftar_diperiksa: gelombangId ? pendaftarList.filter((p) => str(p.gelombang_id) === gelombangId).length : pendaftarList.length,
      pendaftar_diperbarui: patches.length,
      pendaftar_dilewati: dilewati,
      tanpa_acuan: tanpaAcuan,
    });
  } catch (error) {
    return Response.json({ error: error.message || String(error) }, { status: 500 });
  }
}