import React, { useState } from 'react';
import { Lock, Wand2, Check, X, Power } from 'lucide-react';
import { validasiKonversi } from '@/lib/nilaiKonversi';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const INPUT = 'h-8 w-[92px] rounded-[7px] border px-2 text-right text-xs font-semibold tabular-nums shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/35 lg:w-[118px] xl:w-[132px]';

/**
 * Kontrol rentang konversi nilai — sebaris dengan judul Daftar Siswa.
 * Nilai Asli Terendah/Tertinggi selalu OTOMATIS dari seluruh nilai terisi satu tingkat.
 * Saat belum aktif, guru mengaktifkan lewat popup rincian rombel.
 * Saat sudah aktif, rentang tujuan TERKUNCI: klik kolomnya untuk membuka kunci,
 * lalu tombol Simpan muncul dan mengunci kembali setelah disimpan.
 */
export default function KonversiRentangBar({
  konversi, rentangAsli, tingkat, labelKombinasi,
  onAktifkan, onSimpanTarget, onNonaktifkan, menyimpan = false,
}) {
  const [terbuka, setTerbuka] = useState(false);
  const [draft, setDraft] = useState({ targetMin: '', targetMax: '' });
  const [konfirmasi, setKonfirmasi] = useState(false);

  const aktif = !!konversi?.aktif;
  const jumlah = rentangAsli?.jumlah || 0;
  const pesanDraft = validasiKonversi({
    aktif: true,
    asliMin: konversi?.asliMin ?? '',
    asliMax: konversi?.asliMax ?? '',
    targetMin: draft.targetMin,
    targetMax: draft.targetMax,
  });

  const buka = () => {
    setDraft({ targetMin: konversi?.targetMin ?? '', targetMax: konversi?.targetMax ?? '' });
    setTerbuka(true);
  };

  const simpan = async () => {
    if (pesanDraft) return;
    const ok = await onSimpanTarget({ targetMin: draft.targetMin, targetMax: draft.targetMax });
    if (ok) setTerbuka(false);
  };

  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1">
        <span className="flex items-center gap-1 text-[9px] font-semibold text-slate-500">
          Nilai Asli Terendah <Wand2 className="h-2.5 w-2.5 text-blue-500" />
        </span>
        <input
          type="number" readOnly placeholder="–"
          value={konversi?.asliMin ?? ''}
          title="Terisi otomatis dari seluruh nilai terisi pada tingkat ini"
          className={`${INPUT} cursor-default border-blue-200 bg-blue-50/60 text-blue-800`}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="flex items-center gap-1 text-[9px] font-semibold text-slate-500">
          Nilai Asli Tertinggi <Wand2 className="h-2.5 w-2.5 text-blue-500" />
        </span>
        <input
          type="number" readOnly placeholder="–"
          value={konversi?.asliMax ?? ''}
          title="Terisi otomatis dari seluruh nilai terisi pada tingkat ini"
          className={`${INPUT} cursor-default border-blue-200 bg-blue-50/60 text-blue-800`}
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="flex items-center gap-1 text-[9px] font-semibold text-slate-500">
          Nilai Tujuan Terendah
          {aktif && !terbuka && <Lock className="h-2.5 w-2.5 text-slate-400" />}
        </span>
        <input
          type="number" inputMode="decimal" placeholder="75"
          value={terbuka ? draft.targetMin : (konversi?.targetMin ?? '')}
          readOnly={!terbuka}
          disabled={!aktif}
          onClick={aktif && !terbuka ? buka : undefined}
          onChange={(e) => setDraft(d => ({ ...d, targetMin: e.target.value }))}
          title={aktif && !terbuka ? 'Klik untuk membuka kunci rentang tujuan' : undefined}
          className={`${INPUT} ${
            !aktif
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              : terbuka
                ? (pesanDraft ? 'border-red-300 bg-white text-slate-700' : 'border-blue-300 bg-white text-slate-700 ring-2 ring-blue-500/20')
                : 'cursor-pointer border-slate-300 bg-slate-50 text-slate-700 hover:bg-white'
          }`}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="flex items-center gap-1 text-[9px] font-semibold text-slate-500">
          Nilai Tujuan Tertinggi
          {aktif && !terbuka && <Lock className="h-2.5 w-2.5 text-slate-400" />}
        </span>
        <input
          type="number" inputMode="decimal" placeholder="88"
          value={terbuka ? draft.targetMax : (konversi?.targetMax ?? '')}
          readOnly={!terbuka}
          disabled={!aktif}
          onClick={aktif && !terbuka ? buka : undefined}
          onChange={(e) => setDraft(d => ({ ...d, targetMax: e.target.value }))}
          title={aktif && !terbuka ? 'Klik untuk membuka kunci rentang tujuan' : undefined}
          className={`${INPUT} ${
            !aktif
              ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
              : terbuka
                ? (pesanDraft ? 'border-red-300 bg-white text-slate-700' : 'border-blue-300 bg-white text-slate-700 ring-2 ring-blue-500/20')
                : 'cursor-pointer border-slate-300 bg-slate-50 text-slate-700 hover:bg-white'
          }`}
        />
      </label>

      {!aktif && (
        <button
          type="button"
          onClick={onAktifkan}
          className="h-8 flex-none rounded-[7px] border border-blue-600 bg-blue-600 px-3 text-[11px] font-bold text-white shadow-sm transition-all duration-200 hover:bg-blue-700 active:translate-y-px"
        >
          <span className="inline-flex items-center gap-1"><Wand2 className="h-3 w-3" /> Aktifkan Konversi</span>
        </button>
      )}

      {aktif && !terbuka && (
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-bold text-blue-700">
            <Lock className="h-3 w-3" /> Terkunci
          </span>
          <button
            type="button"
            onClick={() => setKonfirmasi(true)}
            className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-slate-300 bg-slate-100 px-2 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-200"
            title="Nonaktifkan konversi nilai"
          >
            <Power className="h-3 w-3" />
          </button>
        </div>
      )}

      {aktif && terbuka && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={simpan}
            disabled={!!pesanDraft || menyimpan}
            className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-emerald-600 bg-emerald-600 px-3 text-[11px] font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Check className="h-3 w-3" /> {menyimpan ? 'Menyimpan…' : 'Simpan'}
          </button>
          <button
            type="button"
            onClick={() => setTerbuka(false)}
            disabled={menyimpan}
            className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-100"
            title="Batal"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {aktif && (
        <p className="basis-full text-[10px] leading-snug text-slate-500">
          {terbuka && pesanDraft
            ? <span className="font-medium text-red-600">{pesanDraft}</span>
            : <>Rentang asli dihitung otomatis dari <strong className="tabular-nums">{jumlah}</strong> nilai terisi
              {tingkat ? ` di tingkat ${tingkat}` : ''} dan ikut berubah saat ada nilai lebih rendah/tinggi, termasuk
              yang belum disimpan. Setelan ini berlaku untuk semua rombel setingkat.</>}
        </p>
      )}

      <AlertDialog open={konfirmasi} onOpenChange={setKonfirmasi}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Nonaktifkan konversi nilai?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-slate-600">
                <p>
                  Rerata pada <strong>{labelKombinasi}</strong> kembali memakai <strong>nilai asli</strong> guru.
                  Nilai Akhir di Pengelolaan dan Buku Induk ikut memakai nilai asli tersebut.
                </p>
                <p>
                  Penonaktifan berlaku untuk <strong>semua rombel setingkat</strong>. Nilai asli pada kolom Nilai
                  tidak berubah.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => onNonaktifkan()}>Ya, nonaktifkan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}