import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Save, Check, ArrowLeft, Calendar, User, Users, FileCheck, CheckSquare, GraduationCap } from 'lucide-react';
import { DOC_FIELDS, nomorPendaftaranBerikutnya, gelombangBerlaku, KEWARGANEGARAAN, YA_TIDAK } from '@/lib/spmbDaftar';
import { SectionCard, Field } from './formBits';
import WilayahFields from './WilayahFields';
import OrangTuaTabs from './OrangTuaTabs';
import RiwayatPendidikanFields from './RiwayatPendidikanFields';
import { buatPendaftar, perbaruiPendaftar } from '@/lib/spmbRepo';
import { hitungBiaya, susunBiaya, usulKategori } from '@/lib/biayaSpmb';

const STATUS = [
  { v: 'pending', l: 'Pending' },
  { v: 'verified', l: 'Terverifikasi' },
  { v: 'accepted', l: 'Diterima' },
  { v: 'tarik_berkas', l: 'Tarik Berkas' },
  { v: 'undur_diri', l: 'Undur Diri' },
];

// Kolom wajib isi sebelum data pendaftar dapat disimpan
const WAJIB = [
  ['nama', 'Nama Lengkap sesuai KK'],
  ['nik', 'NIK'],
  ['gender', 'Jenis Kelamin'],
  ['birth_place', 'Tempat Lahir'],
  ['birth_date', 'Tanggal Lahir'],
  ['religion', 'Agama'],
  ['address', 'Alamat Lengkap'],
  ['rt', 'RT'],
  ['rw', 'RW'],
  ['province', 'Provinsi'],
  ['city', 'Kota/Kabupaten'],
  ['district', 'Kecamatan'],
  ['village', 'Kelurahan/Desa'],
  ['father_name', 'Nama Ayah'],
  ['mother_name', 'Nama Ibu'],
  ['previous_school', 'Nama Sekolah Asal'],
  ['previous_school_type', 'Jenis Sekolah'],
  ['previous_school_year', 'Tahun Lulus'],
];

const emptyForm = () => ({
  nama: '', nickname: '', gender: '', nisn: '', nik: '', birth_place: '', birth_date: '',
  religion: 'Islam', kewarganegaraan: 'WNI', anak_ke: '', jumlah_saudara: '', memiliki_kip_kps_pkh: 'Tidak',
  address: '', rt: '', rw: '', village: '', district: '', city: '', province: '', postal_code: '',
  province_code: '', city_code: '', district_code: '', village_code: '',
  previous_school: '', previous_school_type: '', previous_school_address: '', previous_school_npsn: '', previous_school_year: '',
  registration_officer: '', registration_date: new Date().toISOString().slice(0, 10),
  status: 'pending', gelombang_id: '', wave: '', biaya_tertagih: 0,
  tarif_dasar: 0, rincian_biaya: [], kategori_biaya: 'Reguler', kategori_biaya_terverifikasi: false,
  beasiswa_aktif: false, beasiswa_item_ids: [], biaya_akhir: 0, gelombang_versi: 0, biaya_ditetapkan_at: '',
  uid: '', tarif_iuran_id: '', tahun_kas_pendaftaran: '',
  father_name: '', father_nik: '', father_birth_place: '', father_birth_date: '', father_education: '',
  father_job: '', father_income: '', father_phone: '', father_status: 'Hidup',
  mother_name: '', mother_nik: '', mother_birth_place: '', mother_birth_date: '', mother_education: '',
  mother_job: '', mother_income: '', mother_phone: '', mother_status: 'Hidup',
  guardian_name: '', guardian_nik: '', guardian_birth_place: '', guardian_birth_date: '', guardian_education: '',
  guardian_job: '', guardian_income: '', guardian_phone: '', guardian_status: 'Hidup',
  ...Object.fromEntries(DOC_FIELDS.map((d) => [d.key, false])),
});

