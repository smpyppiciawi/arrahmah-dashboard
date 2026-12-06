import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { BarChart3, Check, Info, Loader2, Save, Scale, Smartphone } from 'lucide-react';

const MODES = [
  {
    value: 'Nilai',
    label: 'Mode Nilai',
    desc: 'Nominal nilai tampil apa adanya sesuai input Guru (tampilan yang berlaku saat ini).',
    icon: BarChart3,
  },
  {
    value: 'Kriteria',
    label: 'Mode Kriteria',
    desc: 'Hanya tampil Tuntas / Belum Tuntas. Angka nilai disembunyikan dari akun siswa & orang tua.',
    icon: Scale,
  },
];

export default function ModeNilaiSiswaCard({ pengaturan, isAdmin }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const aktif = pengaturan?.mode_nilai_siswa === 'Kriteria' ? 'Kriteria' : 'Nilai';

  const [draft, setDraft] = useState(aktif);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    setDraft(aktif);
  }, [aktif]);

  const simpan = useMutation({
    mutationFn: (mode) =>
      pengaturan?.id
        ? base44.entities.PengaturanAplikasi.update(pengaturan.id, { mode_nilai_siswa: mode })
        : base44.entities.PengaturanAplikasi.create({
            tahun_ajaran_aktif: pengaturan?.tahun_ajaran_aktif || '',
            mode_nilai_siswa: mode,
          }),
    onSuccess: (_d, mode) => {
      queryClient.invalidateQueries({ queryKey: ['pengaturan-aplikasi'] });
      setShowConfirm(false);
      toast({
        title: 'Mode nilai tersimpan',
        description:
          mode === 'Kriteria'
            ? 'Akun siswa & orang tua kini hanya melihat kriteria Tuntas / Belum Tuntas.'
            : 'Akun siswa & orang tua kembali melihat nominal nilai.',
      });
    },
    onError: () => {
      setShowConfirm(false);
      toast({ title: 'Gagal menyimpan', description: 'Coba lagi.', variant: 'destructive' });
    },
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between gap-2 text-base">
          <span className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-indigo-500" />
            Mode Nilai Akun Siswa
          </span>
          <Badge variant="outline" className="text-[11px] font-medium text-slate-500">
            Aktif: {aktif}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-500">
          Tentukan bagaimana nilai dilaporkan kepada orang tua/wali melalui menu Nilai pada Akun Siswa.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          {MODES.map((m) => {
            const Icon = m.icon;
            const selected = draft === m.value;
            return (
              <button
                key={m.value}
                type="button"
                disabled={!isAdmin || simpan.isPending}
                onClick={() => setDraft(m.value)}
                className={`relative rounded-xl border p-3.5 text-left transition-all ${
                  selected
                    ? 'border-indigo-400 bg-indigo-50/70 ring-1 ring-indigo-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                } ${!isAdmin ? 'cursor-default' : ''}`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      selected ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                      {m.label}
                      {aktif === m.value && (
                        <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                          dipakai
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{m.desc}</p>
                  </div>
                </div>
                {selected && (
                  <span className="absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-500 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <p>
            Rata-rata nilai jenjang serta hitungan Tuntas, Belum Tuntas, dan Total Nilai tetap ditampilkan sebagai angka pada kedua mode.
            Penetapan mode ini berlaku untuk seluruh siswa dan sebaiknya berdasarkan kesepakatan Dewan Guru dan Kepala Sekolah.
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {draft === aktif ? 'Belum ada perubahan.' : `Mode akan diubah ke ${draft}.`}
            </p>
            <Button
              onClick={() => setShowConfirm(true)}
              disabled={draft === aktif || simpan.isPending}
              className="gap-2"
            >
              {simpan.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Simpan Mode
            </Button>
          </div>
        )}
      </CardContent>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ubah Mode Nilai Akun Siswa?</AlertDialogTitle>
            <AlertDialogDescription>
              Menu Nilai pada seluruh Akun Siswa akan beralih ke <strong>{draft === 'Kriteria' ? 'Mode Kriteria' : 'Mode Nilai'}</strong>.
              <br /><br />
              {draft === 'Kriteria'
                ? 'Orang tua/wali hanya melihat kriteria Tuntas / Belum Tuntas pada rincian mata pelajaran, tanpa angka nilai.'
                : 'Orang tua/wali kembali melihat nominal nilai pada rincian mata pelajaran.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDraft(aktif)}>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-indigo-600 hover:bg-indigo-700" onClick={() => simpan.mutate(draft)}>
              Ya, Simpan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}