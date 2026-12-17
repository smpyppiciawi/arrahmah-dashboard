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
import { Database, Loader2, Search, ArrowRightLeft, Trash2, ShieldCheck, AlertTriangle, CheckCircle2 } from 'lucide-react';

const pesanError = (err) => err?.response?.data?.error || err?.message || 'Terjadi kesalahan pada server';

const TONE = {
  emerald: 'text-emerald-700',
  indigo: 'text-indigo-700',
  blue: 'text-blue-700',
  amber: 'text-amber-700',
  slate: 'text-slate-700',
};

const Stat = ({ label, value, tone = 'slate' }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
    <p className="text-[11px] font-medium text-slate-500">{label}</p>
    <p className={`text-lg font-bold leading-tight ${TONE[tone] || TONE.slate}`}>{value}</p>
  </div>
);

/**
 * Menetapkan SPMBPendaftar + SPMBWawancara + SPMBPembayaran sebagai satu-satunya
 * database SPMB aktif. Database lama (SiswaSPMB) dilengkapi dulu ke field kosong,
 * diverifikasi, lalu record lamanya dihapus. Aman diulang, tanpa duplikat.
 */
export default function MigrasiDatabaseSpmbCard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [data, setData] = useState(null);
  const [memeriksa, setMemeriksa] = useState(false);
  const [memigrasi, setMemigrasi] = useState(false);
  const [menghapus, setMenghapus] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);

  const jalankan = async (mode) => {
    if (mode === 'audit') setMemeriksa(true);
    if (mode === 'migrasi') setMemigrasi(true);
    if (mode === 'hapus') setMenghapus(true);
    try {
      const res = await base44.functions.invoke('migrasiSpmbEntitas', { mode });
      const d = res?.data || {};
      if (d.error) throw new Error(d.error);
      setData(d);
      queryClient.invalidateQueries({ queryKey: ['SiswaSPMB'] });
      queryClient.invalidateQueries({ queryKey: ['spmb-pendaftar'] });
      queryClient.invalidateQueries({ queryKey: ['pengaturan-aplikasi'] });
      if (mode === 'migrasi') {
        toast({
          title: 'Migrasi selesai',
          description: `${d.hasil?.field_diisi || 0} field dilengkapi, ${d.hasil?.pembayaran_dibuat || 0} pembayaran dan ${d.hasil?.wawancara_dibuat || 0} wawancara dipindahkan.`,
        });
      }
      if (mode === 'hapus') {
        toast({
          title: 'Database lama dibersihkan',
          description: `${d.dihapus} record lama dihapus. Database aktif: ${d.sesudah?.total_aktif} pendaftar.`,
        });
      }
    } catch (err) {
      toast({
        title: mode === 'hapus' ? 'Gagal menghapus' : mode === 'migrasi' ? 'Gagal memigrasikan' : 'Gagal memeriksa',
        description: pesanError(err),
        variant: 'destructive',
      });
    } finally {
      setMemeriksa(false);
      setMemigrasi(false);
      setMenghapus(false);
      setKonfirmasi(false);
    }
  };

  const laporan = data;
  const sudahBersih = laporan?.sudah_bersih === true;
  const siapHapus = laporan?.siap_hapus === true;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Database className="w-5 h-5 text-rose-500" />
          Database SPMB Tunggal
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-600">
          Pendaftar, wawancara, dan pembayaran SPMB disimpan pada satu database aktif: Pendaftar SPMB.
          Data lama hanya dipakai untuk melengkapi isian yang masih kosong, lalu record lamanya dihapus
          setelah audit lulus. Data yang sudah terisi pada database aktif tidak pernah ditimpa.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => jalankan('audit')} disabled={memeriksa || memigrasi || menghapus} className="gap-2">
            {memeriksa ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {laporan ? 'Periksa Ulang' : '1. Periksa Audit'}
          </Button>
          <Button
            className="gap-2 bg-indigo-600 hover:bg-indigo-700"
            onClick={() => jalankan('migrasi')}
            disabled={!laporan || sudahBersih || memigrasi || memeriksa || menghapus}
          >
            {memigrasi ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />}
            2. Gabungkan Data Kosong
          </Button>
          <Button
            variant="destructive"
            className="gap-2"
            onClick={() => setKonfirmasi(true)}
            disabled={!siapHapus || sudahBersih || menghapus || memeriksa || memigrasi}
          >
            {menghapus ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            3. Hapus Database Lama
          </Button>
        </div>

        {sudahBersih && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-600" />
            <p className="text-sm text-emerald-800">
              Database lama sudah kosong. Seluruh data SPMB kini hanya berada pada satu database aktif
              ({laporan.total_aktif} pendaftar).
            </p>
          </div>
        )}

        {laporan && !sudahBersih && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Stat label="Record database lama" value={laporan.total_lama} tone="amber" />
              <Stat label="Database aktif" value={laporan.total_aktif} tone="indigo" />
              <Stat label="Cocok" value={laporan.cocok} tone="emerald" />
              <Stat label="Field akan dilengkapi" value={laporan.field_diisi} tone="blue" />
              <Stat label="Pembayaran baru" value={laporan.pembayaran_dibuat} tone="slate" />
              <Stat label="Tidak cocok" value={laporan.tidak_cocok} tone={laporan.tidak_cocok > 0 ? 'amber' : 'slate'} />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {siapHapus ? (
                <Badge className="border-emerald-200 bg-emerald-100 text-emerald-700">
                  <ShieldCheck className="w-3 h-3 mr-1" /> Audit lulus — siap dihapus
                </Badge>
              ) : (
                <Badge className="border-amber-200 bg-amber-100 text-amber-800">
                  <AlertTriangle className="w-3 h-3 mr-1" /> Perlu pemeriksaan sebelum dihapus
                </Badge>
              )}
              {laporan.nilai_tak_terekonstruksi > 0 && (
                <Badge variant="outline">Nilai belum terekonstruksi: {laporan.nilai_tak_terekonstruksi}</Badge>
              )}
            </div>

            {laporan.alasan_tidak_siap?.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-800">Penghapusan ditahan</p>
                <ul className="mt-1 list-disc pl-4 text-xs text-amber-700">
                  {laporan.alasan_tidak_siap.map((a) => <li key={a}>{a}</li>)}
                </ul>
              </div>
            )}

            {laporan.konflik?.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-sm font-semibold text-slate-700">Catatan audit</p>
                <ul className="mt-1 space-y-1 text-xs text-slate-600">
                  {laporan.konflik.map((k) => (
                    <li key={k.jenis}>
                      <span className="font-semibold">{k.jenis} ({k.jumlah}):</span> {k.contoh}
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
            <AlertDialogTitle>Hapus record database SPMB lama?</AlertDialogTitle>
            <AlertDialogDescription>
              Seluruh isian yang kosong sudah dilengkapi ke database aktif. Setelah dihapus,
              SPMB hanya memiliki satu database. Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={menghapus}>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => jalankan('hapus')}
              disabled={menghapus}
              className="bg-rose-600 hover:bg-rose-700"
            >
              {menghapus ? 'Menghapus…' : 'Ya, hapus'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}