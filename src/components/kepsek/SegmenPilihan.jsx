import React from 'react';

// Pilihan bertingkat (pill) kecil — dipakai untuk Mode Real/Simulasi & cakupan siswa.
export default function SegmenPilihan({ options = [], value, onChange, isDark, className = '' }) {
  return (
    <div className={`inline-flex rounded-lg p-0.5 gap-0.5 ${isDark ? 'bg-slate-700/50' : 'bg-slate-100'}`}>
      {options.map((opt) => {
        const aktif = opt.value === value;
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
              aktif
                ? opt.aktifClass || 'bg-indigo-500 text-white shadow-sm'
                : isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-700'
            } ${className}`}
          >
            {Icon && <Icon className="w-3 h-3" />}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}