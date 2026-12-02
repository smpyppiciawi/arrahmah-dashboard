import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { Shirt, Loader2, Save } from 'lucide-react';
import { Field } from './formBits';
import { UKURAN_SERAGAM } from '@/lib/spmbDaftar';

function UkuranField({ label, value, onChange, hint }) {
  const preset = UKURAN_SERAGAM.includes(value) ? value : value ? 'Lainnya' : '';
  const [pilihan, setPilihan] = useState(preset);
  const [manual, setManual] = useState(preset === 'Lainnya' ? value || '' : '');

  const pilih = (v) => {
    setPilihan(v);
    if (v === 'Lainnya') {
      setManual('');
      onChange('');
    } else {
      setManual('');
      onChange(v);
    }
  };

  return (
    <div className="space-y-2">
      <Field label={label} hint={hint}>
        <Select value={pilihan} onValueChange={pilih}>
          <SelectTrigger className="bg-white"><SelectValue placeholder="Pilih ukuran" /></SelectTrigger>
          <SelectContent>
            {UKURAN_SERAGAM.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
            <SelectItem value="Lainnya">Lainnya (tulis manual)</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      {pilihan === 'Lainnya' && (
        <Input
          value={manual}
          onChange={(e) => { setManual(e.target.value); onChange(e.target.value); }}
          placeholder="Tulis ukuran manual"
          className="bg-white"
        />
      )}
    </div>
  );
}

export default function DetailTabSeragam({ row, canManage, onSave }) {
  const { toast } = useToast();
  const [batik, setBatik] = useState(row.seragam_batik || '');
  const [olahraga, setOlahraga] = useState(row.seragam_olahraga || '');
  const [kebaya, setKebaya] = useState(row.kebaya_ukuran || '');
  const [pangsi, setPangsi] = useState(row.pangsi_ukuran || '');
  const [busy, setBusy] = useState(false);

  const perempuan = row.gender === 'Perempuan';
  const lakiLaki = row.gender === 'Laki-laki';

  const simpan = async () => {
    const patch = { seragam_batik: batik, seragam_olahraga: olahraga };
    if (perempuan) patch.kebaya_ukuran = kebaya;
    if (lakiLaki) patch.pangsi_ukuran = pangsi;
    setBusy(true);
    try {
      await onSave(patch);
      toast({ title: 'Ukuran seragam disimpan', description: row.nama });
    } catch (e) {
      toast({ title: 'Gagal menyimpan', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-center gap-2 text-[#1e3a5f]">
        <Shirt className="h-4 w-4" />
        <h4 className="text-[11px] font-bold uppercase tracking-wider">Ukuran Seragam Sekolah</h4>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <UkuranField label="Seragam Batik" value={batik} onChange={setBatik} />
        <UkuranField label="Seragam Olahraga" value={olahraga} onChange={setOlahraga} />
        {perempuan && (
          <Field label="Kebaya" hint="Isi nomor ukuran kebaya">
            <Input
              inputMode="numeric"
              value={kebaya}
              onChange={(e) => setKebaya(e.target.value.replace(/[^\d.,]/g, ''))}
              placeholder="Contoh: 12"
              className="bg-white"
            />
          </Field>
        )}
        {lakiLaki && (
          <UkuranField label="Pangsi" value={pangsi} onChange={setPangsi} />
        )}
      </div>

      {!perempuan && !lakiLaki && (
        <p className="text-[11px] text-amber-600">Lengkapi jenis kelamin pada formulir untuk menampilkan isian Kebaya / Pangsi.</p>
      )}

      {canManage && (
        <div className="flex justify-end border-t border-slate-100 pt-3">
          <Button onClick={simpan} disabled={busy} className="gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan Ukuran
          </Button>
        </div>
      )}
    </div>
  );
}