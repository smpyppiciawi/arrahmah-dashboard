import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import RupiahInput from '@/components/ui/RupiahInput';
import { Loader2, Save, X } from 'lucide-react';
import { fmtRp } from '@/lib/spmbUtils';

export default function FormTambahPembayaran({
  sisa,
  busy,
  butuhGelombang,
  gelombangList,
  gelombangId,
  onGelombang,
  onSimpan,
  onBatal,
}) {
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [nominal, setNominal] = useState(sisa > 0 ? String(sisa) : '');
  const [catatan, setCatatan] = useState('');

  const jml = Number(nominal) || 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-3">
      {butuhGelombang && (
        <div className="space-y-1">
          <Label className="text-xs text-slate-600">Gelombang</Label>
          <Select value={gelombangId} onValueChange={onGelombang}>
            <SelectTrigger className="h-9"><SelectValue placeholder="Pilih gelombang..." /></SelectTrigger>
            <SelectContent>
              {(gelombangList || []).map((g) => (
                <SelectItem key={g.id} value={g.id}>{g.nama}{g.biaya ? ` — ${fmtRp(g.biaya)}` : ''}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs text-slate-600">Tanggal</Label>
          <Input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="h-9" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-slate-600">Nominal</Label>
            {sisa > 0 && (
              <button
                type="button"
                onClick={() => setNominal(String(sisa))}
                className="text-[11px] font-semibold text-teal-600 hover:text-teal-700"
              >
                Isi sisa {fmtRp(sisa)}
              </button>
            )}
          </div>
          <RupiahInput value={nominal} onChange={setNominal} />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-slate-600">Catatan</Label>
        <Input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Opsional" className="h-9" />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onBatal} className="h-8 gap-1.5">
          <X className="w-3.5 h-3.5" /> Batal
        </Button>
        <Button
          size="sm"
          className="h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700"
          disabled={busy || jml <= 0 || !tanggal}
          onClick={() => onSimpan({ tanggal, nominal: jml, catatan: catatan.trim(), gelombang_id: gelombangId })}
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Simpan
        </Button>
      </div>
    </div>
  );
}