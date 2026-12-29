import React, { useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Printer, Loader2, UserCheck } from "lucide-react";
import { printRekapAbsensiSiswa } from '@/lib/rekapAbsensiPrint';

const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// Jumlah hari efektif sekolah (Senin–Jumat) dalam satu bulan
function hitungHariEfektif(year, month) {
  let n = 0;
  const d = new Date(year, month - 1, 1);
  while (d.getMonth() === month - 1) {
    const dow = d.getDay();
    if (dow !== 0 && dow !== 6) n++;
    d.setDate(d.getDate() + 1);
  }
  return n;
}

export default function RiwayatSiswaDialog({ open, onOpenChange, siswa, nomor, kelasLabel, bulanFilter, tahunFilter }) {
  const { data: absensi = [], isLoading } = useQuery({
    queryKey: ['absensi-siswa-detail', siswa?.id],
    queryFn: () => base44.entities.Absensi.filter({ siswa_id: siswa.id }),
    enabled: open && !!siswa?.id,
  });

  const { rows, total, periodeLabel } = useMemo(() => {
    const bulanAngka = Number(bulanFilter);
    const tahunAngka = Number(tahunFilter);
    const mulaiTahun = bulanAngka >= 7 ? tahunAngka : tahunAngka - 1;

    const records = absensi.filter(a => a.jenis_absensi !== 'Jumat');
    const perBulan = {};
    records.forEach(a => {
      const key = a.tanggal?.slice(0, 7);
      if (!key) return;
      if (!perBulan[key]) perBulan[key] = { hadir: 0, izin: 0, sakit: 0, alfa: 0 };
      const b = perBulan[key];
      if (a.status === 'Hadir' || a.status === 'Libur' || a.status === 'Terlambat') b.hadir++;
      else if (a.status === 'Izin') b.izin++;
      else if (a.status === 'Sakit') b.sakit++;
      else if (a.status === 'Alfa') b.alfa++;
    });

    const daftar = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6].map(m => ({
      month: m,
      year: m >= 7 ? mulaiTahun : mulaiTahun + 1,
    }));

    const rowsArr = daftar.map(({ month, year }) => {
      const key = `${year}-${String(month).padStart(2, '0')}`;
      const b = perBulan[key] || { hadir: 0, izin: 0, sakit: 0, alfa: 0 };
      const hariEfektif = hitungHariEfektif(year, month);
      return {
        key,
        label: `${NAMA_BULAN[month - 1]} ${year}`,
        hariEfektif,
        ...b,
        persen: hariEfektif > 0 ? Math.min(100, Math.round((b.hadir / hariEfektif) * 100)) : 0,
      };
    });

    const tot = rowsArr.reduce((acc, r) => ({
      hariEfektif: acc.hariEfektif + r.hariEfektif,
      hadir: acc.hadir + r.hadir,
      izin: acc.izin + r.izin,
      sakit: acc.sakit + r.sakit,
      alfa: acc.alfa + r.alfa,
    }), { hariEfektif: 0, hadir: 0, izin: 0, sakit: 0, alfa: 0 });
    tot.persen = tot.hariEfektif > 0 ? Math.min(100, Math.round((tot.hadir / tot.hariEfektif) * 100)) : 0;

    return {
      rows: rowsArr,
      total: tot,
      periodeLabel: `Tahun Ajaran ${mulaiTahun}/${mulaiTahun + 1}`,
    };
  }, [absensi, bulanFilter, tahunFilter]);

  const pctColor = (pct) => pct >= 90 ? 'text-emerald-600' : pct >= 75 ? 'text-amber-600' : 'text-red-600';

  const handlePrint = () => {
    printRekapAbsensiSiswa({ siswa, nomor, kelasLabel, periodeLabel, rows, total });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <UserCheck className="w-4 h-4 text-emerald-500" /> Detail Kehadiran Siswa
          </DialogTitle>
          <DialogDescription>{periodeLabel} · hanya hari efektif Senin–Jumat</DialogDescription>
        </DialogHeader>

        {siswa && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">No</p>
              <p className="font-semibold text-slate-800">{nomor}</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Nama</p>
              <p className="font-semibold text-slate-800 truncate">{siswa.nama}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">JK</p>
              <p className="font-semibold text-slate-800">{siswa.jenis_kelamin || '-'}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Kelas</p>
              <p className="font-semibold text-slate-800">{kelasLabel || siswa.nama_kelas || '-'}</p>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin" /> Memuat data kehadiran...
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead className="text-xs">Bulan</TableHead>
                    <TableHead className="text-xs text-center">Tanggal Efektif</TableHead>
                    <TableHead className="text-xs text-center text-emerald-600">Hadir</TableHead>
                    <TableHead className="text-xs text-center text-blue-600">Izin</TableHead>
                    <TableHead className="text-xs text-center text-amber-600">Sakit</TableHead>
                    <TableHead className="text-xs text-center text-red-600">Alfa</TableHead>
                    <TableHead className="text-xs text-center">% Hadir</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.key} className="hover:bg-slate-50/60">
                      <TableCell className="text-xs font-medium text-slate-700 whitespace-nowrap">{r.label}</TableCell>
                      <TableCell className="text-xs text-center text-slate-500 tabular-nums">{r.hariEfektif}</TableCell>
                      <TableCell className="text-xs text-center font-semibold text-emerald-600 tabular-nums">{r.hadir}</TableCell>
                      <TableCell className="text-xs text-center font-semibold text-blue-600 tabular-nums">{r.izin}</TableCell>
                      <TableCell className="text-xs text-center font-semibold text-amber-600 tabular-nums">{r.sakit}</TableCell>
                      <TableCell className="text-xs text-center font-semibold text-red-600 tabular-nums">{r.alfa}</TableCell>
                      <TableCell className={`text-xs text-center font-semibold tabular-nums ${pctColor(r.persen)}`}>{r.persen}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 border-t border-slate-200 px-3 py-2 text-xs">
              <Badge className="bg-slate-200 text-slate-700 border-0">TOTAL</Badge>
              <span className="text-slate-500">Efektif <b className="text-slate-700">{total.hariEfektif}</b></span>
              <span className="text-emerald-600">Hadir <b>{total.hadir}</b></span>
              <span className="text-blue-600">Izin <b>{total.izin}</b></span>
              <span className="text-amber-600">Sakit <b>{total.sakit}</b></span>
              <span className="text-red-600">Alfa <b>{total.alfa}</b></span>
              <span className={`ml-auto font-semibold ${pctColor(total.persen)}`}>{total.persen}% Hadir</span>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="h-9">Tutup</Button>
          <Button onClick={handlePrint} disabled={isLoading || !siswa} className="h-9 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
            <Printer className="w-4 h-4" /> Cetak
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}