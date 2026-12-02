import React from 'react';
import { ArrowLeft, UserRound } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function WawancaraHeader({ pendaftar, pewawancara, tanggal, onTanggal, onBack, readOnly }) {
  return (
    <>
      <div className="bg-slate-800 text-white">
        <div className="max-w-4xl mx-auto flex items-center gap-3 px-3 sm:px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            title="Kembali"
            className="p-2 -ml-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0">
            <UserRound className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold truncate uppercase">{pendaftar?.nama || '-'}</p>
            <p className="text-[11px] text-slate-300 truncate">
              {pendaftar?.reg_number || '-'}
              {pendaftar?.previous_school ? ` · ${pendaftar.previous_school}` : ''}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-3 sm:px-4 pt-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
              <UserRound className="w-4 h-4 text-slate-500" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500">Pewawancara</p>
              <p className="text-sm font-semibold text-slate-800 truncate">{pewawancara || '-'}</p>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Tanggal Wawancara</Label>
            <Input
              type="date"
              value={tanggal}
              onChange={(e) => onTanggal(e.target.value)}
              disabled={readOnly}
              className="max-w-[200px]"
            />
          </div>
        </div>
      </div>
    </>
  );
}