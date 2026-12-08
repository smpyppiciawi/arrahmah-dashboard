import React, { useState } from 'react';
import { Lock, Wand2 } from 'lucide-react';
import { validasiKonversi } from '@/lib/nilaiKonversi';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const FIELD = [
  { key: 'asliMin', label: 'Nilai Asli Terendah', ph: '10', otomatis: true },
  { key: 'asliMax', label: 'Nilai Asli Tertinggi', ph: '88', otomatis: true },
  { key: 'targetMin', label: 'Nilai Tujuan Terendah', ph: '75' },
  { key: 'targetMax', label: 'Nilai Tujuan Tertinggi', ph: '88' },
];

/**
 * Kontrol rentang konversi nilai — sebaris dengan judul Daftar Siswa.
 * Nilai Asli Terendah/Tertinggi terisi OTOMATIS dari seluruh nilai terisi pada tingkat
 * yang sama (termasuk yang sedang diketik) sehingga tidak diisi manual; guru hanya
 * mengisi rentang tujuan. Setelan ini dipakai bersama semua rombel setingkat.
 */
export default function KonversiRentangBar({
  konversi, onChange, labelKombinasi = 'kategori nilai ini', rentangAsli, tingkat,
}) {
  const [konfirmasi, setKonfirmasi] = useState(false);
  const set = (patch) => onChange({ ...konversi, ...patch });
  const pesan = validasiKonversi(konversi);
  const jumlah = rentangAsli?.jumlah || 0;

  return (
    <div className="flex flex-wrap items-end gap-2">
      {FIELD.map((f) => (
        <label key={f.key} className="flex flex-col gap-1">
          <span className="flex items-center gap-1 text-[9px] font-semibold text-slate-500">
            {f.label}
            {f.otomatis && <Wand2 className="h-2.5 w-2.5 text-blue-500" />}
          </span>
          <input
            type="number"
            inputMode="decimal"
            placeholder={f.ph}
            value={konversi[f.key] ?? ''}
            readOnly={!!f.otomatis}
            disabled={!konversi.aktif}
            title={
              !konversi.aktif
                ? 'Aktifkan konversi nilai untuk mengisi rentang'
                : f.otomatis
                  ? 'Terisi otomatis dari nilai terisi pada tingkat ini'
                  : undefined
            }
            onChange={(e) => { if (!f.otomatis) set({ [f.key]: e.target.value }); }}
            className={`h-8 w-[92px] rounded-[7px] border px-2 text-right text-xs font-semibold tabular-nums shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/35 disabled:cursor-not-allowed lg:w-[118px] xl:w-[132px] ${
              !konversi.aktif
                ? 'border-slate-200 bg-slate-100 text-slate-400'
                : f.otomatis
                  ? 'cursor-default border-blue-200 bg-blue-50/60 text-blue-800'
                  : `bg-white text-slate-700 ${pesan ? 'border-red-300' : 'border-slate-300'}`
            }`}
          />
        </label>
      ))}
      <button
        type="button"
        onClick={() => setKonfirmasi(true)}
        className={`h-8 flex-none rounded-[7px] border px-3 text-[11px] font-bold transition-all duration-200 active:translate-y-px ${
          konversi.aktif
            ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
            : 'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:shadow-sm'
        }`}
      >
        <span className="inline-flex items-center gap-1">
          {!konversi.aktif && <Lock className="h-3 w-3" />}
          {konversi.aktif ? 'Aktif' : 'Nonaktif'}
        </span>
      </button>

      {konversi.aktif && (
        <p className="basis-full text-[10px] leading-snug text-slate-500">
          Rentang asli dihitung otomatis dari <strong className="tabular-nums">{jumlah}</strong> nilai terisi
          {tingkat ? ` di tingkat ${tingkat}` : ''} dan ikut berubah saat ada nilai lebih rendah/tinggi, termasuk
          yang belum disimpan. Setelan ini berlaku untuk semua rombel setingkat.
        </p>
      )}

      <AlertDialog open={konfirmasi} onOpenChange={setKonfirmasi}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {konversi.aktif ? 'Nonaktifkan konversi nilai?' : 'Aktifkan konversi nilai?'}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-slate-600">
                {konversi.aktif ? (
                  <p>
                    Rerata pada <strong>{labelKombinasi}</strong> kembali memakai <strong>nilai asli</strong> guru.
                    Nilai Akhir di Pengelolaan dan Buku Induk ikut memakai nilai asli tersebut.
                  </p>
                ) : (
                  <p>
                    Rerata pada <strong>{labelKombinasi}</strong> memakai <strong>hasil konversi</strong>.
                    Rerata konversi itulah yang menjadi hitungan Nilai Akhir di Pengelolaan dan bermuara
                    pada nilai di Buku Induk.
                  </p>
                )}
                <p>
                  Konversi berlaku <strong>hanya untuk {labelKombinasi}</strong> — kategori nilai dan jenis
                  ujian lain tetap memakai nilai asli sampai diaktifkan sendiri. Setelan yang sama otomatis
                  dipakai <strong>semua rombel setingkat</strong>. Nilai asli pada kolom Nilai tidak berubah.
                  Klik <strong>Simpan Nilai</strong> setelah ini.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => set({ aktif: !konversi.aktif })}>
              {konversi.aktif ? 'Ya, nonaktifkan' : 'Ya, aktifkan'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}