export default function PendaftarForm({ initial, gelombangList, pendaftarList = [], tahunAjaran, onSaved, onClose }) {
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
    setForm(initial ? {
      ...emptyForm(),
      ...initial,
      father_status: initial.father_status || 'Hidup',
      mother_status: initial.mother_status || 'Hidup',
      guardian_status: initial.guardian_status || 'Hidup',
    } : emptyForm());
    setErrors({});
  }, [initial]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const pilihGelombang = (id) => {
    const g = (gelombangList || []).find((x) => x.id === id);
    setForm((f) => ({
      ...f,
      gelombang_id: id,
      wave: g?.nama || '',
      biaya_tertagih: Number(g?.biaya) || 0,
      tarif_iuran_id: g?.tarif_iuran_id || f.tarif_iuran_id || '',
      tahun_ajaran: g?.tahun_ajaran || f.tahun_ajaran || tahunAjaran || '',
    }));
  };

  const handleSave = async () => {
    const kurang = WAJIB.filter(([k]) => !String(form[k] ?? '').trim()).map(([, l]) => l);
    if (berkasTerisi === 0) kurang.push('Ceklis berkas minimal 1');
    if (kurang.length > 0) {
      setErrors({ list: kurang });
      toast({
        title: 'Lengkapi isian wajib',
        description: `${kurang.length} isian belum lengkap`,
        variant: 'destructive',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      // Biaya mengikuti gelombang yang dipilih. Pendaftar yang sudah punya
      // snapshot biaya tidak ditimpa otomatis saat gelombangnya tidak berubah.
      const gel = (gelombangList || []).find((g) => g.id === form.gelombang_id);
      const gelombangBerubah = !initial?.id || String(initial?.gelombang_id || '') !== String(form.gelombang_id || '');
      const punyaSnapshot = !!initial?.biaya_ditetapkan_at || Number(initial?.biaya_akhir) > 0;

      // Kategori kandidat mengikuti status Ayah/Ibu secara otomatis. Nominal
      // tetap memakai tarif Reguler sampai petugas memverifikasi kategorinya.
      const kategoriTerdeteksi = usulKategori(form);
      const kategoriBerlaku = form.kategori_biaya_terverifikasi
        ? (form.kategori_biaya || 'Reguler')
        : kategoriTerdeteksi;
      const kategoriBiaya = form.kategori_biaya_terverifikasi ? kategoriBerlaku : 'Reguler';
      const kategoriBerubah = (initial?.kategori_biaya || 'Reguler') !== kategoriBerlaku;
      const perluSnapshot = gelombangBerubah || !punyaSnapshot || (form.kategori_biaya_terverifikasi && kategoriBerubah);

      const payload = { ...form, kategori_biaya: kategoriBerlaku };
      if (perluSnapshot) {
        const acuan = susunBiaya(gel, kategoriBiaya);
        const hitung = hitungBiaya({
          rincian: acuan.rincian,
          beasiswa_aktif: !!form.beasiswa_aktif,
          beasiswa_item_ids: form.beasiswa_item_ids || [],
        });
        payload.biaya_tertagih = hitung.akhir;
        payload.biaya_akhir = hitung.akhir;
        payload.tarif_dasar = acuan.tarif_dasar;
        payload.rincian_biaya = acuan.rincian;
        payload.gelombang_versi = Number(gel?.versi_konfigurasi) || 0;
        payload.biaya_ditetapkan_at = new Date().toISOString();
      } else {
        payload.biaya_tertagih = Number(form.biaya_tertagih) || 0;
      }
      delete payload.id; delete payload.created_date; delete payload.updated_date; delete payload.created_by_id;
      if (initial?.id) {
        const patch = { ...payload };
        if (!patch.uid) {
          patch.uid = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `spmb-${Date.now()}`;
        }
        await perbaruiPendaftar(initial.id, patch);
        toast({ title: 'Pendaftar diperbarui', description: form.nama });
      } else {
        await buatPendaftar({
          ...payload,
          reg_number: nomorPendaftaranBerikutnya(pendaftarList),
          uid: form.uid || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `spmb-${Date.now()}`),
          tahun_ajaran: form.tahun_ajaran || tahunAjaran || '',
          tahun_kas_pendaftaran: form.tahun_kas_pendaftaran || tahunAjaran || '',
          total_dibayar: 0,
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

      {errors.list?.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="text-sm font-semibold text-rose-700">Lengkapi isian wajib berikut sebelum menyimpan:</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {errors.list.map((l) => (
              <li key={l} className="rounded-full border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-medium text-rose-600">
                {l}
              </li>
            ))}
          </ul>
        </div>
      )}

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
                <Field label="Nama Lengkap sesuai KK" required>
                  <Input
                    value={form.nama}
                    onChange={(e) => set('nama', e.target.value)}
                    placeholder="Nama lengkap sesuai Kartu Keluarga"
                    className="bg-white"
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
              <Field label="NIK" required hint="Hanya angka, maksimal 16 digit">
                <Input
                  inputMode="numeric"
                  maxLength={16}
                  value={form.nik}
                  onChange={(e) => set('nik', e.target.value.replace(/\D/g, ''))}
                  placeholder="16 digit NIK"
                  className="bg-white"
                />
              </Field>
              <Field label="Jenis Kelamin" required>
                <Select value={form.gender || ''} onValueChange={(v) => set('gender', v)}>
                  <SelectTrigger className="bg-white"><SelectValue placeholder="Pilih jenis kelamin" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Laki-laki">Laki-laki</SelectItem>
                    <SelectItem value="Perempuan">Perempuan</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Tempat Lahir" required>
                <Input value={form.birth_place} onChange={(e) => set('birth_place', e.target.value)} placeholder="Kota kelahiran" className="bg-white" />
              </Field>
              <Field label="Tanggal Lahir" required>
                <Input type="date" value={form.birth_date} onChange={(e) => set('birth_date', e.target.value)} className="bg-white" />
              </Field>
              <Field label="Agama" required>
                <Select value={form.religion || 'Islam'} onValueChange={(v) => set('religion', v)}>
                  <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>{['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu'].map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Kewarganegaraan">
                <Select value={form.kewarganegaraan || 'WNI'} onValueChange={(v) => set('kewarganegaraan', v)}>
                  <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent>{KEWARGANEGARAAN.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
              <Field label="Anak Ke-">
                <Input
                  inputMode="numeric"
                  value={form.anak_ke}
                  onChange={(e) => set('anak_ke', e.target.value.replace(/\D/g, ''))}
                  placeholder="Contoh: 2"
                  className="bg-white"
                />
              </Field>
              <Field label="Jumlah Saudara">
                <Input
                  inputMode="numeric"
                  value={form.jumlah_saudara}
                  onChange={(e) => set('jumlah_saudara', e.target.value.replace(/\D/g, ''))}
                  placeholder="Contoh: 3"
                  className="bg-white"
                />
              </Field>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <Field label="Alamat Lengkap" required>
                <Textarea rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Alamat lengkap tempat tinggal" className="bg-white" />
              </Field>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-xs">
                <Field label="RT" required><Input value={form.rt} onChange={(e) => set('rt', e.target.value)} className="bg-white" /></Field>
                <Field label="RW" required><Input value={form.rw} onChange={(e) => set('rw', e.target.value)} className="bg-white" /></Field>
              </div>
              <div className="mt-3">
                <WilayahFields value={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} />
              </div>
              <div className="mt-3 sm:max-w-xs">
                <Field label="Memiliki KIP / KPS / PKH">
                  <Select value={form.memiliki_kip_kps_pkh || 'Tidak'} onValueChange={(v) => set('memiliki_kip_kps_pkh', v)}>
                    <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                    <SelectContent>{YA_TIDAK.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                  </Select>
                </Field>
              </div>
            </div>
          </SectionCard>

          <SectionCard icon={Users} title="Data Orang Tua / Wali">
            <OrangTuaTabs form={form} set={set} />
          </SectionCard>

          <SectionCard icon={GraduationCap} title="Riwayat Pendidikan">
            <RiwayatPendidikanFields form={form} set={set} />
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
              {errors.list?.includes('Ceklis berkas minimal 1') && (
                <p className="text-center text-[11px] font-medium text-rose-500">
                  Minimal 1 berkas wajib diceklis
                </p>
              )}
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