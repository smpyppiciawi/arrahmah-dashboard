import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Layers, Loader2, ShieldCheck, AlertTriangle, RefreshCw } from 'lucide-react';

const pesanError = (err) => err?.response?.data?.error || err?.message || 'Terjadi kesalahan pada server';

const TONE_TEXT = {
  emerald: 'text-emerald-700',
  indigo: 'text-indigo-700',
  blue: 'text-blue-700',
  slate: 'text-slate-700',
};

const Stat = ({ label, value, tone = 'slate' }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
    <p className="text-[11px] font-medium text-slate-500">{label}</p>
    <p className={`text-lg font-bold leading-tight ${TONE_TEXT[tone] || TONE_TEXT.slate}`}>{value}</p>
  </div>
);

/**
 * Pemulihan Label Nilai Harian per rombel.
 * Membaca nilai yang sudah berisi angka, lalu membuat label per rombel sesuai ejaan aslinya.
 * Tidak menghapus dan tidak mengubah angka nilai.
 */
export default function PemulihanLabelCard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [data, setData] = useState(null);
  const [memeriksa, setMemeriksa] = useState(false);
  const [menerapkan, setMenerapkan] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);

  const jalankan = async (terapkan) => {
    if (terapkan) setMenerapkan(true); else setMemeriksa(true);
    try {
      const res = await base44.functions.invoke('pulihkanLabelHarian', { terapkan });
      if (res?.data?.error) throw new Error(res.data.error);
      setData(res.data);
      if (terapkan) {
        queryClient.invalidateQueries({ queryKey: ['label-harian'] });
        queryClient.invalidateQueries({ queryKey: ['nilai-kelas-input'] });
        queryClient.invalidateQueries({ queryKey: ['nilai'] });
        toast({
          title: 'Pemulihan selesai',
          description: `${res.data.label_dibuat} label dipulihkan; ${res.data.nilai_dipertahankan} nilai tetap utuh.`,
        });
      }
    } catch (err) {
      toast({ title: terapkan ? 'Gagal memulihkan label' : 'Gagal memeriksa data', description: pesanError(err), variant: 'destructive' });
    } finally {
      if (terapkan) setMenerapkan(false); else setMemeriksa(false);
      setKonfirmasi(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Layers className="w-5 h-5 text-indigo-500" />
          Pemulihan Label Nilai Harian
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-600">
          Label Nilai Harian dipisahkan per rombel berdasarkan nilai yang sudah terisi. Nilai dan ejaan label
          tiap rombel dipertahankan apa adanya, tidak ada nilai yang dihapus atau diubah.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => jalankan(false)} disabled={memeriksa || menerapkan} className="gap-2">
            {memeriksa ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {data ? 'Periksa Ulang' : 'Periksa Dampak'}
          </Button>
          <Button
            className="gap-2 bg-indigo-600 hover:bg-indigo-700"
            onClick={() => setKonfirmasi(true)}
            disabled={!data || menerapkan || memeriksa || data.label_akan_dibuat === 0}
          >
            {menerapkan ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            Terapkan Pemulihan
          </Button>
        </div>

        {data && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Nilai dipertahankan" value={data.nilai_dipertahankan} tone="emerald" />
              <Stat label="Label akan dibuat" value={data.label_akan_dibuat} tone="indigo" />
              <Stat label="Rombel terdampak" value={data.rombel_terdampak} tone="blue" />
              <Stat label="Kombinasi" value={data.kombinasi} tone="slate" />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <Badge variant="outline">{data.label_sudah_ada} label sudah terpisah</Badge>
              <Badge variant="outline">{data.label_lama_tanpa_rombel} label lama bersama (tidak dihapus)</Badge>
              {data.mode === 'terapkan' && (
                <Badge className="border-emerald-200 bg-emerald-100 text-emerald-700">{data.label_dibuat} label dipulihkan</Badge>
              )}
            </div>

            {data.konflik?.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-800">
                  <AlertTriangle className="w-4 h-4" /> Perlu pemeriksaan manual
                </p>
                <ul className="mt-1 space-y-1 text-xs text-amber-700">
                  {data.konflik.map((k) => (
                    <li key={k.jenis}>
                      <span className="font-semibold">{k.jenis}:</span> {k.jumlah}
                      {k.contoh ? ` — ${k.contoh}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {data.per_kombinasi?.length > 0 && (
              <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2 font-semibold">Kelas</th>
                      <th className="px-2.5 py-2 font-semibold">Mapel</th>
                      <th className="px-2.5 py-2 font-semibold">Semester</th>
                      <th className="px-2.5 py-2 font-semibold">TA</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Nilai</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Label</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Baru</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.per_kombinasi.map((r) => (
                      <tr key={`${r.kelas}|${r.mapel}|${r.semester}|${r.tahun_ajaran}`} className="border-t border-slate-100">
                        <td className="px-2.5 py-1.5 font-semibold text-slate-700">{r.kelas}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{r.mapel}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{r.semester}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{r.tahun_ajaran}</td>
                        <td className="px-2.5 py-1.5 text-right text-slate-700">{r.jumlah_nilai}</td>
                        <td className="px-2.5 py-1.5 text-right text-slate-700">{r.jumlah_label}</td>
                        <td className="px-2.5 py-1.5 text-right font-semibold text-indigo-600">{r.label_baru}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </CardContent>

      <AlertDialog open={konfirmasi} onOpenChange={setKonfirmasi}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Terapkan pemulihan label?</AlertDialogTitle>
            <AlertDialogDescription>
              Sistem akan membuat {data?.label_akan_dibuat ?? 0} label per rombel dari nilai yang sudah terisi
              pada {data?.rombel_terdampak ?? 0} rombel. Angka nilai, termasuk nilai yang diinput setelah publikasi,
              tidak diubah dan tidak dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-indigo-600 hover:bg-indigo-700" onClick={() => jalankan(true)}>
              Ya, Pulihkan Sekarang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}