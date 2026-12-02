import React from 'react';
import { ClipboardList, Users, Smartphone, HeartHandshake } from 'lucide-react';
import { WAWANCARA_SECTIONS } from '@/lib/spmbWawancara';

const ICONS = {
  clipboard: ClipboardList,
  users: Users,
  smartphone: Smartphone,
  heart: HeartHandshake,
};

export default function WawancaraProgress({ step, onStep, kelengkapan }) {
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <p className="text-sm font-semibold text-slate-700">Kelengkapan Pertanyaan</p>
        <p className="text-xs font-medium text-slate-500">
          {kelengkapan.isi} / {kelengkapan.total} ({kelengkapan.persen}%)
        </p>
      </div>
      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
        <div
          className="h-full bg-slate-800 transition-all duration-300"
          style={{ width: `${kelengkapan.persen}%` }}
        />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {WAWANCARA_SECTIONS.map((s, i) => {
          const Icon = ICONS[s.icon] || ClipboardList;
          const aktif = i === step;
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => onStep(i)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition-colors ${
                aktif
                  ? 'bg-slate-800 border-slate-800 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-center leading-tight">{s.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}