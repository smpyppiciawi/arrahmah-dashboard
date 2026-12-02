import React from 'react';
import { Target, Pencil } from 'lucide-react';

export default function KuotaCard({ kuota, terpakai, tahunAjaran, canManage, onAtur }) {
  const total = Number(kuota) || 0;
  const sisa = Math.max(total - terpakai, 0);
  const persen = total > 0 ? Math.min((terpakai / total) * 100, 100) : 0;
  const penuh = total > 0 && sisa === 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#c4a339]">
            <Target className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Kuota Pendaftar</p>
            <p className="text-[11px] text-slate-500">
              {total > 0 ? `Tahun ajaran ${tahunAjaran || '-'}` : 'Kuota belum diatur'}
            </p>
          </div>
        </div>
        {canManage && (
          <button
            onClick={onAtur}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" /> Atur Kuota
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Kuota</p>
          <p className="text-xl font-bold leading-tight text-slate-900">{total}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Terpakai</p>
          <p className="text-xl font-bold leading-tight text-[#1e3a5f]">{terpakai}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Sisa</p>
          <p className={`text-xl font-bold leading-tight ${penuh ? 'text-rose-600' : 'text-emerald-600'}`}>{sisa}</p>
        </div>
      </div>

      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all ${penuh ? 'bg-rose-500' : 'bg-[#1e3a5f]'}`}
          style={{ width: `${persen}%` }}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-slate-500">
        {total === 0
          ? 'Atur kuota untuk memantau ketersediaan kursi.'
          : penuh
            ? 'Kuota sudah terpenuhi.'
            : `${sisa} kursi masih tersedia dari ${total} kuota.`}
      </p>
    </div>
  );
}