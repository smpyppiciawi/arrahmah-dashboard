import React, { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Wallet, CalendarClock, Link2Off } from 'lucide-react';

const fmt = (n) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(n) || 0);

// Laporan SPMB lintas tahun: memisahkan TAHUN KAS (kapan uang diterima)
// dari TAHUN AJARAN TUJUAN (penerimaan siswa yang dibiayai).
export default function SpmbLintasTahun({ keuanganList = [], tahunAjaranAktif = '' }) {
  const [kas, setKas] = useState('__semua__');
  const [tujuan, setTujuan] = useState('__semua__');

  const rows = useMemo(
    () => (keuanganList || []).filter((k) => k.sumber_rekening === 'SPMB' || k.spmb_reg_number),
    [keuanganList]
  );

  const opsiKas = useMemo(
    () => [...new Set(rows.map((r) => r.tahun_ajaran).filter(Boolean))].sort((a, b) => b.localeCompare(a)),
    [rows]
  );
  const opsiTujuan = useMemo(
    () => [...new Set(rows.map((r) => r.spmb_tahun_ajaran).filter(Boolean))].sort((a, b) => b.localeCompare(a)),
    [rows]
  );

  const filtered = useMemo(
    () =>
      rows
        .filter((r) => {
          if (kas !== '__semua__' && (r.tahun_ajaran || '') !== kas) return false;
          if (tujuan !== '__semua__' && (r.spmb_tahun_ajaran || '') !== tujuan) return false;
          return true;
        })
        .sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || ''))),
    [rows, kas, tujuan]
  );

  const total = filtered.reduce((a, r) => a + (Number(r.jumlah) || 0), 0);
  const belumTaut = filtered.filter((r) => !r.siswa_id).length;

  const perTujuan = useMemo(() => {
    const map = {};
    filtered.forEach((r) => {
      const t = r.spmb_tahun_ajaran || 'Belum ditautkan';
      map[t] = (map[t] || 0) + (Number(r.jumlah) || 0);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  return (
    <div className="space-y-4">
      <Card className="border-0 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">SPMB Lintas Tahun Ajaran</CardTitle>
          <p className="text-xs text-slate-500">
            Tahun kas mencatat kapan uang diterima; TA tujuan mencatat penerimaan siswa yang dibiayai. Tahun ajaran aktif: {tahunAjaranAktif || '-'}.
          </p>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-3 mb-4">
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Tahun Kas</p>
              <Select value={kas} onValueChange={setKas}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__semua__">Semua tahun kas</SelectItem>
                  {opsiKas.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">TA Tujuan SPMB</p>
              <Select value={tujuan} onValueChange={setTujuan}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__semua__">Semua TA tujuan</SelectItem>
                  {opsiTujuan.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1"><Wallet className="w-3 h-3" /> Total Kas</p>
              <p className="text-lg font-bold text-slate-800">{fmt(total)}</p>
              <p className="text-[11px] text-slate-400">{filtered.length} transaksi</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1"><CalendarClock className="w-3 h-3" /> Per TA Tujuan</p>
              <div className="mt-1 space-y-0.5">
                {perTujuan.length === 0 && <p className="text-xs text-slate-400">Belum ada data.</p>}
                {perTujuan.slice(0, 3).map(([t, n]) => (
                  <p key={t} className="text-xs text-slate-600 flex justify-between gap-2">
                    <span className="truncate">{t}</span><span className="font-semibold">{fmt(n)}</span>
                  </p>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1"><Link2Off className="w-3 h-3" /> Belum Tertaut</p>
              <p className="text-lg font-bold text-amber-600">{belumTaut}</p>
              <p className="text-[11px] text-slate-400">transaksi tanpa siswa</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] text-slate-500 uppercase tracking-wider bg-slate-50 border-b border-slate-200">
                  <th className="px-3 py-2.5 font-semibold">Tanggal</th>
                  <th className="px-3 py-2.5 font-semibold">No. Pendaftaran</th>
                  <th className="px-3 py-2.5 font-semibold">Nama</th>
                  <th className="px-3 py-2.5 font-semibold">Tahun Kas</th>
                  <th className="px-3 py-2.5 font-semibold">TA Tujuan</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Nominal</th>
                  <th className="px-3 py-2.5 font-semibold">Tautan</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} className="px-3 py-8 text-center text-xs text-slate-400">Belum ada transaksi SPMB pada filter ini.</td></tr>
                ) : (
                  filtered.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-3 py-2 text-slate-600">{r.tanggal}</td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-600">{r.spmb_reg_number || '-'}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">{r.nama_siswa || '-'}</td>
                      <td className="px-3 py-2 text-slate-600">{r.tahun_ajaran || '-'}</td>
                      <td className="px-3 py-2 text-slate-600">{r.spmb_tahun_ajaran || '-'}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-800">{fmt(r.jumlah)}</td>
                      <td className="px-3 py-2">
                        {r.siswa_id
                          ? <span className="text-[11px] font-semibold text-emerald-600">Siswa tertaut</span>
                          : <span className="text-[11px] text-amber-600">Belum tertaut</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}