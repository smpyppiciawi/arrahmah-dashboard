import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { BookOpen, Loader2, Save } from 'lucide-react';
import { Field } from './formBits';
import { LEVEL_MENGAJI, LEVEL_IQRO } from '@/lib/spmbDaftar';

function TombolPilih({ aktif, onClick, children, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${
        aktif
          ? 'border-[#1e3a5f] bg-[#1e3a5f] text-white'
          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  );
}

export default function DetailTabMengaji({ row, canManage, onSave }) {
  const { toast } = useToast();
  const [level, setLevel] = useState(row.mengaji_level || '');
  const [iqro, setIqro] = useState(row.mengaji_iqro || '');
  const [catatan, setCatatan] = useState(row.mengaji_catatan || '');
  const [busy, setBusy] = useState(false);

  const pilihLevel = (v) => {
    setLevel(v);
    if (v !== 'Iqro') setIqro('');
  };

  const simpan = async () => {
    setBusy(true);
    try {
      await onSave({
        mengaji_level: level,
        mengaji_iqro: level === 'Iqro' ? iqro : '',
        mengaji_catatan: catatan,
      });
      toast({ title: 'Data mengaji disimpan', description: row.nama });
    } catch (e) {
      toast({ title: 'Gagal menyimpan', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 text-[#1e3a5f]">
        <BookOpen className="h-4 w-4" />
        <h4 className="text-[11px] font-bold uppercase tracking-wider">Level Mengaji</h4>
      </div>

      <Field label="Level Mengaji">
        <div className="flex flex-wrap gap-2">
          {LEVEL_MENGAJI.map((l) => (
            <TombolPilih key={l} aktif={level === l} onClick={() => pilihLevel(l)} disabled={!canManage}>
              {l}
            </TombolPilih>
          ))}
        </div>
      </Field>

      {level === 'Iqro' && (
        <Field label="Jilid Iqro">
          <div className="flex flex-wrap gap-2">
            {LEVEL_IQRO.map((j) => (
              <TombolPilih key={j} aktif={iqro === j} onClick={() => setIqro(j)} disabled={!canManage}>
                {j}
              </TombolPilih>
            ))}
          </div>
        </Field>
      )}

      <Field label="Catatan Penguji">
        <Textarea
          rows={4}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          disabled={!canManage}
          placeholder="Tulis seluruh catatan hasil pengujian mengaji"
          className="bg-white"
        />
      </Field>

      {canManage && (
        <div className="flex justify-end border-t border-slate-100 pt-3">
          <Button onClick={simpan} disabled={busy} className="gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan Mengaji
          </Button>
        </div>
      )}
    </div>
  );
}