import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Save, Check, ArrowLeft, Calendar, User, Users, FileCheck, CheckSquare } from 'lucide-react';
import { DOC_FIELDS, buatNomorPendaftaran, gelombangBerlaku } from '@/lib/spmbDaftar';

const STATUS = [
  { v: 'pending', l: 'Pending' },
  { v: 'verified', l: 'Terverifikasi' },
  { v: 'accepted', l: 'Diterima' },
  { v: 'tarik_berkas', l: 'Tarik Berkas' },
  { v: 'undur_diri', l: 'Undur Diri' },
];

const emptyForm = () => ({
  nama: '', nickname: '', gender: '', nisn: '', nik: '', birth_place: '', birth_date: '',
  religion: 'Islam', address: '', rt: '', rw: '', village: '', district: '', city: '', province: '', postal_code: '',
  previous_school: '', registration_officer: '', registration_date: new Date().toISOString().slice(0, 10),
  status: 'pending', gelombang_id: '', wave: '', biaya_tertagih: 0,
  father_name: '', father_phone: '', father_job: '', mother_name: '', mother_phone: '', mother_job: '',
  guardian_name: '', guardian_phone: '',
  ...Object.fromEntries(DOC_FIELDS.map((d) => [d.key, false])),
});

function SectionCard({ icon: Icon, title, tone = 'navy', right, children }) {
  const head = tone === 'gold'
    ? 'bg-[#c4a339] text-[#1e3a5f]'
    : 'bg-[#1e3a5f] text-white';
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className={`flex items-center gap-2 px-4 py-3 ${head}`}>
        {Icon && <Icon className="h-4 w-4 shrink-0" />}
        <h3 className="flex-1 text-sm font-bold tracking-wide">{title}</h3>
        {right}
      </header>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function Field({ label, required, hint, error, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs font-medium text-slate-600">
        {label}{required && <span className="text-rose-500"> *</span>}
      </Label>
      {children}
      {hint && !error && <p className="text-[11px] text-slate-400">{hint}</p>}
      {error && <p className="text-[11px] text-rose-500">{error}</p>}
    </div>
  );
}

export default function PendaftarForm({ initial, gelombangList, tahunAjaran, onSaved, onClose }) {
  const { toast } = useToast();
  const [form, setForm] = useState(emptyForm());
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const guruQ = useQuery({
    queryKey: ['Guru', 'nama-petugas'],
    queryFn: () => base44.entities.Guru.list('nama'),
    staleTime: 5 * 60 * 1000,
  });
  const officers = useMemo(
    () => [...new Set((guruQ.data || []).map((g) => g.nama).filter(Boolean))],
    [guruQ.data]
  );

  useEffect(() => {
    setForm(initial ? { ...emptyForm(), ...initial } : emptyForm());
    setErrors({});
  }, [initial]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const pilihGelombang = (id) => {
    const g = (gelombangList || []).find((x) => x.id === id);
    setForm((f) => ({ ...f, gelombang_id: id, wave: g?.nama || '', biaya_tertagih: Number(g?.biaya) || 0 }));
  };

  const handleSave = async () => {
    if (!form.nama.trim()) {
      setErrors({ nama: 'Nama lengkap wajib diisi' });
      toast({ title: 'Nama wajib diisi', variant: 'destructive' });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const payload = { ...form };
      delete payload.id; delete payload.created_date; delete payload.updated_date; delete payload.created_by_id;
      if (initial?.id) {
        await base44.entities.SiswaSPMB.update(initial.id, payload);
        toast({ title: 'Pendaftar diperbarui', description: form.nama });
      } else {
        const urut = (await base44.entities.SiswaSPMB.count()) + 1;
        await base44.entities.SiswaSPMB.create({
          ...payload,
          reg_number: buatNomorPendaftaran(urut),
          tahun_ajaran: tahunAjaran || '',
          total_dibayar: 0,
          pembayaran: [],
        });
        toast({ title: 'Pendaftar baru disimpan', description: form.nama });
      }
      onSaved?.();
      onClose?.();
    } catch (e) {
      toast({ title: 'Gagal menyimpan', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const autoGelombang = !form.gelombang_id ? gelombangBerlaku(gelombangList, form.registration_date) : null;
  const berkasTerisi = DOC_FIELDS.filter((d) => form[d.key]).length;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {initial?.id ? 'Ubah Data Pendaftar' : 'Pendaftaran Siswa Baru'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">Isi formulir dengan lengkap dan benar</p>
        </div>
        <Button variant="outline" onClick={onClose} className="gap-2 bg-white">
          <ArrowLeft className="h-4 w-4" /> Kembali
        </Button>
      </div>

      <SectionCard icon={Calendar} title="Informasi Pendaftaran" tone="gold">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Nama Petugas">
            <Input
              list="spmb-petugas"
              value={form.registration_officer}
              onChange={(e) => set('registration_officer', e.target.value)}
              placeholder="Pilih / ketik petugas"
              className="bg-white"
            />
            <datalist id="spmb-petugas">
              {officers.map((o) => <option key={o} value={o} />)}
            </datalist>
          </Field>
          <Field label="Tanggal Daftar">
            <Input type="date" value={form.registration_date} onChange={(e) => set('registration_date', e.target.value)} className="bg-white" />
          </Field>
          <Field label="Gelombang" hint="Terisi otomatis berdasarkan tanggal daftar">
            <Select value={form.gelombang_id || ''} onValueChange={pilihGelombang}>
              <SelectTrigger className="bg-white">
                <SelectValue placeholder={autoGelombang ? `${autoGelombang.nama} (otomatis)` : 'Pilih gelombang...'} />
              </SelectTrigger>
              <SelectContent>
                {(gelombangList || []).map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.nama}{g.biaya ? ` — Rp ${Number(g.biaya).toLocaleString('id-ID')}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Status Pendaftaran">
            <Select value={form.status} onValueChange={(v) => set('status', v)}>
              <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>{STATUS.map((s) => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </div>
        {autoGelombang && (
          <p className="rounded-lg bg-[#c4a339]/10 px-3 py-2 text-xs text-[#7a6420]">
            Gelombang berlaku saat ini: <b>{autoGelombang.nama}</b> — biaya Rp {Number(autoGelombang.biaya || 0).toLocaleString('id-ID')}.
            Pilih gelombang untuk menetapkan biaya tertagih.
          </p>
        )}
      </SectionCard>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <SectionCard icon={User} title="Data Pribadi Siswa">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Nama Lengkap sesuai KK" required error={errors.nama}>
                  <Input
                    value={form.nama}
                    onChange={(e) => set('nama', e.target.value)}
                    placeholder="Nama lengkap sesuai Kartu Keluarga"
                    className={`bg-white ${errors.nama ? 'border-rose-400' : ''}`}
                  />
                </Field>
              </div>
              <Field label="Nama Panggilan">
                <Input value={form.nickname} onChange={(e) => set('nickname', e.target.value)} className="bg-white" />
              </Field>
              <Field label="NISN" hint="Hanya angka, maksimal 10 digit">
                <Input
                  inputMode="numeric"
                  maxLength={10}
                  value={form.nisn}
                  onChange={(e) => set('nisn', e.target.value.replace(/\D/g, ''))}
                  placeholder="10 digit NISN"
                  className="bg-white"
                />
              </Field>
              <Field label="NIK" hint="Hanya angka, maksimal 16 digit">
                <Input
                  inputMode="numeric"
                  maxLength={16}
                  value={form.nik}
                  onChange={(e) => set('nik', e.target.value.replace(/\D/g, ''))}
                  placeholder="16 digit NIK"
                  className="bg-white"
                />
              </Field>
              <Field label="Jenis Kelamin">
                <Select value={form.gender || ''} onValueChange={(v) => set('gender', v)}>
                  <SelectTrigger className="bg-white"><SelectValue placeholder="Pilih jenis kelamin" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Laki-laki">Laki-laki</SelectItem>
                    <SelectItem value="Perempuan">Perempuan</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Tempat Lahir">
                <Input value={form.birth_place} onChange={(e) => set('birth_place', e.target.value)} placeholder="Kota kelahiran" className="bg-white" />
              </Field>
              <Field label="Tanggal Lahir">
                <Input type="date" value={form.birth_date} onChange={(e) => set('birth_date', e.target.value)} className="bg-white" />
              </Field>
              <Field label="Agama">
                <Select value={form.religion || 'Islam'} onValueChange={(v) => set('religion', v)}>
                  <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>{['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'].map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Sekolah Asal">
                <Input value={form.previous_school} onChange={(e) => set('previous_school', e.target.value)} className="bg-white" />
              </Field>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <Field label="Alamat Lengkap">
                <Textarea rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Alamat lengkap tempat tinggal" className="bg-white" />
              </Field>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="RT"><Input value={form.rt} onChange={(e) => set('rt', e.target.value)} className="bg-white" /></Field>
                <Field label="RW"><Input value={form.rw} onChange={(e) => set('rw', e.target.value)} className="bg-white" /></Field>
                <Field label="Kelurahan"><Input value={form.village} onChange={(e) => set('village', e.target.value)} className="bg-white" /></Field>
                <Field label="Kecamatan"><Input value={form.district} onChange={(e) => set('district', e.target.value)} className="bg-white" /></Field>
                <Field label="Kota/Kabupaten"><Input value={form.city} onChange={(e) => set('city', e.target.value)} className="bg-white" /></Field>
                <Field label="Provinsi"><Input value={form.province} onChange={(e) => set('province', e.target.value)} className="bg-white" /></Field>
                <Field label="Kode Pos"><Input value={form.postal_code} onChange={(e) => set('postal_code', e.target.value)} className="bg-white" /></Field>
              </div>
            </div>
          </SectionCard>

          <SectionCard icon={Users} title="Data Orang Tua / Wali">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama Ayah"><Input value={form.father_name} onChange={(e) => set('father_name', e.target.value)} className="bg-white" /></Field>
              <Field label="No. HP Ayah"><Input value={form.father_phone} onChange={(e) => set('father_phone', e.target.value)} className="bg-white" /></Field>
              <Field label="Pekerjaan Ayah"><Input value={form.father_job} onChange={(e) => set('father_job', e.target.value)} className="bg-white" /></Field>
              <div className="hidden sm:block" />
              <Field label="Nama Ibu"><Input value={form.mother_name} onChange={(e) => set('mother_name', e.target.value)} className="bg-white" /></Field>
              <Field label="No. HP Ibu"><Input value={form.mother_phone} onChange={(e) => set('mother_phone', e.target.value)} className="bg-white" /></Field>
              <Field label="Pekerjaan Ibu"><Input value={form.mother_job} onChange={(e) => set('mother_job', e.target.value)} className="bg-white" /></Field>
              <div className="hidden sm:block" />
              <Field label="Nama Wali"><Input value={form.guardian_name} onChange={(e) => set('guardian_name', e.target.value)} className="bg-white" /></Field>
              <Field label="No. HP Wali"><Input value={form.guardian_phone} onChange={(e) => set('guardian_phone', e.target.value)} className="bg-white" /></Field>
            </div>
          </SectionCard>
        </div>

        <div className="lg:sticky lg:top-4 lg:h-fit">
          <SectionCard
            icon={CheckSquare}
            title="Ceklis Berkas"
            right={<span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">{berkasTerisi}/{DOC_FIELDS.length}</span>}
          >
            <div className="space-y-1.5">
              {DOC_FIELDS.map((d) => {
                const on = !!form[d.key];
                return (
                  <button
                    type="button"
                    key={d.key}
                    onClick={() => set(d.key, !on)}
                    className={`flex w-full items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors ${
                      on ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${on ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300'}`}>
                      {on && <Check className="h-3 w-3 text-white" />}
                    </span>
                    <span className="flex-1 text-xs">{d.label}</span>
                    {on && <FileCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}
                  </button>
                );
              })}
            </div>
            <div className="space-y-1 border-t border-slate-100 pt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${(berkasTerisi / DOC_FIELDS.length) * 100}%` }}
                />
              </div>
              <p className="text-center text-[11px] text-slate-500">
                {berkasTerisi} dari {DOC_FIELDS.length} berkas terkumpul
              </p>
            </div>
          </SectionCard>
        </div>
      </div>

      <div className="sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:-mx-8 lg:px-8">
        <Button variant="outline" onClick={onClose}>Batal</Button>
        <Button onClick={handleSave} disabled={busy} className="gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {initial?.id ? 'Simpan Perubahan' : 'Simpan Pendaftaran'}
        </Button>
      </div>
    </div>
  );
}