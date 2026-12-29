import React from 'react';
import { Check } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/**
 * Tombol pilih kelas cepat (pelengkap dropdown Kelas).
 * selesaiMap[ kelasId ] === true → seluruh siswa aktif kelas itu sudah punya record absensi
 * pada tanggal terpilih, tombol berubah hijau.
 */
export default function KelasQuickPicker({ kelasList = [], value, onChange, selesaiMap = {} }) {
  if (kelasList.length === 0) return null;
  const selesaiCount = kelasList.filter((k) => selesaiMap[k.id]).length;

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs text-slate-500 font-medium">Pilih Cepat Kelas</Label>
        <span className="text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> sudah lengkap
          </span>
          <span className="mx-1.5">·</span>
          {selesaiCount}/{kelasList.length} kelas
        </span>
      </div>
      <div className="grid gap-1.5 grid-cols-[repeat(auto-fill,minmax(58px,1fr))]">
        {kelasList.map((k) => {
          const aktif = value === k.id;
          const lengkap = !!selesaiMap[k.id];
          return (
            <button
              key={k.id}
              type="button"
              onClick={() => onChange(k.id)}
              title={
                lengkap
                  ? `Absensi ${k.nama_kelas} sudah lengkap tersimpan`
                  : `Absensi ${k.nama_kelas} belum lengkap`
              }
              className={cn(
                'inline-flex h-9 items-center justify-center gap-1 rounded-lg border px-1 text-xs font-semibold transition-all truncate',
                lengkap
                  ? 'bg-emerald-500 border-emerald-500 text-white hover:bg-emerald-600'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300',
                aktif && 'ring-2 ring-emerald-700 ring-offset-1'
              )}
            >
              {lengkap && <Check className="w-3 h-3 shrink-0" />}
              <span className="truncate">{k.nama_kelas}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}