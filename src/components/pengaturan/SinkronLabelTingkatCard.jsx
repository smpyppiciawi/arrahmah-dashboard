import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ListOrdered, Loader2, ShieldCheck, AlertTriangle, RefreshCw } from 'lucide-react';

const pesanError = (err) => err?.response?.data?.error || err?.message || 'Terjadi kesalahan pada server';

const MODE_OPTIONS = [
  { value: 'otomatis', label: 'Otomatis per tingkat' },
  { value: 'tambah', label: 'Tambah kolom yang belum ada' },
  { value: 'lengkap', label: 'Lengkap (tambah + samakan nama & urutan)' },
  { value: 'urutan', label: 'Urutan saja' },
];

const Stat = ({ label, value, tone = 'text-slate-700' }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
    <p className="text-[11px] font-medium text-slate-500">{label}</p>
    <p className={`text-lg font-bold leading-tight ${tone}`}>{value}</p>
  </div>
);

const Field = ({ label, children }) => (
  <label className="block space-y-1">
    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
    {children}
  </label>
);

/**
 * Sinkronisasi kolom (label) & urutan Nilai Harian antar rombel setingkat.
 * Acuan = rombel A. Berlaku untuk semua rombel pada tingkat tersebut, berapa pun
 * jumlahnya, termasuk rombel yang belum punya kolom sama sekali. Angka nilai tidak
 * pernah dibuat, diubah, atau dihapus.
 */
