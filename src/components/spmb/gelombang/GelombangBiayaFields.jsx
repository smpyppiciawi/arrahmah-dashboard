import React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import RupiahInput from '@/components/ui/RupiahInput';
import { Plus, Trash2, Check, Info } from 'lucide-react';
import { fmtRp } from '@/lib/spmbUtils';
import { totalRincian } from '@/lib/biayaSpmb';

// Pengaturan rincian item biaya + biaya khusus Yatim / Yatim Piatu
// pada satu gelombang SPMB.
export default function GelombangBiayaFields({ form, set, biaya }) {
  const rincian = Array.isArray(form.rincian_biaya) ? form.rincian_biaya : [];
  const total = totalRincian(rincian);
  const cocok = rincian.length === 0 || total === Number(biaya || 0);

  const ubahItem = (i, k, v) => {
    const next = rincian.map((it, idx) => (idx === i ? { ...it, [k]: v } : it));
    set('rincian_biaya', next);
  };
  const tambahItem = () => {
    set('rincian_biaya', [
      ...rincian,
      { id: `item-${Date.now()}-${rincian.length + 1}`, nama: '', nominal: '' },
    ]);
  };
  const hapusItem = (i) => set('rincian_biaya', rincian.filter((_, idx) => idx !== i));

  const toggleKhusus = () => set('biaya_khusus_aktif', !form.biaya_khusus_aktif);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-800">Rincian Biaya</p>
          <p className="text-[11px] text-slate-500">Item biaya yang bisa dibebaskan lewat beasiswa.</p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={tambahItem} className="h-8 gap-1.5 bg-white">
          <Plus className="w-3.5 h-3.5" /> Item
        </Button>
      </div>

      {rincian.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-[11px] text-slate-500">
          Belum ada rincian. Biaya gelombang akan tampil sebagai satu item "Biaya Pendaftaran".
        </p>
      ) : (
        <div className="space-y-2">
          {rincian.map((it, i) => (
            <div key={it.id || i} className="flex items-center gap-2">
              <Input
                value={it.nama || ''}
                onChange={(e) => ubahItem(i, 'nama', e.target.value)}
                placeholder="Nama item (Seragam, Buku, ...)"
                className="h-9 flex-1 bg-white"
              />
              <div className="w-32">
                <RupiahInput value={it.nominal ?? ''} onChange={(v) => ubahItem(i, 'nominal', v)} />
              </div>
              <button
                type="button"
                onClick={() => hapusItem(i)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                title="Hapus item"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          <div className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold ${cocok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
            <span className="inline-flex items-center gap-1.5">
              {cocok ? <Check className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />}
              Total rincian
            </span>
            <span>{fmtRp(total)} {cocok ? '' : `· harus ${fmtRp(Number(biaya) || 0)}`}</span>
          </div>
        </div>
      )}

      <div className="border-t border-slate-200 pt-3">
        <button
          type="button"
          onClick={toggleKhusus}
          className="flex w-full items-center gap-2.5 text-left"
        >
          <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${form.biaya_khusus_aktif ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 bg-white'}`}>
            {form.biaya_khusus_aktif && <Check className="w-3 h-3 text-white" />}
          </span>
          <span className="text-sm font-medium text-slate-800">Biaya khusus Yatim / Yatim Piatu</span>
        </button>
        {form.biaya_khusus_aktif && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Yatim</Label>
              <RupiahInput value={form.biaya_yatim ?? ''} onChange={(v) => set('biaya_yatim', v)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Yatim Piatu</Label>
              <RupiahInput value={form.biaya_yatim_piatu ?? ''} onChange={(v) => set('biaya_yatim_piatu', v)} />
            </div>
            <p className="col-span-2 text-[11px] text-slate-500">
              Nominal ini menjadi total kewajiban pengganti tarif dasar bagi pendaftar yang kategorinya terverifikasi. Isi 0 bila tidak dipakai.
            </p>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500">
        Perubahan biaya hanya berlaku untuk pendaftar baru. Pendaftar yang sudah ada tetap memakai snapshot biayanya.
      </p>
    </div>
  );
}