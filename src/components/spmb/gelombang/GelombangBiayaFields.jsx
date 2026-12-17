import React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import RupiahInput from '@/components/ui/RupiahInput';
import { Plus, Trash2, Check, Info } from 'lucide-react';
import { fmtRp } from '@/lib/spmbUtils';
import { totalRincian } from '@/lib/biayaSpmb';

// Dua bagian terpisah: tabel Rincian Biaya dan pengaturan Biaya Khusus
// Yatim / Yatim Piatu pada satu gelombang SPMB.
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

  return (
    <div className="space-y-3">
      {/* Bagian 1 — Rincian Biaya */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
          <div>
            <p className="text-sm font-semibold text-slate-800">Rincian Biaya</p>
            <p className="text-[11px] text-slate-500">Item biaya yang bisa dibebaskan lewat beasiswa.</p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={tambahItem} className="h-8 gap-1.5 bg-white">
            <Plus className="w-3.5 h-3.5" /> Item
          </Button>
        </div>

        {rincian.length === 0 ? (
          <p className="px-3 py-3 text-[11px] text-slate-500">
            Belum ada rincian. Biaya gelombang akan tampil sebagai satu item "Biaya Pendaftaran".
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-3 py-1.5 text-left font-semibold">Item Biaya</th>
                <th className="w-32 px-3 py-1.5 text-right font-semibold">Nominal</th>
                <th className="w-9 px-2 py-1.5" />
              </tr>
            </thead>
            <tbody>
              {rincian.map((it, i) => (
                <tr key={it.id || i} className="border-b border-slate-100 last:border-0">
                  <td className="px-3 py-1.5">
                    <Input
                      value={it.nama || ''}
                      onChange={(e) => ubahItem(i, 'nama', e.target.value)}
                      placeholder="Seragam, Buku, Kegiatan..."
                      className="h-8 bg-white text-xs"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <RupiahInput
                      value={it.nominal ?? ''}
                      onChange={(v) => ubahItem(i, 'nominal', v)}
                      className="h-8 bg-white text-right text-xs"
                    />
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    <button
                      type="button"
                      onClick={() => hapusItem(i)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Hapus item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={cocok ? 'bg-emerald-50' : 'bg-rose-50'}>
                <td className={`px-3 py-2 text-xs font-semibold ${cocok ? 'text-emerald-700' : 'text-rose-700'}`}>
                  <span className="inline-flex items-center gap-1.5">
                    {cocok ? <Check className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />} Total rincian
                  </span>
                </td>
                <td className={`px-3 py-2 text-right text-xs font-bold ${cocok ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {fmtRp(total)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}

        {!cocok && (
          <p className="border-t border-rose-100 bg-rose-50 px-3 py-1.5 text-[11px] text-rose-700">
            Total rincian harus sama dengan biaya gelombang {fmtRp(Number(biaya) || 0)}.
          </p>
        )}
      </div>

      {/* Bagian 2 — Biaya Khusus */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <button type="button" onClick={() => set('biaya_khusus_aktif', !form.biaya_khusus_aktif)} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left">
          <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${form.biaya_khusus_aktif ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300 bg-white'}`}>
            {form.biaya_khusus_aktif && <Check className="w-3 h-3 text-white" />}
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold text-slate-800">Biaya Khusus Yatim / Yatim Piatu</span>
            <span className="block text-[11px] text-slate-500">Nominal pengganti tarif dasar bagi pendaftar terverifikasi.</span>
          </span>
        </button>

        {form.biaya_khusus_aktif && (
          <table className="w-full border-t border-slate-100 text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="px-3 py-1.5 text-left font-semibold">Kategori</th>
                <th className="w-40 px-3 py-1.5 text-right font-semibold">Nominal</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-100">
                <td className="px-3 py-1.5">
                  <Label className="text-xs text-slate-700">Yatim</Label>
                </td>
                <td className="px-3 py-1.5">
                  <RupiahInput
                    value={form.biaya_yatim ?? ''}
                    onChange={(v) => set('biaya_yatim', v)}
                    className="h-8 bg-white text-right text-xs"
                  />
                </td>
              </tr>
              <tr>
                <td className="px-3 py-1.5">
                  <Label className="text-xs text-slate-700">Yatim Piatu</Label>
                </td>
                <td className="px-3 py-1.5">
                  <RupiahInput
                    value={form.biaya_yatim_piatu ?? ''}
                    onChange={(v) => set('biaya_yatim_piatu', v)}
                    className="h-8 bg-white text-right text-xs"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      <p className="text-[11px] text-slate-500">
        Perubahan biaya hanya berlaku untuk pendaftar baru. Pendaftar yang sudah ada tetap memakai snapshot biayanya.
      </p>
    </div>
  );
}