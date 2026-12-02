import React from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Field } from './formBits';
import { JENIS_SEKOLAH, TAHUN_LULUS } from '@/lib/spmbDaftar';

export default function RiwayatPendidikanFields({ form, set }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Nama Sekolah Asal" required>
        <Input
          value={form.previous_school || ''}
          onChange={(e) => set('previous_school', e.target.value)}
          placeholder="Nama sekolah sebelumnya"
          className="bg-white"
        />
      </Field>
      <Field label="Jenis Sekolah" required>
        <Select value={form.previous_school_type || ''} onValueChange={(v) => set('previous_school_type', v)}>
          <SelectTrigger className="bg-white"><SelectValue placeholder="Pilih jenis" /></SelectTrigger>
          <SelectContent>
            {JENIS_SEKOLAH.map((j) => <SelectItem key={j} value={j}>{j}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Alamat Sekolah Asal">
          <Textarea
            rows={2}
            value={form.previous_school_address || ''}
            onChange={(e) => set('previous_school_address', e.target.value)}
            placeholder="Alamat lengkap sekolah asal"
            className="bg-white"
          />
        </Field>
      </div>
      <Field label="NPSN Sekolah Asal" hint="8 digit">
        <Input
          inputMode="numeric"
          maxLength={8}
          value={form.previous_school_npsn || ''}
          onChange={(e) => set('previous_school_npsn', e.target.value.replace(/\D/g, ''))}
          placeholder="8 digit NPSN"
          className="bg-white"
        />
      </Field>
      <Field label="Tahun Lulus" required>
        <Select value={form.previous_school_year || ''} onValueChange={(v) => set('previous_school_year', v)}>
          <SelectTrigger className="bg-white"><SelectValue placeholder="Pilih tahun lulus" /></SelectTrigger>
          <SelectContent>
            {TAHUN_LULUS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
    </div>
  );
}