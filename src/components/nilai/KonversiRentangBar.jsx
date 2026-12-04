import React from 'react';
import { validasiKonversi } from '@/lib/nilaiKonversi';

const FIELD = [
  { key: 'asliMin', label: 'Nilai Asli Terendah', ph: '10' },
  { key: 'asliMax', label: 'Nilai Asli Tertinggi', ph: '88' },
  { key: 'targetMin', label: 'Nilai Tujuan Terendah', ph: '75' },
  { key: 'targetMax', label: 'Nilai Tujuan Tertinggi', ph: '88' },
];

/**
 * Kontrol rentang konversi nilai — sebaris dengan judul Daftar Siswa.
 * Hanya batas rentang & sakelar aktif; pratinjau ada di kolom tabel dan rerata di bawah daftar.
 */
export default function KonversiRentangBar({ konversi, onChange }) {
  const set = (patch) => onChange({ ...konversi, ...patch });
  const pesan = validasiKonversi(konversi);

  return (
    <div className="flex flex-wrap items-end gap-2">
      {FIELD.map((f) => (
        <label key={f.key} className="flex flex-col gap-1">
          <span className="text-[9px] font-semibold text-slate-500">{f.label}</span>
          <input
            type="number"
            inputMode="decimal"
            placeholder={f.ph}
            value={konversi[f.key]}
            onChange={(e) => set({ [f.key]: e.target.value })}
            className={`h-8 w-[92px] rounded-[7px] border bg-white px-2 text-right text-xs font-semibold tabular-nums text-slate-700 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/35 lg:w-[118px] xl:w-[132px] ${
              pesan ? 'border-red-300' : 'border-slate-300'
            }`}
          />
        </label>
      ))}
      <button
        type="button"
        onClick={() => set({ aktif: !konversi.aktif })}
        className={`h-8 flex-none rounded-[7px] border px-3 text-[11px] font-bold transition-all duration-200 active:translate-y-px ${
          konversi.aktif
            ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
            : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:shadow-sm'
        }`}
      >
        {konversi.aktif ? 'Aktif' : 'Nonaktif'}
      </button>
    </div>
  );
}