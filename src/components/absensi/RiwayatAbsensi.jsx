import React, { useState, useMemo, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Users, BarChart2, Lock, CalendarDays, ChevronRight } from "lucide-react";
import RiwayatSiswaDialog from "@/components/absensi/RiwayatSiswaDialog";

const LABEL_CLS = 'text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1 block';

export default function RiwayatAbsensi() {
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedKelas, setSelectedKelas] = useState('');
  const [bulanFilter, setBulanFilter] = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [tahunFilter, setTahunFilter] = useState(String(new Date().getFullYear()));
  const [detailSiswa, setDetailSiswa] = useState(null); // { siswa, nomor }

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(console.error);
  }, []);

  const userRole = currentUser?.role || 'guru';
  const isGuru = userRole === 'guru';

  const { data: kelasList = [] } = useQuery({
    queryKey: ['kelas'], queryFn: () => base44.entities.Kelas.list('nama_kelas'),
  });

  const { data: siswaList = [] } = useQuery({
    queryKey: ['siswa-all'], queryFn: () => base44.entities.Siswa.filter({ status: 'Aktif' }),
  });

  const { data: guruList = [] } = useQuery({
    queryKey: ['guru'], queryFn: () => base44.entities.Guru.list('nama'),
    enabled: isGuru,
  });

  const guruData = guruList.find(g => g.email === currentUser?.email);

  // For guru: find their wali kelas
  const waliKelas = useMemo(() => {
    if (!isGuru || !guruData) return null;
    return kelasList.find(k => k.wali_kelas === guruData.nama);
  }, [kelasList, guruData, isGuru]);

  // Auto-set selectedKelas for guru
  useEffect(() => {
    if (waliKelas) setSelectedKelas(waliKelas.id);
  }, [waliKelas]);

  const { data: absensiAll = [], isLoading } = useQuery({
    queryKey: ['absensi-riwayat', bulanFilter, tahunFilter],
    queryFn: async () => {
      const all = await base44.entities.Absensi.list('-tanggal');
      return all.filter(a => {
        const d = a.tanggal?.slice(0, 7);
        return d === `${tahunFilter}-${bulanFilter}`;
      });
    },
  });

  const tahunOptions = useMemo(() => {
    const now = new Date().getFullYear();
    return [now - 1, now, now + 1].map(String);
  }, []);

  const bulanOptions = [
    { val: '01', label: 'Januari' }, { val: '02', label: 'Februari' },
    { val: '03', label: 'Maret' },   { val: '04', label: 'April' },
    { val: '05', label: 'Mei' },     { val: '06', label: 'Juni' },
    { val: '07', label: 'Juli' },    { val: '08', label: 'Agustus' },
    { val: '09', label: 'September' },{ val: '10', label: 'Oktober' },
    { val: '11', label: 'November' },{ val: '12', label: 'Desember' },
  ];

  const absensiKelas = useMemo(() => {
    if (!selectedKelas) return [];
    return absensiAll.filter(a => a.kelas_id === selectedKelas);
  }, [absensiAll, selectedKelas]);

  const siswaKelasRekap = useMemo(() => {
    const siswaInKelas = siswaList.filter(s => s.kelas_id === selectedKelas)
      .sort((a, b) => a.nama.localeCompare(b.nama));
    return siswaInKelas.map(siswa => {
      const records = absensiKelas.filter(a => a.siswa_id === siswa.id);
      return {
        ...siswa,
        hadir: records.filter(r => r.status === 'Hadir').length,
        sakit: records.filter(r => r.status === 'Sakit').length,
        izin: records.filter(r => r.status === 'Izin').length,
        alfa: records.filter(r => r.status === 'Alfa').length,
        terlambat: records.filter(r => r.status === 'Terlambat').length,
        total: records.length,
      };
    });
  }, [absensiKelas, siswaList, selectedKelas]);

  const kelasStats = useMemo(() => ({
    hadir: absensiKelas.filter(a => a.status === 'Hadir').length,
    sakit: absensiKelas.filter(a => a.status === 'Sakit').length,
    izin: absensiKelas.filter(a => a.status === 'Izin').length,
    alfa: absensiKelas.filter(a => a.status === 'Alfa').length,
    terlambat: absensiKelas.filter(a => a.status === 'Terlambat').length,
    total: absensiKelas.length,
  }), [absensiKelas]);

  const StatCards = ({ stats }) => (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
      {[
        { label: 'Hadir', val: stats.hadir, color: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
        { label: 'Sakit', val: stats.sakit, color: 'bg-amber-50 border-amber-200 text-amber-700' },
        { label: 'Izin', val: stats.izin, color: 'bg-blue-50 border-blue-200 text-blue-700' },
        { label: 'Alfa', val: stats.alfa, color: 'bg-red-50 border-red-200 text-red-700' },
        { label: 'Terlambat', val: stats.terlambat, color: 'bg-orange-50 border-orange-200 text-orange-700' },
        { label: 'Total', val: stats.total, color: 'bg-slate-50 border-slate-200 text-slate-700' },
      ].map(s => (
        <div key={s.label} className={`rounded-xl border p-3 text-center ${s.color}`}>
          <p className="text-xl font-bold">{s.val}</p>
          <p className="text-[11px] font-medium mt-0.5">{s.label}</p>
        </div>
      ))}
    </div>
  );

  const pctHadir = (s) => (s.total > 0 ? Math.round((s.hadir / s.total) * 100) : 0);
  const pctColor = (pct) => pct >= 90 ? 'text-emerald-600' : pct >= 75 ? 'text-amber-600' : 'text-red-600';

  const chip = (label, val, cls) => (
    <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium ${cls}`}>
      {label} <b className="font-bold">{val}</b>
    </span>
  );

  const kelasLabel = kelasList.find(k => k.id === selectedKelas)?.nama_kelas || '';

  return (
    <div className="space-y-4">
      {/* Panel Filter */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-center gap-2.5 pb-3 mb-3 border-b border-slate-100 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-800 leading-tight">Riwayat Absensi</p>
              <p className="text-[11px] text-slate-400 truncate">Pilih periode & kelas untuk melihat rekap kehadiran</p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-2">
              <span className={LABEL_CLS}>Bulan</span>
              <Select value={bulanFilter} onValueChange={setBulanFilter}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{bulanOptions.map(b => <SelectItem key={b.val} value={b.val}>{b.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="lg:col-span-2">
              <span className={LABEL_CLS}>Tahun</span>
              <Select value={tahunFilter} onValueChange={setTahunFilter}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{tahunOptions.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div className="col-span-2 lg:col-span-8">
              <span className={LABEL_CLS}>Kelas</span>
              {isGuru ? (
                waliKelas ? (
                  <div className="flex items-center gap-2 h-9 px-3 bg-slate-50 rounded-lg border border-slate-200">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-sm font-medium text-slate-700">{waliKelas.nama_kelas}</span>
                    <Badge className="ml-auto bg-blue-50 text-blue-600 text-xs">Wali Kelas</Badge>
                  </div>
                ) : (
                  <div className="h-9 flex items-center px-3 text-xs text-slate-400 italic">Anda tidak terdaftar sebagai wali kelas</div>
                )
              ) : (
                <Select value={selectedKelas} onValueChange={setSelectedKelas}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Pilih Kelas..." /></SelectTrigger>
                  <SelectContent>{kelasList.map(k => <SelectItem key={k.id} value={k.id}>{k.nama_kelas}</SelectItem>)}</SelectContent>
                </Select>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ---- KELAS VIEW ---- */}
      {selectedKelas && (
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-semibold text-slate-700 flex flex-wrap items-center gap-2">
              <BarChart2 className="w-4 h-4 text-emerald-500" />
              Rekap Kelas — {kelasLabel} &nbsp;·&nbsp;
              {bulanOptions.find(b => b.val === bulanFilter)?.label} {tahunFilter}
              <span className="ml-auto text-[11px] font-normal text-slate-400 inline-flex items-center gap-1">
                Klik nama siswa untuk detail &amp; cetak <ChevronRight className="w-3 h-3" />
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <StatCards stats={kelasStats} />

            {isLoading ? (
              <div className="text-center py-10 text-slate-400 text-sm">Memuat data...</div>
            ) : siswaKelasRekap.length === 0 ? (
              <div className="text-center py-10 text-slate-400 text-sm">Tidak ada data absensi di bulan ini</div>
            ) : (
              <>
                {/* Desktop: semua kolom dalam satu tampilan, tanpa geser */}
                <div className="hidden md:block rounded-xl border border-slate-100 overflow-hidden">
                  <table className="w-full table-fixed text-sm">
                    <thead className="bg-slate-50">
                      <tr className="text-[11px] uppercase tracking-wide text-slate-500">
                        <th className="text-left font-semibold px-3 py-2">Siswa</th>
                        <th className="font-semibold px-1 py-2 w-12 text-emerald-600">H</th>
                        <th className="font-semibold px-1 py-2 w-12 text-amber-600">S</th>
                        <th className="font-semibold px-1 py-2 w-12 text-blue-600">I</th>
                        <th className="font-semibold px-1 py-2 w-12 text-red-600">A</th>
                        <th className="font-semibold px-1 py-2 w-12 text-orange-600">T</th>
                        <th className="font-semibold px-3 py-2 w-36 text-left">% Hadir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {siswaKelasRekap.map((s, idx) => {
                        const pct = pctHadir(s);
                        return (
                          <tr
                            key={s.id}
                            onClick={() => setDetailSiswa({ siswa: s, nomor: idx + 1 })}
                            className="hover:bg-emerald-50/50 transition-colors cursor-pointer"
                          >
                            <td className="px-3 py-2 min-w-0">
                              <p className="font-medium text-slate-800 truncate">{s.nama}</p>
                              <p className="text-[10px] text-slate-400 font-mono">{s.nis}</p>
                            </td>
                            <td className="text-center font-semibold text-emerald-600">{s.hadir}</td>
                            <td className="text-center font-semibold text-amber-600">{s.sakit}</td>
                            <td className="text-center font-semibold text-blue-600">{s.izin}</td>
                            <td className="text-center font-semibold text-red-600">{s.alfa}</td>
                            <td className="text-center font-semibold text-orange-600">{s.terlambat}</td>
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-slate-100 rounded-full h-1.5">
                                  <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                                </div>
                                <span className={`text-xs font-semibold tabular-nums ${pctColor(pct)}`}>{pct}%</span>
                                <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile: kartu ringkas, semua data terlihat tanpa geser */}
                <div className="md:hidden space-y-2">
                  {siswaKelasRekap.map((s, idx) => {
                    const pct = pctHadir(s);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setDetailSiswa({ siswa: s, nomor: idx + 1 })}
                        className="w-full text-left rounded-xl border border-slate-100 p-3 active:bg-slate-50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-sm text-slate-800 truncate">{s.nama}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{s.nis}</p>
                          </div>
                          <span className={`text-sm font-bold tabular-nums shrink-0 ${pctColor(pct)}`}>{pct}%</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {chip('H', s.hadir, 'bg-emerald-50 border-emerald-200 text-emerald-700')}
                          {chip('S', s.sakit, 'bg-amber-50 border-amber-200 text-amber-700')}
                          {chip('I', s.izin, 'bg-blue-50 border-blue-200 text-blue-700')}
                          {chip('A', s.alfa, 'bg-red-50 border-red-200 text-red-700')}
                          {chip('T', s.terlambat, 'bg-orange-50 border-orange-200 text-orange-700')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedKelas && !isGuru && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-14 text-center text-slate-400">
            <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Pilih kelas untuk melihat riwayat absensi</p>
          </CardContent>
        </Card>
      )}

      {isGuru && !waliKelas && (
        <Card className="border-0 shadow-sm">
          <CardContent className="p-14 text-center text-slate-400">
            <Lock className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">Anda tidak terdaftar sebagai wali kelas.</p>
            <p className="text-xs mt-1">Riwayat absensi per kelas hanya tersedia untuk wali kelas.</p>
          </CardContent>
        </Card>
      )}

      <RiwayatSiswaDialog
        open={!!detailSiswa}
        onOpenChange={(v) => !v && setDetailSiswa(null)}
        siswa={detailSiswa?.siswa}
        nomor={detailSiswa?.nomor}
        kelasLabel={kelasLabel}
        bulanFilter={bulanFilter}
        tahunFilter={tahunFilter}
      />
    </div>
  );
}