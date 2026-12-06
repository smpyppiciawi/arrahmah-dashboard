import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { CalendarRange, Loader2, Save } from 'lucide-react';
import { NAMA_BULAN, ambilRentangSemester, labelRentang, semesterAktifSekarang } from '@/lib/semesterAktif';

const BulanSelect = ({ value, onChange, disabled }) => (
  <Select value={String(value)} onValueChange={(v) => onChange(Number(v))} disabled={disabled}>
    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
    <SelectContent>
      {NAMA_BULAN.map((nama, i) => <SelectItem key={nama} value={String(i + 1)}>{nama}</SelectItem>)}
    </SelectContent>
  </Select>
);

/**
 * Pengaturan rentang bulan Semester Ganjil & Genap pada kartu Tahun Pelajaran Aktif.
 * Rentang ini dipakai sistem untuk menentukan semester aktif secara otomatis.
 */
export default function RentangSemesterFields({ pengaturan, isAdmin }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const awal = ambilRentangSemester(pengaturan);

  const [form, setForm] = useState({
    semester_ganjil_mulai: awal.ganjil.mulai,
    semester_ganjil_selesai: awal.ganjil.selesai,
    semester_genap_mulai: awal.genap.mulai,
    semester_genap_selesai: awal.genap.selesai,
  });

  const semesterAktif = semesterAktifSekarang({ ...pengaturan, ...form });
  const rentangAktif = semesterAktif === 'Ganjil'
    ? { mulai: form.semester_ganjil_mulai, selesai: form.semester_ganjil_selesai }
    : { mulai: form.semester_genap_mulai, selesai: form.semester_genap_selesai };
  const samaRentang = form.semester_ganjil_mulai === form.semester_genap_mulai
    && form.semester_ganjil_selesai === form.semester_genap_selesai;
  const berubah = form.semester_ganjil_mulai !== awal.ganjil.mulai
    || form.semester_ganjil_selesai !== awal.ganjil.selesai
    || form.semester_genap_mulai !== awal.genap.mulai
    || form.semester_genap_selesai !== awal.genap.selesai;

  const simpan = useMutation({
    mutationFn: async () => {
      const data = {
        semester_ganjil_mulai: Number(form.semester_ganjil_mulai),
        semester_ganjil_selesai: Number(form.semester_ganjil_selesai),
        semester_genap_mulai: Number(form.semester_genap_mulai),
        semester_genap_selesai: Number(form.semester_genap_selesai),
      };
      if (pengaturan?.id) return base44.entities.PengaturanAplikasi.update(pengaturan.id, data);
      return base44.entities.PengaturanAplikasi.create({ tahun_ajaran_aktif: pengaturan?.tahun_ajaran_aktif || '', ...data });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pengaturan-aplikasi'] });
      toast({ title: 'Berhasil', description: 'Rentang bulan semester berhasil disimpan.' });
    },
    onError: () => toast({ title: 'Gagal', description: 'Gagal menyimpan rentang bulan semester.', variant: 'destructive' }),
  });

  return (
    <div className="space-y-3 border-t border-slate-100 pt-4">
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <CalendarRange className="w-4 h-4 text-indigo-500" /> Rentang Bulan Semester
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          Semester ditentukan otomatis dari bulan berjalan. Sesuaikan bila ada perubahan kurikulum.
        </p>
      </div>

      <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
        Semester aktif saat ini: <span className="font-semibold text-slate-800">{semesterAktif}</span>
        <span className="text-slate-400"> ({labelRentang(rentangAktif)})</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Semester Ganjil</p>
          <div className="flex items-center gap-2">
            <BulanSelect value={form.semester_ganjil_mulai} disabled={!isAdmin}
              onChange={(v) => setForm(prev => ({ ...prev, semester_ganjil_mulai: v }))} />
            <span className="text-xs text-slate-400">s/d</span>
            <BulanSelect value={form.semester_ganjil_selesai} disabled={!isAdmin}
              onChange={(v) => setForm(prev => ({ ...prev, semester_ganjil_selesai: v }))} />
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Semester Genap</p>
          <div className="flex items-center gap-2">
            <BulanSelect value={form.semester_genap_mulai} disabled={!isAdmin}
              onChange={(v) => setForm(prev => ({ ...prev, semester_genap_mulai: v }))} />
            <span className="text-xs text-slate-400">s/d</span>
            <BulanSelect value={form.semester_genap_selesai} disabled={!isAdmin}
              onChange={(v) => setForm(prev => ({ ...prev, semester_genap_selesai: v }))} />
          </div>
        </div>
      </div>

      {samaRentang && (
        <p className="text-xs font-medium text-red-600">Rentang Ganjil dan Genap tidak boleh sama.</p>
      )}

      {isAdmin && (
        <Button
          onClick={() => simpan.mutate()}
          disabled={simpan.isPending || !berubah || samaRentang}
          className="gap-2"
        >
          {simpan.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Simpan Rentang Semester
        </Button>
      )}
    </div>
  );
}