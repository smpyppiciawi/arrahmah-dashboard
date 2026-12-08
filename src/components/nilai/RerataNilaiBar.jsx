import React from 'react';
import { konversiNilai, hitungPQ, validasiKonversi } from '@/lib/nilaiKonversi';

const fmt2 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '–' : Number(v).toFixed(2));

/**
 * Baris rerata kategori di bawah daftar siswa (sebelum tombol aksi).
 * Rerata Real selalu tampil; rerata Konversi hanya saat rentang konversi aktif & valid.
 */
export default function RerataNilaiBar({ rows = [], kolomList = [], konversi, labelKategori = 'Nilai' }) {
  const nilaiKolom = (row, k) => {
    const v = row.values?.[k.id];
    if (v !== '' && v !== null && v !== undefined) return v;
    return row.existing?.[k.exKey ?? k.id]?.nilai ?? '';
  };

  const semuaNilai = [];
  rows.forEach((r) => kolomList.forEach((k) => {
    const v = nilaiKolom(r, k);
    if (v !== '' && v !== null && v !== undefined) semuaNilai.push(Number(v));
  }));

  const rerataReal = semuaNilai.length
    ? semuaNilai.reduce((a, b) => a + b, 0) / semuaNilai.length
    : null;
  const siap = !!konversi?.aktif && !validasiKonversi(konversi) && !!hitungPQ(konversi);
  const rerataKonversi = siap && semuaNilai.length
    ? semuaNilai.reduce((a, v) => a + (konversiNilai(v, konversi)?.bulat ?? v), 0) / semuaNilai.length
    : null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-semibold text-slate-500">Rerata {labelKategori} — Real (asli)</span>
      <div className="flex min-w-[126px] items-center justify-between gap-4 rounded-[9px] border border-slate-300 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
        <span>{siap ? 'sebelum konversi' : 'dipakai'}</span>
        <strong className="text-[15px] font-bold tabular-nums text-slate-700">{fmt2(rerataReal)}</strong>
      </div>
      {siap && (
        <div className="flex min-w-[126px] items-center justify-between gap-4 rounded-[9px] border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] text-slate-600">
          <span className="flex items-center gap-1.5">
            Rerata {labelKategori} — Konversi
            <span className="rounded-full bg-blue-600 px-1.5 py-[1px] text-[9px] font-bold text-white">dipakai</span>
          </span>
          <strong className="text-[15px] font-bold tabular-nums text-blue-700">{fmt2(rerataKonversi)}</strong>
        </div>
      )}
    </div>
  );
}