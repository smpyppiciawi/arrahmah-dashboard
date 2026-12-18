import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Field } from './formBits';
import { PENDIDIKAN, PEKERJAAN, PENGHASILAN } from '@/lib/spmbDaftar';

function Pilihan({ value, onChange, placeholder, options }) {
  return (
    <Select value={value || ''} onValueChange={onChange}>
      <SelectTrigger className="bg-white"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function StatusHidup({ value, onChange, label }) {
  const aktif = value || 'Hidup';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
      <span className="text-xs font-medium text-slate-600">Status {label}</span>
      <div className="inline-flex rounded-full border border-slate-200 bg-white p-0.5 shadow-sm">
        {['Hidup', 'Wafat'].map((o) => {
          const on = aktif === o;
          return (
            <button
              key={o}
              type="button"
              onClick={() => onChange(o)}
              className={`rounded-full px-4 py-1 text-xs font-semibold transition-colors ${
                on
                  ? o === 'Wafat'
                    ? 'bg-rose-500 text-white'
                    : 'bg-[#1e3a5f] text-white'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function OrangTuaFields({ prefix, label, required, form, set }) {
  const g = (k) => form[`${prefix}_${k}`] || '';
  const s = (k, v) => set(`${prefix}_${k}`, v);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <StatusHidup value={g('status')} onChange={(v) => s('status', v)} label={label} />
      </div>
      <Field label={`Nama ${label}`} required={required}>
        <Input value={g('name')} onChange={(e) => s('name', e.target.value)} placeholder={`Nama lengkap ${label.toLowerCase()}`} className="bg-white" />
      </Field>
      <Field label={`NIK ${label}`} hint="16 digit">
        <Input
          inputMode="numeric"
          maxLength={16}
          value={g('nik')}
          onChange={(e) => s('nik', e.target.value.replace(/\D/g, ''))}
          placeholder="16 digit NIK"
          className="bg-white"
        />
      </Field>
      <Field label="Tempat Lahir">
        <Input value={g('birth_place')} onChange={(e) => s('birth_place', e.target.value)} placeholder="Kota kelahiran" className="bg-white" />
      </Field>
      <Field label="Tanggal Lahir">
        <Input type="date" value={g('birth_date')} onChange={(e) => s('birth_date', e.target.value)} className="bg-white" />
      </Field>
      <Field label="Pendidikan Terakhir">
        <Pilihan value={g('education')} onChange={(v) => s('education', v)} placeholder="Pilih pendidikan" options={PENDIDIKAN} />
      </Field>
      <Field label="Pekerjaan">
        <Pilihan value={g('job')} onChange={(v) => s('job', v)} placeholder="Pilih pekerjaan" options={PEKERJAAN} />
      </Field>
      <Field label="Penghasilan">
        <Pilihan value={g('income')} onChange={(v) => s('income', v)} placeholder="Pilih penghasilan" options={PENGHASILAN} />
      </Field>
      <Field label={`No. HP ${label}`}>
        <Input
          inputMode="tel"
          value={g('phone')}
          onChange={(e) => s('phone', e.target.value)}
          placeholder={`Nomor HP ${label.toLowerCase()}`}
          className="bg-white"
        />
      </Field>
    </div>
  );
}

export default function OrangTuaTabs({ form, set }) {
  return (
    <Tabs defaultValue="father">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="father">Data Ayah</TabsTrigger>
        <TabsTrigger value="mother">Data Ibu</TabsTrigger>
        <TabsTrigger value="guardian">Data Wali</TabsTrigger>
      </TabsList>
      <TabsContent value="father" className="pt-4">
        <OrangTuaFields prefix="father" label="Ayah" required form={form} set={set} />
      </TabsContent>
      <TabsContent value="mother" className="pt-4">
        <OrangTuaFields prefix="mother" label="Ibu" required form={form} set={set} />
      </TabsContent>
      <TabsContent value="guardian" className="pt-4">
        <OrangTuaFields prefix="guardian" label="Wali" form={form} set={set} />
      </TabsContent>
    </Tabs>
  );
}