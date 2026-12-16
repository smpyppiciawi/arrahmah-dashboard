import React, { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Wallet, CheckCircle2, XCircle, TrendingUp, HandHeart, FlaskConical, Users } from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { BULAN_SPP } from '@/lib/sppUtils';
import { hitungLaporanIuran, nominalAcuanIuran, hitungSimulasi } from '@/lib/laporanIuran';
import SegmenPilihan from '@/components/kepsek/SegmenPilihan';

const formatRupiah = (num) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num || 0);

const MODE_OPTIONS = [
  { value: 'real', label: 'Real', icon: Wallet },
  { value: 'simulasi', label: 'Simulasi', icon: FlaskConical, aktifClass: 'bg-amber-500 text-white shadow-sm' },
];

const CAKUPAN_OPTIONS = [
  { value: 'wajib', label: 'Wajib Bayar' },
  { value: 'semua', label: 'Semua Siswa' },
];

// Laporan Jenis Iuran — dua cakupan (Wajib Bayar / Semua Siswa) pada Mode Real,
// serta Mode Simulasi manual (nominal iuran + jumlah) yang tidak mengubah data.
export default function LaporanJenisIuranWidget({ siswaList, kelasList, keuanganList, tarifList, biayaKhususList, tahunAjaran, isDark, t }) {
  const jenisOptions = useMemo(() => {
    const arr = [...new Set((tarifList || []).filter(x => x.status !== 'Tidak Aktif').map(x => x.jenis_iuran || 'Lainnya'))];
    return arr.includes('SPP') ? ['SPP', ...arr.filter(j => j !== 'SPP')] : arr;
  }, [tarifList]);

  const [jenis, setJenis] = useState('SPP');
  const [bulan, setBulan] = useState(format(new Date(), 'MMMM', { locale: idLocale }));
  const [mode, setMode] = useState('real');
  const [cakupan, setCakupan] = useState('wajib');
  const [sim, setSim] = useState({ nominal: '', jumlah: '', lunas: '' });

  const isSpp = jenis === 'SPP';
  const isSimulasi = mode === 'simulasi';

  // Rentang tanggal (default: awal tahun ajaran s/d hari ini)
  const defaultRange = useMemo(() => {
    const y = parseInt((tahunAjaran || '').split('/')[0], 10);
    return { from: !isNaN(y) ? `${y}-07-01` : '', to: format(new Date(), 'yyyy-MM-dd') };
  }, [tahunAjaran]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  useEffect(() => {
    if (!dateFrom && defaultRange.from) setDateFrom(defaultRange.from);
    if (!dateTo) setDateTo(defaultRange.to);
  }, [defaultRange]); // eslint-disable-line react-hooks/exhaustive-deps

  const laporan = useMemo(() => hitungLaporanIuran({
    siswaList, kelasList, keuanganList, tarifList, biayaKhususList,
    tahunAjaran: tahunAjaran || '', jenis, bulan, dateFrom, dateTo, cakupan,
  }), [siswaList, kelasList, keuanganList, tarifList, biayaKhususList, tahunAjaran, jenis, bulan, dateFrom, dateTo, cakupan]);

  // Isian simulasi diambil dari data real sebagai titik awal, lalu bebas diubah.
  useEffect(() => {
    if (!isSimulasi) return;
    setSim({
      nominal: String(nominalAcuanIuran({ tarifList, jenis }) || ''),
      jumlah: String(laporan.jumlahSiswa || 0),
      lunas: String(laporan.lunas || 0),
    });
  }, [mode, jenis, cakupan]); // eslint-disable-line react-hooks/exhaustive-deps

  const simulasi = useMemo(() => hitungSimulasi(sim), [sim]);

  const pct = isSimulasi
    ? simulasi.pct
    : (cakupan === 'wajib' ? laporan.pctKas : laporan.pctSelesai);
  const lunas = isSimulasi ? simulasi.lunas : laporan.lunas;
  const belum = isSimulasi ? simulasi.belum : laporan.belum;

  const inputClass = `h-8 text-xs rounded-lg border px-2 ${isDark ? 'bg-slate-700/40 border-slate-600 text-slate-200' : 'bg-white border-slate-200 text-slate-700'}`;
  const nominalCards = isSimulasi
    ? [
      { label: 'Uang Masuk', value: simulasi.masuk, tone: 'text-emerald-500', bg: isDark ? 'bg-slate-700/40' : 'bg-emerald-50' },
      { label: 'Piutang', value: simulasi.piutang, tone: 'text-red-500', bg: isDark ? 'bg-slate-700/40' : 'bg-red-50' },
      { label: 'Total Tagihan', value: simulasi.tagihan, tone: isDark ? 'text-slate-200' : 'text-slate-600', bg: isDark ? 'bg-slate-700/40' : 'bg-slate-50' },
    ]
    : [
      { label: 'Uang Masuk', value: laporan.masuk, tone: 'text-emerald-500', bg: isDark ? 'bg-slate-700/40' : 'bg-emerald-50' },
      { label: 'Ditanggung Sekolah', value: laporan.ditanggung, tone: 'text-indigo-500', bg: isDark ? 'bg-slate-700/40' : 'bg-indigo-50' },
      { label: 'Piutang', value: laporan.piutang, tone: 'text-red-500', bg: isDark ? 'bg-slate-700/40' : 'bg-red-50' },
    ];

  return (
    <div className={`rounded-2xl ${t.card} p-3 md:p-4`}>
      <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
        <h3 className={`${t.text} font-bold text-sm flex items-center gap-2`}><Wallet className="w-4 h-4 text-teal-500" /> Laporan Jenis Iuran</h3>
        <SegmenPilihan options={MODE_OPTIONS} value={mode} onChange={setMode} isDark={isDark} />
      </div>

      <div className="flex gap-1.5 flex-wrap items-center mb-2">
        <Select value={jenis} onValueChange={setJenis}>
          <SelectTrigger className="w-36 h-8 text-xs"><SelectValue placeholder="Jenis Iuran" /></SelectTrigger>
          <SelectContent>
            {(jenisOptions.length ? jenisOptions : ['SPP']).map(j => <SelectItem key={j} value={j}>{j}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={bulan} onValueChange={setBulan} disabled={!isSpp}>
          <SelectTrigger className={`w-28 h-8 text-xs ${!isSpp ? 'opacity-50' : ''}`}><SelectValue placeholder="Bulan" /></SelectTrigger>
          <SelectContent>
            {BULAN_SPP.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1">
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} aria-label="Tanggal Mulai" className={inputClass} />
          <span className={`text-xs ${t.textMuted}`}>–</span>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} aria-label="Tanggal Akhir" className={inputClass} />
        </div>
      </div>

      {!isSimulasi && (
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <SegmenPilihan options={CAKUPAN_OPTIONS} value={cakupan} onChange={setCakupan} isDark={isDark} />
          <span className={`text-[10px] ${t.textSubtle}`}>
            {cakupan === 'wajib' ? 'Hanya siswa yang masih punya kewajiban' : 'Termasuk siswa Bebas Biaya'}
          </span>
        </div>
      )}

      {isSimulasi && (
        <>
          <div className={`rounded-xl border px-2.5 py-2 mb-2 ${isDark ? 'border-amber-500/40 bg-amber-500/10' : 'border-amber-300 bg-amber-50'}`}>
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600"><FlaskConical className="w-3.5 h-3.5" /> MODE SIMULASI</p>
            <p className={`text-[10px] mt-0.5 ${isDark ? 'text-amber-300/90' : 'text-amber-700'}`}>Angka dihitung dari isian di bawah. Data pembayaran tidak diubah dan tidak mewakili kas aktual.</p>
          </div>
          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
            {[
              { key: 'nominal', label: 'Nominal Iuran /siswa' },
              { key: 'jumlah', label: 'Jumlah Siswa' },
              { key: 'lunas', label: 'Jumlah Lunas' },
            ].map(f => (
              <label key={f.key} className="min-w-0">
                <span className={`block text-[10px] font-medium mb-0.5 ${t.textMuted}`}>{f.label}</span>
                <input
                  type="number"
                  min="0"
                  value={sim[f.key]}
                  onChange={e => setSim(prev => ({ ...prev, [f.key]: e.target.value }))}
                  className={`${inputClass} w-full`}
                />
              </label>
            ))}
          </div>
        </>
      )}

      <div className="mb-3">
        <div className="flex items-center justify-between mb-1.5 gap-2">
          <span className={`text-xs font-medium ${t.textMuted} flex items-center gap-1`}>
            <TrendingUp className="w-3.5 h-3.5 text-teal-500" />
            {isSimulasi ? 'Tercapai (simulasi)' : (cakupan === 'wajib' ? 'Tercapai Wajib Bayar' : 'Tercapai Semua Siswa')}
          </span>
          <span className={`${t.text} text-sm font-bold`}>{pct}%</span>
        </div>
        <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-700' : 'bg-slate-100'}`}>
          <div className={`h-full rounded-full transition-all ${isSimulasi ? 'bg-gradient-to-r from-amber-500 to-orange-500' : 'bg-gradient-to-r from-teal-500 to-emerald-500'}`} style={{ width: `${pct}%` }} />
        </div>
        <p className={`text-[10px] mt-1 ${t.textSubtle}`}>
          {isSimulasi
            ? 'Persentase = uang masuk simulasi ÷ total tagihan simulasi.'
            : cakupan === 'wajib'
              ? 'Persentase = uang masuk ÷ (uang masuk + piutang) siswa wajib bayar.'
              : 'Persentase = (uang masuk + tanggungan sekolah) ÷ total kewajiban seluruh siswa.'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-1.5 mb-2">
        {nominalCards.map(c => (
          <div key={c.label} className={`rounded-xl p-2 min-w-0 ${c.bg}`}>
            <p className={`text-[10px] font-medium truncate ${t.textMuted}`}>{c.label}</p>
            <p className={`text-xs font-bold truncate ${c.tone}`}>{formatRupiah(c.value)}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-2 mb-2 flex-wrap">
        <Badge className="bg-emerald-100 text-emerald-700"><CheckCircle2 className="w-3 h-3 mr-1" /> {lunas} Lunas</Badge>
        <Badge className="bg-red-100 text-red-700"><XCircle className="w-3 h-3 mr-1" /> {belum} Belum</Badge>
        {!isSimulasi && (
          <Badge className={isDark ? 'bg-slate-700 text-slate-300' : 'bg-slate-100 text-slate-600'}>
            <Users className="w-3 h-3 mr-1" /> {laporan.jumlahSiswa} siswa
          </Badge>
        )}
        {!isSimulasi && laporan.ditanggung > 0 && (
          <Badge className="bg-indigo-100 text-indigo-700"><HandHeart className="w-3 h-3 mr-1" /> Bebas Biaya dihitung Lunas</Badge>
        )}
      </div>

      {isSimulasi ? (
        <p className={`rounded-lg px-3 py-4 text-center text-[11px] ${isDark ? 'bg-slate-700/30 text-slate-400' : 'bg-slate-50 text-slate-500'}`}>
          Simulasi memakai {simulasi.jumlah} siswa × {formatRupiah(simulasi.nominal)} = {formatRupiah(simulasi.tagihan)}.
        </p>
      ) : (
        <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-100">
          {laporan.belumSiswa.length === 0
            ? <p className={`text-center py-6 text-xs ${t.textMuted}`}>Semua siswa pada cakupan ini sudah terbayar 🎉</p>
            : [...laporan.belumSiswa].sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id')).map(s => (
              <div key={s.id} className={`flex items-center justify-between px-3 py-2 text-xs border-b border-slate-100 last:border-0 ${isDark ? 'bg-slate-800/40' : 'bg-white'}`}>
                <span className={`font-medium ${t.text}`}>{s.nama}</span>
                <Badge className="bg-slate-100 text-slate-600">{s.nama_kelas}</Badge>
              </div>
            ))}
        </div>
      )}
      {!isSpp && <p className={`text-[10px] ${t.textSubtle} mt-2`}>Filter bulan hanya berlaku untuk iuran SPP (bulanan).</p>}
    </div>
  );
}