import { str } from './rekonsiliasiCore.ts';

export const TARIF_PPDB_JENIS = ['PPDB Gel 1', 'PPDB Gel 2'];
export const STATUS_ARSIP_SPMB = ['tarik_berkas', 'undur_diri'];

const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

/**
 * Membaca gerbang tahun ajaran untuk finalisasi SPMB.
 * rollover_selesai = ada LogTahunAjaran berstatus Completed yang
 * tahun_ajaran_baru-nya sama dengan tahun ajaran aktif sistem.
 */
export async function bacaGerbangFinalisasi(svc) {
  const pengaturan = asArray(await svc.entities.PengaturanAplikasi.list());
  const tahunAktif = str(pengaturan[0]?.tahun_ajaran_aktif);

  const logs = asArray(await svc.entities.LogTahunAjaran.filter({ status: 'Completed' }, '-completed_at', 100));
  const log = tahunAktif ? logs.find((l) => str(l.tahun_ajaran_baru) === tahunAktif) : null;

  return {
    tahun_ajaran_aktif: tahunAktif,
    rollover_selesai: !!log,
    rollover_dari: log ? str(log.tahun_ajaran_lama) : '',
    rollover_at: log ? str(log.completed_at || log.tanggal_migrasi) : '',
  };
}

/**
 * Aturan kelayakan finalisasi satu pendaftar (dipakai server & layar).
 * Finalisasi hanya boleh saat pergantian tahun ajaran sudah berhasil DAN
 * tahun ajaran aktif sistem sama dengan tahun ajaran tujuan pendaftar.
 */
export function cekKelayakanFinalisasi(pendaftar, gerbang) {
  if (STATUS_ARSIP_SPMB.includes(str(pendaftar?.status))) {
    return {
      boleh: false,
      kode: 'ARSIP',
      alasan: 'Pendaftar tarik berkas / undur diri — data tetap diarsipkan dengan riwayat pembayaran, tanpa tagihan siswa aktif.',
    };
  }
  if (str(pendaftar?.status) !== 'accepted') {
    return { boleh: false, kode: 'BELUM_DITERIMA', alasan: 'Pendaftar belum berstatus Diterima.' };
  }
  if (!gerbang?.tahun_ajaran_aktif) {
    return { boleh: false, kode: 'TA_KOSONG', alasan: 'Tahun ajaran aktif sistem belum ditetapkan.' };
  }
  if (!gerbang?.rollover_selesai) {
    return {
      boleh: false,
      kode: 'ROLLOVER_BELUM',
      alasan: `Proses finalisasi & pergantian tahun ajaran ke ${gerbang.tahun_ajaran_aktif} belum berhasil.`,
    };
  }
  const taTujuan = str(pendaftar?.tahun_ajaran);
  if (!taTujuan) {
    return { boleh: false, kode: 'TA_TUJUAN_KOSONG', alasan: 'Tahun ajaran tujuan pendaftar belum diisi.' };
  }
  if (taTujuan !== gerbang.tahun_ajaran_aktif) {
    return {
      boleh: false,
      kode: 'TA_TIDAK_COCOK',
      alasan: `Tahun ajaran aktif ${gerbang.tahun_ajaran_aktif} belum sama dengan tahun ajaran tujuan pendaftar ${taTujuan}.`,
    };
  }
  return { boleh: true, kode: 'SIAP', alasan: '' };
}

/**
 * Pastikan kewajiban (tagihan) PPDB siswa aktif ada dan tertaut.
 * Idempoten: memakai tagihan tertaut lebih dulu, lalu mencari kecocokan
 * pasti siswa + tarif + tahun ajaran tujuan sebelum membuat record baru.
 * Nominal memakai snapshot tarif pendaftar agar perubahan tarif berikutnya
 * tidak mengubah kewajiban yang sudah terbentuk.
 */
