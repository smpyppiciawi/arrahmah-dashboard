import React from 'react';

const fmt2 = (v) => (typeof v === 'number' && !Number.isNaN(v) ? v.toFixed(2) : '–');

/**
 * Rerata kelas pada Mode Lihat Nilai: Rerata Nilai Harian & Rerata Nilai Ujian.
 * Nilai yang dirata-ratakan mengikuti keaktifan konversi (konversi bila sudah dikonversi).
 */
export default function RerataLihatNilai({ rerataHarian, rerataUjian, konversiHarian = false, konversiUjian = false }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex min-w-[168px] items-center justify-between gap-4 rounded-[9px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800">
        <span className="font-semibold">Rerata Nilai Harian <span className="font-normal text-emerald-600">({konversiHarian ? 'nilai konversi' : 'nilai asli'})</span></span>
        <strong className="text-[15px] font-bold tabular-nums">{fmt2(rerataHarian)}</strong>
      </div>
      <div className="flex min-w-[168px] items-center justify-between gap-4 rounded-[9px] border border-indigo-200 bg-indigo-50 px-3 py-2 text-[11px] text-indigo-800">
        <span className="font-semibold">Rerata Nilai Ujian <span className="font-normal text-indigo-600">({konversiUjian ? 'nilai konversi' : 'nilai asli'})</span></span>
        <strong className="text-[15px] font-bold tabular-nums">{fmt2(rerataUjian)}</strong>
      </div>
    </div>
  );
}