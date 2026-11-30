import React from 'react';
import StatusBadge from '@/components/spmb/StatusBadge';
import { fmtRp } from '@/lib/spmbUtils';
import { DOC_FIELDS } from '@/lib/spmbDaftar';
import { Printer, Pencil, Trash2, FileText, Receipt, Phone } from 'lucide-react';

function initials(nama) {
  return (nama || '?').split(' ').filter(Boolean).slice(0, 2).map((n) => n[0]).join('').toUpperCase();
}

export default function PendaftarKartu({ d, canManage, canHapus, onOpen, onEdit, onHapus, onCetak }) {
  const berkas = DOC_FIELDS.filter((b) => d[b.key]).length;
  const kontak = d.mother_phone || d.father_phone || d.guardian_phone || '';

  return (
    <div
      onClick={() => onOpen(d)}
      className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-[#1e3a5f]/30 hover:shadow-md"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1e3a5f] text-sm font-bold text-white">
          {initials(d.nama)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{d.nama}</p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500">{d.reg_number}</p>
        </div>
        <StatusBadge status={d.status} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-dashed border-slate-200 pt-3 text-[11px]">
        <div>
          <p className="text-slate-400">Gelombang</p>
          <p className="font-medium text-slate-700">{d.wave || '-'}</p>
        </div>
        <div>
          <p className="text-slate-400">Wawancara</p>
          <p className="font-medium capitalize text-slate-700">{d.interview_status || 'belum'}</p>
        </div>
        <div>
          <p className="text-slate-400">Dibayar</p>
          <p className="font-semibold text-slate-800">{fmtRp(d.total_dibayar)}</p>
        </div>
        <div>
          <p className="text-slate-400">Berkas</p>
          <p className="font-medium text-slate-700">{berkas}/{DOC_FIELDS.length}</p>
        </div>
      </div>

      {kontak && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-500">
          <Phone className="h-3 w-3" /> {kontak}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => onCetak(d, 'formulir')} title="Cetak Formulir" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1e3a5f]">
            <FileText className="h-4 w-4" />
          </button>
          <button onClick={() => onCetak(d, 'bukti')} title="Cetak Bukti & Kwitansi" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-600">
            <Receipt className="h-4 w-4" />
          </button>
          {canManage && (
            <button onClick={() => onEdit(d)} title="Ubah" className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-600">
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {canHapus && (
            <button onClick={() => onHapus(d)} title="Hapus" className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
        <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 group-hover:text-[#1e3a5f]">
          <Printer className="h-3 w-3" /> Detail
        </span>
      </div>
    </div>
  );
}