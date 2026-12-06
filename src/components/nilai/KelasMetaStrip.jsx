import React from 'react';
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const Field = ({ label, width, children }) => (
  <div className={width}>
    <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400 leading-none mb-1">{label}</span>
    {children}
  </div>
);

/**
 * Strip isian kelas yang ringkas (satu baris, membungkus bila layar sempit).
 * Fungsi & pilihan identik dengan form sebelumnya, hanya tampilan yang dipadatkan
 * agar area Nama Siswa dan input nilai lebih dominan.
 */
export default function KelasMetaStrip({
  kelasFormData, setKelasFormData, handleKelasChange, handleMapelChange,
  availableKelas, mapelUntukKelas, kelasList, kkmPts, isHarianKategori,
  semesterTerkunci = null, modeLihat = false,
}) {
  const trigger = "mt-0 h-8 text-xs";
  const input = "mt-0 h-8 text-xs";
  const opsiTahun = [...new Set([...kelasList.map(k => k.tahun_ajaran).filter(Boolean), kelasFormData.tahun_ajaran].filter(Boolean))].sort().reverse();

  return (
    <div className="shrink-0 border-b border-slate-100 bg-slate-50/70 px-4 sm:px-5 py-2">
      <div className="flex flex-wrap items-end gap-x-2 gap-y-1.5">
        <Field label="Kelas" width="w-[104px]">
          <Select value={kelasFormData.kelas_id} onValueChange={handleKelasChange}>
            <SelectTrigger className={trigger}><SelectValue placeholder="Pilih" /></SelectTrigger>
            <SelectContent>{availableKelas.map(k => <SelectItem key={k.id} value={k.id}>{k.nama_kelas}</SelectItem>)}</SelectContent>
          </Select>
        </Field>

        <Field label="Mata Pelajaran" width="w-[150px]">
          <Select value={kelasFormData.mapel} onValueChange={handleMapelChange}>
            <SelectTrigger className={trigger}><SelectValue placeholder="Pilih" /></SelectTrigger>
            <SelectContent>{mapelUntukKelas(kelasFormData.kelas_id).map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
          </Select>
        </Field>

        <Field label="Kategori" width="w-[126px]">
          {modeLihat ? (
            <Input value="Semua Nilai" disabled className={`${input} bg-white/70 font-semibold text-slate-500`} title="Mode Lihat Nilai: seluruh nilai ditampilkan" />
          ) : (
            <Select value={kelasFormData.kategori} onValueChange={(v) => setKelasFormData({ ...kelasFormData, kategori: v, jenis_penilaian: v === 'Nilai Harian' ? 'Harian' : '' })}>
              <SelectTrigger className={trigger}><SelectValue placeholder="Pilih" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Nilai Harian">Nilai Harian</SelectItem>
                <SelectItem value="Nilai Ujian">Nilai Ujian</SelectItem>
              </SelectContent>
            </Select>
          )}
        </Field>

        <Field label={isHarianKategori ? 'Jenis' : 'Jenis Ujian'} width="w-[142px]">
          {modeLihat ? (
            <Input value="Harian & Ujian" disabled className={`${input} bg-white/70 font-semibold text-slate-500`} title="Mode Lihat Nilai: Nilai Harian & Ujian" />
          ) : isHarianKategori ? (
            <Input value="Harian (per BAB)" disabled className={`${input} bg-white/70 text-slate-500`} />
          ) : (
            <Select value={kelasFormData.jenis_penilaian} onValueChange={(v) => setKelasFormData({ ...kelasFormData, jenis_penilaian: v })}>
              <SelectTrigger className={trigger}><SelectValue placeholder="Pilih" /></SelectTrigger>
              <SelectContent>
                {['PTS', 'PAS', 'US', 'UP'].map(j => <SelectItem key={j} value={j}>{j === 'US' ? 'US (Ujian Sekolah)' : j === 'UP' ? 'UP (Ujian Praktik)' : j}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </Field>

        <Field label="Semester" width="w-[118px]">
          <Select value={kelasFormData.semester} onValueChange={(v) => setKelasFormData({ ...kelasFormData, semester: v })}>
            <SelectTrigger className={trigger} title={semesterTerkunci ? `Semester ${semesterTerkunci} belum aktif` : 'Semester aktif'}>
              <SelectValue placeholder="Pilih" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Ganjil" disabled={semesterTerkunci === 'Ganjil'}>Ganjil{semesterTerkunci === 'Ganjil' ? ' (belum aktif)' : ''}</SelectItem>
              <SelectItem value="Genap" disabled={semesterTerkunci === 'Genap'}>Genap{semesterTerkunci === 'Genap' ? ' (belum aktif)' : ''}</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <Field label="Tahun Ajaran" width="w-[110px]">
          <Select value={kelasFormData.tahun_ajaran} onValueChange={(v) => setKelasFormData({ ...kelasFormData, tahun_ajaran: v })}>
            <SelectTrigger className={trigger}><SelectValue placeholder="Pilih" /></SelectTrigger>
            <SelectContent>{opsiTahun.map(ta => <SelectItem key={ta} value={ta}>{ta}</SelectItem>)}</SelectContent>
          </Select>
        </Field>

        <Field label="KKM" width="w-[64px]">
          <Input type="number" value={kkmPts} disabled className={`${input} bg-white/70 text-center font-semibold text-slate-600`} />
        </Field>

        <Field label="Nama Guru" width="w-[170px]">
          <Input value={kelasFormData.nama_guru} disabled placeholder="Otomatis" className={`${input} bg-white/70 text-slate-500`} />
        </Field>
      </div>
    </div>
  );
}