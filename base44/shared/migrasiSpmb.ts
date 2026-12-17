// Inti migrasi "satu database SPMB":
// memeriksa (audit) perbedaan SiswaSPMB (lama) dengan SPMBPendaftar / SPMBWawancara /
// SPMBPembayaran (aktif), menggabungkan HANYA field yang masih kosong di database aktif,
// lalu menyiapkan penghapusan record lama setelah audit lulus. Idempoten.

import { pecahPatch, hitungUlangPembayaran, str } from './spmbEntitas.ts';

export const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

// Field sistem / turunan yang tidak ikut disalin
const SISTEM = ['id', 'created_date', 'updated_date', 'created_by_id', 'pembayaran', 'spmb_updated_at'];
const TURUNAN = ['payment_status', 'total_dibayar'];
// Status finalisasi: tidak pernah disalin otomatis ke record aktif yang sudah ada
const FINALISASI = ['finalized', 'finalized_at', 'siswa_id', 'tagihan_biaya_khusus_id'];

const angka = (v) => Number(v) || 0;
const sama = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function kosong(v) {
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

function isiLegacy(l) {
  const bersih = { ...l };
  for (const k of [...SISTEM, ...TURUNAN]) delete bersih[k];
  return bersih;
}

/** Baca seluruh data lalu susun laporan audit + rencana perubahan (tanpa menulis apa pun). */
export async function siapkanMigrasi(svc) {
  const [lamaRes, aktifRes, wawRes, bayarRes] = await Promise.all([
    svc.entities.SiswaSPMB.list('-created_date', 5000),
    svc.entities.SPMBPendaftar.list('-created_date', 5000),
    svc.entities.SPMBWawancara.list('-created_date', 5000),
    svc.entities.SPMBPembayaran.list('-created_date', 10000),
  ]);
  const lama = asArray(lamaRes);
  const aktif = asArray(aktifRes);
  const wawancara = asArray(wawRes);
  const bayar = asArray(bayarRes);

  const aktifByReg = new Map();
  const aktifByUid = new Map();
  for (const p of aktif) {
    if (str(p.reg_number)) aktifByReg.set(str(p.reg_number), p);
    if (str(p.uid)) aktifByUid.set(str(p.uid), p);
  }

  const wByP = new Map();
  for (const w of wawancara) if (str(w.pendaftar_id)) wByP.set(str(w.pendaftar_id), w);

  const pidAda = new Set(bayar.map((b) => str(b.payment_id)).filter(Boolean));

  const regHit = new Map();
  for (const l of lama) {
    const r = str(l.reg_number);
    if (r) regHit.set(r, (regHit.get(r) || 0) + 1);
  }

  const rencana = [];
  const cocok = [];
  const tidakCocok = [];
  const perField = new Map();
  let statusTanpaRincian = 0;
  let finalisasiLama = 0;
  let fieldDiisiTotal = 0;
  let nilaiTakTerek = 0;
  let nilaiAkanDitambah = 0;
  let wawancaraDibuat = 0;
  let wawancaraDilengkapi = 0;
  let pembayaranDibuat = 0;
  let pembayaranSudah = 0;

  for (const l of lama) {
    const reg = str(l.reg_number);
    const uid = str(l.uid);

    if (!reg && !uid) {
      tidakCocok.push({
        legacy_id: str(l.id),
        nama: str(l.nama),
        alasan: 'Tanpa nomor pendaftaran dan tanpa UID — tidak bisa dipastikan pasangannya.',
      });
      continue;
    }

    const induk = (reg && aktifByReg.get(reg)) || (uid && aktifByUid.get(uid)) || null;
    const { pendaftar: isiPendaftar, wawancara: isiWawancara } = pecahPatch(isiLegacy(l));

    const fieldDiisi = [];
    if (induk) {
      for (const [k, v] of Object.entries(isiPendaftar)) {
        if (kosong(v)) continue;
        if (FINALISASI.includes(k)) {
          if (kosong(induk[k])) {
            finalisasiLama++;
            const e = perField.get('finalisasi') || {
              jenis: 'Status finalisasi hanya ada di database lama',
              jumlah: 0,
              contoh: '',
            };
            e.jumlah++;
            if (!e.contoh) e.contoh = `${reg} ${str(l.nama)} — perlu ditinjau manual, tidak disalin otomatis`;
            perField.set('finalisasi', e);
          }
          continue;
        }
        if (kosong(induk[k])) fieldDiisi.push(k);
        else if (!sama(induk[k], v)) {
          const e = perField.get(k) || { jenis: `Nilai berbeda: ${k}`, jumlah: 0, contoh: '' };
          e.jumlah++;
          if (!e.contoh) e.contoh = `${reg} — lama "${str(v)}", aktif "${str(induk[k])}" (aktif dipertahankan)`;
          perField.set(k, e);
        }
      }
    } else {
      for (const [k, v] of Object.entries(isiPendaftar)) {
        if (!kosong(v) && !FINALISASI.includes(k)) fieldDiisi.push(k);
      }
    }

    // Wawancara
    const adaWaw = induk ? wByP.get(str(induk.id)) || null : null;
    const isiWaw = Object.entries(isiWawancara).filter(([k, v]) =>
      k === 'interview_answers' ? Array.isArray(v) && v.length > 0 : !kosong(v)
    );
    let wawAksi = 'tidak_ada';
    let wawPerlu = [];
    if (isiWaw.length > 0) {
      if (!adaWaw) {
        wawAksi = 'buat';
        wawancaraDibuat++;
      } else {
        wawPerlu = isiWaw.filter(([k]) => kosong(adaWaw[k])).map(([k]) => k);
        if (wawPerlu.length > 0) {
          wawAksi = 'lengkapi';
          wawancaraDilengkapi++;
        } else wawAksi = 'sudah_lengkap';
      }
    }

    // Pembayaran
    const daftarBayar = Array.isArray(l.pembayaran) ? l.pembayaran : [];
    const bayarBaru = [];
    for (let i = 0; i < daftarBayar.length; i++) {
      const b = daftarBayar[i] || {};
      const pid = str(b.payment_id) || `lg-${str(l.id)}-${i + 1}`;
      if (pidAda.has(pid)) {
        pembayaranSudah++;
        continue;
      }
      const nominal = angka(b.nominal);
      bayarBaru.push({
        payment_id: pid,
        tanggal: str(b.tanggal),
        jenis: str(b.jenis) || 'Biaya Pendaftaran',
        nominal,
        catatan: str(b.catatan),
        keuangan_id: str(b.keuangan_id),
        tahun_ajaran_kas: str(b.tahun_ajaran_kas),
        tahun_ajaran_tujuan: str(b.tahun_ajaran_tujuan) || str(l.tahun_ajaran),
      });
      nilaiAkanDitambah += nominal;
      pembayaranDibuat++;
    }

    const totalLama = daftarBayar.reduce((a, b) => a + angka(b?.nominal), 0);
    const klaim = totalLama > 0 ? totalLama : angka(l.total_dibayar);
    const nilaiAktif = induk
      ? bayar.filter((b) => str(b.pendaftar_id) === str(induk.id)).reduce((a, b) => a + angka(b.nominal), 0)
      : 0;
    const kurang = Math.max(0, klaim - nilaiAktif - bayarBaru.reduce((a, b) => a + b.nominal, 0));
    nilaiTakTerek += kurang;

    const tanpaRincian = !kosong(l.payment_status) && daftarBayar.length === 0;
    if (tanpaRincian) statusTanpaRincian++;

    fieldDiisiTotal += fieldDiisi.length;

    rencana.push({
      legacy: l,
      induk,
      reg,
      isiPendaftar,
      isiWawancara,
      fieldDiisi,
      wawAksi,
      wawId: adaWaw ? str(adaWaw.id) : '',
      wawPerlu,
      bayarBaru,
    });

    cocok.push({
      legacy_id: str(l.id),
      pendaftar_id: induk ? str(induk.id) : '',
      reg_number: reg,
      nama: str(l.nama),
      aksi: induk ? 'cocok' : 'buat_baru',
      field_diisi: fieldDiisi,
      wawancara: wawAksi,
      pembayaran_baru: bayarBaru.length,
    });
  }

  const duplikat = [...regHit.entries()]
    .filter(([, n]) => n > 1)
    .map(([r, n]) => ({ reg_number: r, jumlah: n }));

  const alasan = [];
  if (duplikat.length > 0) alasan.push('Ada nomor pendaftaran ganda pada database lama.');
  if (tidakCocok.length > 0) alasan.push('Ada record lama tanpa nomor pendaftaran/UID.');
  if (nilaiTakTerek > 0) {
    alasan.push('Ada nilai pembayaran lama yang belum dapat direkonstruksi menjadi rincian pembayaran.');
  }

  const konflik = [...perField.values()];
  if (statusTanpaRincian > 0) {
    konflik.push({
      jenis: 'Status pembayaran tanpa rincian',
      jumlah: statusTanpaRincian,
      contoh: 'Status "Lunas" pada database lama tanpa baris pembayaran — status aktif dihitung ulang dari rincian, tidak disalin.',
    });
  }

  const laporan = {
    total_lama: lama.length,
    total_aktif: aktif.length,
    sudah_bersih: lama.length === 0,
    cocok: cocok.filter((c) => c.aksi === 'cocok').length,
    akan_dibuat: cocok.filter((c) => c.aksi === 'buat_baru').length,
    tidak_cocok: tidakCocok.length,
    duplikat,
    field_diisi: fieldDiisiTotal,
    wawancara_dibuat: wawancaraDibuat,
    wawancara_dilengkapi: wawancaraDilengkapi,
    pembayaran_dibuat: pembayaranDibuat,
    pembayaran_sudah_ada: pembayaranSudah,
    nilai_akan_ditambah: nilaiAkanDitambah,
    nilai_tak_terekonstruksi: nilaiTakTerek,
    konflik,
    rincian: cocok,
    tidak_cocok_detail: tidakCocok,
    siap_hapus: lama.length > 0 && alasan.length === 0,
    alasan_tidak_siap: alasan,
  };

  return { laporan, rencana };
}

/** Terapkan: lengkapi field kosong, buat/lengkapi wawancara, catat pembayaran baru. */
export async function terapkanMigrasi(svc, rencana) {
  const hasil = {
    pendaftar_dibuat: 0,
    pendaftar_dilengkapi: 0,
    field_diisi: 0,
    wawancara_dibuat: 0,
    wawancara_dilengkapi: 0,
    pembayaran_dibuat: 0,
    nilai_pembayaran: 0,
  };

  for (const p of rencana) {
    let induk = p.induk;

    if (!induk) {
      induk = await svc.entities.SPMBPendaftar.create({ ...p.isiPendaftar, total_dibayar: 0, payment_status: '' });
      hasil.pendaftar_dibuat++;
    } else if (p.fieldDiisi.length > 0) {
      const patch = {};
      for (const k of p.fieldDiisi) patch[k] = p.isiPendaftar[k];
      await svc.entities.SPMBPendaftar.update(induk.id, patch);
      hasil.pendaftar_dilengkapi++;
      hasil.field_diisi += p.fieldDiisi.length;
    }

    const kepala = {
      pendaftar_id: str(induk.id),
      reg_number: str(induk.reg_number),
      uid: str(induk.uid),
      nama: str(induk.nama),
    };

    if (p.wawAksi === 'buat') {
      await svc.entities.SPMBWawancara.create({ ...p.isiWawancara, ...kepala });
      hasil.wawancara_dibuat++;
    } else if (p.wawAksi === 'lengkapi' && p.wawId) {
      const patch = {};
      for (const k of p.wawPerlu) patch[k] = p.isiWawancara[k];
      await svc.entities.SPMBWawancara.update(p.wawId, patch);
      hasil.wawancara_dilengkapi++;
    }

    for (const b of p.bayarBaru) {
      await svc.entities.SPMBPembayaran.create({
        ...b,
        ...kepala,
        dicatat_oleh: 'Migrasi SPMB',
        sumber: 'Input Manual',
      });
      hasil.pembayaran_dibuat++;
      hasil.nilai_pembayaran += b.nominal;
    }

    if (p.bayarBaru.length > 0) await hitungUlangPembayaran(svc, induk.id);
  }

  return hasil;
}