export async function pastikanTagihanSpmb(svc, pendaftar, siswa, taTujuan) {
  const now = new Date().toISOString();

  // Snapshot biaya pendaftar (biaya akhir setelah biaya khusus & beasiswa).
  // Bila pendaftar lama belum punya snapshot, acuan lamanya tetap dipakai.
  const adaSnapshot = Number(pendaftar?.biaya_akhir) > 0 || !!str(pendaftar?.biaya_ditetapkan_at);
  const nominalSnapshot = adaSnapshot
    ? Number(pendaftar?.biaya_akhir) || 0
    : Number(pendaftar?.biaya_tertagih) || 0;
  const snapshotAt = str(pendaftar?.biaya_ditetapkan_at) || str(pendaftar?.finalized_at) || now;
  const kategoriBiaya = str(pendaftar?.kategori_biaya) || 'Reguler';
  const beasiswaAktif = !!pendaftar?.beasiswa_aktif;
  const beasiswaIds = Array.isArray(pendaftar?.beasiswa_item_ids) ? pendaftar.beasiswa_item_ids.map(str) : [];
  const kategoriTagihan =
    kategoriBiaya === 'Yatim Piatu' ? 'Yatim/Yatim Piatu Full'
      : kategoriBiaya === 'Yatim' ? 'Yatim'
        : beasiswaAktif ? 'Beasiswa Yayasan' : 'Lainnya';

  const snapshot = {
    sumber: 'SPMB',
    spmb_pendaftar_id: str(pendaftar?.id),
    spmb_reg_number: str(pendaftar?.reg_number),
    spmb_uid: str(pendaftar?.uid),
    tarif_dasar: Number(pendaftar?.tarif_dasar) || 0,
    rincian_biaya: Array.isArray(pendaftar?.rincian_biaya) ? pendaftar.rincian_biaya : [],
    kategori_biaya: kategoriBiaya,
    beasiswa_aktif: beasiswaAktif,
    beasiswa_item_ids: beasiswaIds,
    biaya_akhir: nominalSnapshot,
    snapshot_at: snapshotAt,
    snapshot_versi: Number(pendaftar?.gelombang_versi) || 0,
  };

  const tagihanId = str(pendaftar?.tagihan_biaya_khusus_id);
  if (tagihanId) {
    const ada = await svc.entities.BiayaKhusus.get(tagihanId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (ada) {
      // Perbarui snapshot kewajiban bila biaya pendaftar berubah; nominal hanya
      // ditimpa saat pendaftar benar-benar punya snapshot (hindari menimpa
      // koreksi manual pada pendaftar lama).
      const bedaNominal = adaSnapshot && Number(ada.nominal_khusus) !== nominalSnapshot;
      const bedaSnapshot = str(ada.snapshot_at) !== snapshotAt || str(ada.sumber) !== 'SPMB';
      if (bedaNominal || bedaSnapshot) {
        const patch = { ...snapshot, kategori: kategoriTagihan };
        if (adaSnapshot) patch.nominal_khusus = nominalSnapshot;
        patch.biaya_akhir = adaSnapshot ? nominalSnapshot : Number(ada.nominal_khusus) || 0;
        const diperbarui = await svc.entities.BiayaKhusus.update(ada.id, patch);
        return { tagihan: diperbarui, alasan: '' };
      }
      return { tagihan: ada, alasan: '' };
    }
  }

  let tarif = null;
  const tarifId = str(pendaftar?.tarif_iuran_id);
  if (tarifId) {
    tarif = await svc.entities.TarifIuran.get(tarifId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
  }
  if (!tarif) {
    const semuaTarif = asArray(await svc.entities.TarifIuran.filter({ status: 'Aktif' }));
    const gelombang = str(pendaftar?.wave).toLowerCase();
    tarif = semuaTarif.find((t) => {
      if (!TARIF_PPDB_JENIS.includes(str(t.jenis_iuran))) return false;
      if (str(t.tahun_ajaran) !== taTujuan) return false;
      return !gelombang || str(t.nama).toLowerCase().includes(gelombang);
    }) || null;
  }
  if (!tarif) {
    return {
      tagihan: null,
      alasan: `Tarif PPDB untuk tahun ajaran ${taTujuan} belum ditetapkan Bendahara — kewajiban siswa belum dibuat.`,
    };
  }

  const sudahAda = asArray(
    await svc.entities.BiayaKhusus.filter({ siswa_id: siswa.id, tarif_iuran_id: tarif.id, tahun_ajaran: taTujuan })
  );
  if (sudahAda[0]) {
    // Lengkapi snapshot pada kewajiban lama yang belum punya penanda SPMB.
    if (str(sudahAda[0].sumber) !== 'SPMB') {
      const patch = { ...snapshot, kategori: kategoriTagihan };
      if (adaSnapshot) patch.nominal_khusus = nominalSnapshot;
      patch.biaya_akhir = adaSnapshot ? nominalSnapshot : Number(sudahAda[0].nominal_khusus) || 0;
      const diperbarui = await svc.entities.BiayaKhusus.update(sudahAda[0].id, patch);
      return { tagihan: diperbarui, alasan: '' };
    }
    return { tagihan: sudahAda[0], alasan: '' };
  }

  // Pembayaran dari tahun kas lain sudah masuk kas tahun tersebut, jadi diakui
  // sebagai "sudah dibayar" manual. Pembayaran pada tahun tujuan tetap dihitung
  // dari transaksi agar tidak dobel.
  const pembayaran = Array.isArray(pendaftar?.pembayaran) ? pendaftar.pembayaran : [];
  const sudahBayar = pembayaran.reduce((total, p) => {
    const tahunKas = str(p.tahun_ajaran_kas);
    if (tahunKas && tahunKas === taTujuan) return total;
    return total + (Number(p.nominal) || 0);
  }, 0);

  const nominal = nominalSnapshot || Number(pendaftar?.biaya_tertagih) || Number(tarif.nominal) || 0;

  const tagihan = await svc.entities.BiayaKhusus.create({
    siswa_id: siswa.id,
    nama_siswa: str(siswa.nama),
    nama_kelas: str(siswa.nama_kelas),
    tarif_iuran_id: tarif.id,
    nama_iuran: str(tarif.nama) || str(pendaftar?.wave) || 'PPDB',
    nominal_khusus: nominal,
    sudah_bayar: sudahBayar,
    is_gratis: nominal <= 0,
    kategori: kategoriTagihan,
    keterangan: `Kewajiban SPMB ${str(pendaftar?.reg_number)} — snapshot tarif ${str(tarif.nama)} TA ${taTujuan}`,
    tahun_ajaran: taTujuan,
    ...snapshot,
    biaya_akhir: nominal,
  });

  return { tagihan, alasan: '' };
}

/** Status ringkas kewajiban SPMB dari satu record BiayaKhusus. */
export function statusTagihanSpmb(tagihan) {
  if (!tagihan) return { tagihan: 0, dibayar: 0, sisa: 0, status: '-' };
  const tagihanNominal = Number(tagihan.nominal_khusus) || 0;
  const dibayar = Number(tagihan.sudah_bayar) || 0;
  const sisa = Math.max(0, tagihanNominal - dibayar);
  const status = tagihanNominal <= 0 || sisa <= 0 ? 'Lunas' : (dibayar > 0 ? 'Cicil' : 'Belum Lunas');
  return { tagihan: tagihanNominal, dibayar, sisa, status };
}