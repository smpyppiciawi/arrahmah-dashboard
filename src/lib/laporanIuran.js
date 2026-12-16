import {
  getSppTarif, getGratisBulanSPP, computeStatusKeuangan, getTingkat, tarifMatchesTingkat,
} from '@/lib/sppUtils';

const pengaliPeriode = (periode) => (periode === 'Bulanan' ? 12 : periode === 'Semester' ? 2 : 1);

// Nilai tagihan standar yang ditanggung sekolah untuk satu item tarif pada satu siswa.
const nilaiDitanggung = (tarif, bk) => {
  if (!tarif || !bk) return 0;
  const standar = (tarif.nominal || 0) * pengaliPeriode(tarif.periode);
  if (bk.is_gratis) return standar;
  if (bk.nominal_khusus != null) {
    return Math.max(0, standar - (bk.nominal_khusus || 0) * pengaliPeriode(tarif.periode));
  }
  return 0;
};

/**
 * Laporan jenis iuran dengan dua cakupan:
 * - 'wajib'  : hanya siswa yang masih punya kewajiban setelah bantuan sekolah
 *              (Bebas Biaya penuh tidak dihitung sama sekali).
 * - 'semua'  : seluruh siswa aktif; siswa Bebas Biaya dihitung Lunas lewat
 *              tanggungan sekolah, bukan lewat uang masuk kas.
 * Uang masuk, nilai tanggungan sekolah, dan piutang selalu dipisah.
 */
export function hitungLaporanIuran({
  siswaList = [], kelasList = [], keuanganList = [], tarifList = [],
  biayaKhususList = [], tahunAjaran = '', jenis = 'SPP', bulan = '',
  dateFrom = '', dateTo = '', cakupan = 'wajib',
}) {
  const isSpp = jenis === 'SPP';
  const inRange = (k) => (!dateFrom || (k.tanggal || '') >= dateFrom) && (!dateTo || (k.tanggal || '') <= dateTo);
  const payments = (keuanganList || []).filter(k =>
    k.jenis !== 'Pengeluaran' && !k.is_iuran_muka &&
    (!tahunAjaran || !k.tahun_ajaran || k.tahun_ajaran === tahunAjaran) && inRange(k)
  );

  const rows = [];
  (siswaList || []).filter(s => s.status === 'Aktif').forEach((s) => {
    const tingkat = getTingkat(s, kelasList);

    if (isSpp) {
      const tarif = getSppTarif(tarifList, tingkat);
      if (!tarif) return;
      const bk = (biayaKhususList || []).find(b => b.siswa_id === s.id && b.tarif_iuran_id === tarif.id);
      const standar = tarif.nominal || 0;
      const nominalSiswa = bk?.is_gratis ? 0 : (bk?.nominal_khusus != null ? bk.nominal_khusus : standar);
      const trans = payments.filter(k => k.siswa_id === s.id &&
        ((k.tipe_transaksi || '').toLowerCase().includes('spp') || (k.bulan_dibayar || []).length > 0));
      const gratis = getGratisBulanSPP(s.id, biayaKhususList, tarifList, trans);
      const bebasBulan = !!bk?.is_gratis || gratis.includes(bulan);
      const tagihan = bebasBulan ? 0 : nominalSiswa;
      const ditanggung = bebasBulan ? standar : Math.max(0, standar - nominalSiswa);
      const dibayar = trans
        .filter(k => (k.bulan_dibayar || []).includes(bulan))
        .reduce((a, k) => a + (k.jumlah || 0), 0);
      rows.push({ siswa: s, tagihan, dibayar, ditanggung, sisa: Math.max(0, tagihan - dibayar) });
      return;
    }

    const st = computeStatusKeuangan({
      siswa: s,
      keuanganList: payments.filter(k => k.siswa_id === s.id),
      tarifList,
      biayaKhususList,
      kelasList,
      tahunAjaran: tahunAjaran || '',
      iuranNama: null,
    });
    const items = st.items.filter(i => i.jenis === jenis);
    if (items.length === 0) return;
    const ditanggung = (tarifList || [])
      .filter(t => (t.jenis_iuran || 'Lainnya') === jenis && t.status !== 'Tidak Aktif' && tarifMatchesTingkat(t, tingkat))
      .reduce((a, t) => a + nilaiDitanggung(t, (biayaKhususList || []).find(b => b.siswa_id === s.id && b.tarif_iuran_id === t.id)), 0);
    rows.push({
      siswa: s,
      tagihan: items.reduce((a, i) => a + (i.tagihan || 0), 0),
      dibayar: items.reduce((a, i) => a + (i.dibayar || 0), 0),
      ditanggung,
      sisa: items.reduce((a, i) => a + (i.sisa_setahun || 0), 0),
    });
  });

  const dalamCakupan = rows.filter(r => cakupan === 'semua' || r.tagihan > 0);
  const masuk = dalamCakupan.reduce((a, r) => a + r.dibayar, 0);
  const piutang = dalamCakupan.reduce((a, r) => a + r.sisa, 0);
  const ditanggung = dalamCakupan.reduce((a, r) => a + r.ditanggung, 0);
  const belumSiswa = dalamCakupan.filter(r => r.sisa > 0).map(r => r.siswa);

  const dasarKas = masuk + piutang;
  const dasarSelesai = masuk + ditanggung + piutang;

  return {
    lunas: dalamCakupan.filter(r => r.sisa <= 0).length,
    belum: belumSiswa.length,
    jumlahSiswa: dalamCakupan.length,
    masuk,
    ditanggung,
    piutang,
    belumSiswa,
    pctKas: dasarKas > 0 ? Math.round((masuk / dasarKas) * 100) : 0,
    pctSelesai: dasarSelesai > 0 ? Math.round(((masuk + ditanggung) / dasarSelesai) * 100) : 0,
  };
}

// Nominal acuan awal untuk isian simulasi (tarif aktif sesuai jenis iuran).
export function nominalAcuanIuran({ tarifList = [], jenis = 'SPP' }) {
  const aktif = (tarifList || []).filter(t => t.status !== 'Tidak Aktif');
  if (jenis === 'SPP') {
    return aktif.find(t => (t.nama || '').toLowerCase().includes('spp') && t.periode === 'Bulanan')?.nominal || 0;
  }
  return aktif.find(t => (t.jenis_iuran || 'Lainnya') === jenis)?.nominal || 0;
}

/**
 * Mode Simulasi — hitung manual dari nominal iuran dan jumlah siswa.
 * Tidak menyimpan atau mengubah data apa pun.
 */
export function hitungSimulasi({ nominal = 0, jumlah = 0, lunas = 0 }) {
  const n = Math.max(0, Number(nominal) || 0);
  const total = Math.max(0, Math.floor(Number(jumlah) || 0));
  const l = Math.min(total, Math.max(0, Math.floor(Number(lunas) || 0)));
  const belum = Math.max(0, total - l);
  const tagihan = total * n;
  const masuk = l * n;
  const piutang = belum * n;
  return {
    nominal: n, jumlah: total, lunas: l, belum, masuk, piutang, tagihan,
    pct: tagihan > 0 ? Math.round((masuk / tagihan) * 100) : 0,
  };
}