export default function SinkronLabelTingkatCard({ tahunAjaranAktif }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tingkat, setTingkat] = useState('semua');
  const [mapel, setMapel] = useState('semua');
  const [semester, setSemester] = useState('Ganjil');
  const [tahunAjaran, setTahunAjaran] = useState(tahunAjaranAktif || '');
  const [mode, setMode] = useState('otomatis');
  const [data, setData] = useState(null);
  const [memeriksa, setMemeriksa] = useState(false);
  const [menerapkan, setMenerapkan] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);

  const { data: mapelList = [] } = useQuery({
    queryKey: ['mapel-list'],
    queryFn: () => base44.entities.Mapel.list('nama'),
  });

  useEffect(() => {
    if (tahunAjaranAktif && !tahunAjaran) setTahunAjaran(tahunAjaranAktif);
  }, [tahunAjaranAktif]);

  // Pratinjau lama tidak boleh dipakai untuk setelan yang berbeda
  useEffect(() => { setData(null); }, [tingkat, mapel, semester, tahunAjaran, mode]);

  const susunBody = (terapkan) => {
    const body = { semester, tahun_ajaran: tahunAjaran, terapkan, ringkas: true };
    if (tingkat !== 'semua') body.tingkat = [tingkat];
    if (mapel !== 'semua') body.mapel = [mapel];
    if (mode !== 'otomatis') {
      const daftarTingkat = tingkat === 'semua' ? ['7', '8', '9'] : [tingkat];
      body.mode = daftarTingkat.reduce((acc, t) => ({ ...acc, [t]: mode }), {});
    }
    return body;
  };

  const jalankan = async (terapkan) => {
    if (terapkan) setMenerapkan(true); else setMemeriksa(true);
    try {
      const res = await base44.functions.invoke('sinkronLabelTingkat', susunBody(terapkan));
      if (res?.data?.error) throw new Error(res.data.error);
      setData(res.data);
      if (terapkan) {
        queryClient.invalidateQueries({ queryKey: ['label-harian'] });
        queryClient.invalidateQueries({ queryKey: ['nilai-kelas-input'] });
        queryClient.invalidateQueries({ queryKey: ['nilai'] });
        toast({
          title: 'Sinkronisasi selesai',
          description: `${res.data.ringkasan.label_dibuat} kolom ditambahkan, ${res.data.ringkasan.urutan_diubah} urutan disesuaikan.`,
        });
      }
    } catch (err) {
      toast({ title: terapkan ? 'Gagal menyinkronkan' : 'Gagal memeriksa data', description: pesanError(err), variant: 'destructive' });
    } finally {
      if (terapkan) setMenerapkan(false); else setMemeriksa(false);
      setKonfirmasi(false);
    }
  };

  const ringkas = data?.ringkasan;
  const kombinasiBerubah = (data?.per_kombinasi || []).filter((k) => k.ada_perubahan);
  const adaKerja = ringkas && (ringkas.label_akan_dibuat > 0 || ringkas.urutan_akan_diubah > 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <ListOrdered className="w-5 h-5 text-indigo-500" />
          Sinkronisasi Kolom Nilai Harian Setingkat
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-600">
          Menyamakan kolom (label) dan urutan Nilai Harian seluruh rombel pada tingkat yang sama dengan
          rombel A sebagai acuan, berapa pun jumlah rombel setingkatnya — termasuk rombel yang belum
          punya kolom sama sekali. Hanya kolom dan urutannya yang disesuaikan; angka nilai tidak dibuat,
          tidak diubah, dan tidak dihapus. Label yang ejaannya berbeda hanya ditandai untuk ditinjau.
        </p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Tingkat">
            <Select value={tingkat} onValueChange={setTingkat}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua tingkat</SelectItem>
                <SelectItem value="7">Tingkat 7</SelectItem>
                <SelectItem value="8">Tingkat 8</SelectItem>
                <SelectItem value="9">Tingkat 9</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Mata Pelajaran">
            <Select value={mapel} onValueChange={setMapel}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua mapel</SelectItem>
                {mapelList.map((m) => (
                  <SelectItem key={m.id} value={m.nama}>{m.nama}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Mode">
            <Select value={mode} onValueChange={setMode}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MODE_OPTIONS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Semester">
            <Select value={semester} onValueChange={setSemester}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Ganjil">Ganjil</SelectItem>
                <SelectItem value="Genap">Genap</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Tahun Ajaran">
            <Input value={tahunAjaran} onChange={(e) => setTahunAjaran(e.target.value)} placeholder="2026/2027" />
          </Field>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => jalankan(false)} disabled={memeriksa || menerapkan || !tahunAjaran} className="gap-2">
            {memeriksa ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {data ? 'Periksa Ulang' : 'Periksa Dampak'}
          </Button>
          <Button
            className="gap-2 bg-indigo-600 hover:bg-indigo-700"
            onClick={() => setKonfirmasi(true)}
            disabled={!adaKerja || menerapkan || memeriksa}
          >
            {menerapkan ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            Terapkan Sinkronisasi
          </Button>
        </div>

        {data && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Kolom akan dibuat" value={ringkas.label_akan_dibuat} tone="text-indigo-700" />
              <Stat label="Urutan disesuaikan" value={ringkas.urutan_akan_diubah} tone="text-blue-700" />
              <Stat label="Nama diganti" value={ringkas.nama_akan_diganti} tone="text-slate-700" />
              <Stat
                label="Nilai harian"
                value={data.verifikasi.nilai_harian_berangka_sesudah}
                tone={data.verifikasi.nilai_utuh ? 'text-emerald-700' : 'text-red-700'}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant="outline">Semester {data.semester}</Badge>
              <Badge variant="outline">TA {data.tahun_ajaran}</Badge>
              <Badge variant="outline">{data.ringkasan.kombinasi} kombinasi tingkat + mapel</Badge>
              {data.mode === 'terapkan' && (
                <Badge className="border-emerald-200 bg-emerald-100 text-emerald-700">
                  {ringkas.label_dibuat} kolom dibuat • {ringkas.urutan_diubah} urutan disesuaikan
                </Badge>
              )}
            </div>

            {kombinasiBerubah.length > 0 && (
              <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-2 font-semibold">Tingkat</th>
                      <th className="px-2.5 py-2 font-semibold">Mapel</th>
                      <th className="px-2.5 py-2 font-semibold">Rombel</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Kolom</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Baru</th>
                      <th className="px-2.5 py-2 text-right font-semibold">Urutan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kombinasiBerubah.flatMap((k) => (
                      k.rombel.length === 0
                        ? [(
                          <tr key={`${k.tingkat}|${k.mapel}`} className="border-t border-slate-100">
                            <td className="px-2.5 py-1.5 font-semibold text-slate-700">{k.tingkat}</td>
                            <td className="px-2.5 py-1.5 text-slate-600">{k.mapel}</td>
                            <td className="px-2.5 py-1.5 text-slate-400" colSpan={4}>Acuan {k.acuan} ({k.jumlah_kolom_acuan} kolom)</td>
                          </tr>
                        )]
                        : k.rombel.map((r) => (
                          <tr key={`${k.tingkat}|${k.mapel}|${r.kelas}`} className="border-t border-slate-100">
                            <td className="px-2.5 py-1.5 font-semibold text-slate-700">{k.tingkat}</td>
                            <td className="px-2.5 py-1.5 text-slate-600">{k.mapel}</td>
                            <td className="px-2.5 py-1.5 text-slate-600">{r.kelas}</td>
                            <td className="px-2.5 py-1.5 text-right text-slate-700">{r.jumlah_label}</td>
                            <td className="px-2.5 py-1.5 text-right font-semibold text-indigo-600">{r.label_baru}</td>
                            <td className="px-2.5 py-1.5 text-right text-slate-700">{r.urutan_diubah}</td>
                          </tr>
                        ))
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {data.tinjauan?.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-800">
                  <AlertTriangle className="w-4 h-4" /> Perlu ditinjau manual
                </p>
                <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto text-xs text-amber-700">
                  {data.tinjauan.map((t, i) => (
                    <li key={`${t.tingkat}|${t.mapel}|${t.rombel}|${i}`}>
                      <span className="font-semibold">{t.tingkat} {t.mapel} • {t.rombel}:</span> {t.jenis}
                      {t.contoh ? ` — ${t.contoh}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>

      <AlertDialog open={konfirmasi} onOpenChange={setKonfirmasi}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Terapkan sinkronisasi kolom?</AlertDialogTitle>
            <AlertDialogDescription>
              Sistem akan menambah {ringkas?.label_akan_dibuat ?? 0} kolom dan menyesuaikan
              {' '}{ringkas?.urutan_akan_diubah ?? 0} urutan pada semester {data?.semester} TA {data?.tahun_ajaran}.
              Angka nilai tidak dibuat, diubah, maupun dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction className="bg-indigo-600 hover:bg-indigo-700" onClick={() => jalankan(true)}>
              Ya, Sinkronkan Sekarang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}