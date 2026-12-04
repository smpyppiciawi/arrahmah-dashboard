import React from 'react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calculator, AlertTriangle } from "lucide-react";
import { hitungPQ, konversiNilai, validasiKonversi } from '@/lib/nilaiKonversi';

const fmt2 = (v) => (v === null || v === undefined || v === '' ? '–' : Number(v).toFixed(2));
const rata = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

/**
 * Panel konversi rentang nilai + pratinjau (di dalam form Input Nilai Per Kelas).
 * Menampilkan dua rerata kategori: Real (belum konversi) dan Konversi.
 */
export default function KonversiNilaiPanel({
  konversi, onChange, rows = [], kolomList = [], activeKolomId, labelKategori = 'Nilai',
}) {
  const set = (patch) => onChange({ ...konversi, ...patch });
  const pesan = validasiKonversi(konversi);
  const pq = konversi.aktif ? hitungPQ(konversi) : null;
  const siap = konversi.aktif && !pesan && !!pq;

  const nilaiKolom = (row, kolomId) => {
    if (!kolomId) return '';
    const v = row.values?.[kolomId];
    if (v !== '' && v !== null && v !== undefined) return v;
    return row.existing?.[kolomId]?.nilai ?? '';
  };

  // Rerata seluruh kolom kategori (Harian/Ujian) pada kelas, mapel, semester & TA ini
  const semuaNilai = [];
  rows.forEach((r) => kolomList.forEach((k) => {
    const v = nilaiKolom(r, k.id);
    if (v !== '' && v !== null && v !== undefined) semuaNilai.push(Number(v));
  }));
  const rerataReal = rata(semuaNilai);
  const rerataKonversi = siap
    ? rata(semuaNilai.map((v) => konversiNilai(v, konversi)?.bulat ?? v))
    : null;

  const isiKolom = rows
    .map((r) => ({ nama: r.nama_siswa, nilai: nilaiKolom(r, activeKolomId) }))
    .filter((b) => b.nilai !== '' && b.nilai !== null && b.nilai !== undefined);

  const contohBatas = siap
    ? [
        { nama: `Di bawah rentang (${Number(konversi.asliMin) - 5})`, nilai: Number(konversi.asliMin) - 5 },
        { nama: `Di atas rentang (${Number(konversi.asliMax) + 5})`, nilai: Number(konversi.asliMax) + 5 },
      ]
    : [];
  const daftarPratinjau = [...isiKolom, ...contohBatas];

  const field = (key, label, placeholder) => (
    <div>
      <Label className="text-[11px] text-slate-500">{label}</Label>
      <Input
        type="number"
        inputMode="decimal"
        className="mt-1 h-9 bg-white text-sm"
        value={konversi[key]}
        onChange={(e) => set({ [key]: e.target.value })}
        placeholder={placeholder}
      />
    </div>
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
            <Calculator className="w-4 h-4 text-amber-600" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-800 leading-tight">Konversi Rentang Nilai</p>
            <p className="text-[10px] text-slate-500 leading-tight">
              {labelKategori} · hasil pembulatan dipakai Pengelolaan &amp; Buku Induk
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => set({ aktif: !konversi.aktif })}
          className={`flex-none px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors ${
            konversi.aktif
              ? 'bg-amber-500 border-amber-500 text-white'
              : 'bg-white border-slate-300 text-slate-600 hover:border-amber-300'
          }`}
        >
          {konversi.aktif ? 'Aktif' : 'Nonaktif'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {field('asliMin', 'Nilai Asli Terendah', '10')}
        {field('asliMax', 'Nilai Asli Tertinggi', '88')}
        {field('targetMin', 'Nilai Tujuan Terendah', '75')}
        {field('targetMax', 'Nilai Tujuan Tertinggi', '88')}
      </div>

      {konversi.aktif && (
        <div className="mt-2.5 space-y-2.5">
          {pesan ? (
            <p className="flex items-start gap-1.5 text-[11px] text-red-600 font-medium">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" /> {pesan}
            </p>
          ) : (
            <p className="text-[11px] text-slate-500 font-mono">
              P = {pq.p.toFixed(4)} · Q = {pq.q.toFixed(4)}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
              <p className="text-[10px] font-semibold text-slate-500 leading-tight">Rerata {labelKategori} — Real</p>
              <p className="text-lg font-bold text-slate-700 tabular-nums leading-tight">{fmt2(rerataReal)}</p>
              <p className="text-[9px] text-slate-400 leading-tight">belum dikonversi</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
              <p className="text-[10px] font-semibold text-amber-700 leading-tight">Rerata {labelKategori} — Konversi</p>
              <p className="text-lg font-bold text-amber-700 tabular-nums leading-tight">{fmt2(rerataKonversi)}</p>
              <p className="text-[9px] text-amber-600/80 leading-tight">dipakai nilai akhir</p>
            </div>
          </div>

          {siap && (
            daftarPratinjau.length > 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="max-h-44 overflow-auto">
                  <table className="w-full text-[11px] border-separate border-spacing-0">
                    <thead>
                      <tr>
                        <th className="sticky top-0 z-10 bg-slate-100 px-2 py-1.5 text-left font-bold text-slate-600 border-b border-slate-200">Nama</th>
                        <th className="sticky top-0 z-10 bg-slate-100 px-2 py-1.5 text-center font-bold text-slate-600 border-b border-slate-200 w-16">Asli</th>
                        <th className="sticky top-0 z-10 bg-slate-100 px-2 py-1.5 text-center font-bold text-slate-600 border-b border-slate-200 w-20">Konversi</th>
                        <th className="sticky top-0 z-10 bg-slate-100 px-2 py-1.5 text-center font-bold text-slate-600 border-b border-slate-200 w-16">Bulat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {daftarPratinjau.map((b, i) => {
                        const h = konversiNilai(b.nilai, konversi);
                        return (
                          <tr key={`${b.nama}-${i}`} className={i >= isiKolom.length ? 'bg-slate-50/70' : ''}>
                            <td className="px-2 py-1 text-slate-700 border-b border-slate-100 truncate max-w-[9rem]" title={b.nama}>{b.nama}</td>
                            <td className="px-2 py-1 text-center text-slate-500 tabular-nums border-b border-slate-100">{b.nilai}</td>
                            <td className="px-2 py-1 text-center text-slate-600 tabular-nums border-b border-slate-100">{h ? h.desimal.toFixed(2) : '–'}</td>
                            <td className="px-2 py-1 text-center border-b border-slate-100">
                              <span className={`inline-flex items-center gap-1 font-bold tabular-nums ${h?.diClamp ? 'text-amber-600' : 'text-emerald-600'}`}>
                                {h ? h.bulat : '–'}
                                {h?.diClamp && <span className="text-[9px] font-semibold">batas</span>}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">Isi nilai pada tabel di bawah untuk melihat pratinjau konversi.</p>
            )
          )}
        </div>
      )}

      {!konversi.aktif && (
        <p className="mt-2 text-[11px] text-slate-400">
          Nonaktif: nilai disimpan apa adanya. Rerata Real tetap dihitung dari isian saat ini.
        </p>
      )}
    </div>
  );
}