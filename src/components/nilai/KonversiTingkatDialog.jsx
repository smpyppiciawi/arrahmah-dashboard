import React, { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Wand2, Lock, AlertTriangle, Users, Layers, List } from 'lucide-react';
import { nilaiAsliDari, validasiKonversi } from '@/lib/nilaiKonversi';

const fmt = (v) => (typeof v === 'number' && !Number.isNaN(v) ? String(Math.round(v * 100) / 100) : '–');

/**
 * Popup aktivasi Konversi Nilai setingkat.
 * Menampilkan rentang Nilai Asli (otomatis dari seluruh nilai terisi satu tingkat),
 * ringkasan tiap rombel (terisi/jumlah siswa), lalu daftar Nilai Asli seluruh siswa
 * dalam dua tampilan: gabungan semua rombel atau per rombel.
 */
export default function KonversiTingkatDialog({
  open, onOpenChange, konversi, kelasLabels = [], kelasNilaiData = [],
  kelasSatuTingkat = [], siswaList = [], nilaiTingkat = [],
  isHarianKategori, jenisPenilaian, kkmPts = 75, kelasIdAktif,
  tingkat, labelKombinasi = 'nilai ini', onSimpan, menyimpan = false,
}) {
  const [targetMin, setTargetMin] = useState('');
  const [targetMax, setTargetMax] = useState('');
  const [tampilan, setTampilan] = useState('gabungan');
  const [rombelId, setRombelId] = useState('');

  useEffect(() => {
    if (!open) return;
    setTargetMin(konversi?.targetMin ?? '');
    setTargetMax(konversi?.targetMax ?? '');
    setTampilan('gabungan');
    setRombelId(kelasIdAktif || kelasSatuTingkat[0]?.id || '');
  }, [open, konversi?.targetMin, konversi?.targetMax, kelasIdAktif, kelasSatuTingkat]);

  // Kolom = label rombel ini + label yang hanya dimiliki rombel lain setingkat,
  // agar rentang nilai asli satu tingkat tetap terbaca utuh.
  const kolom = useMemo(() => {
    if (!isHarianKategori) return [{ id: 'ujian', kunci: '', label: `Nilai ${jenisPenilaian || 'Ujian'}` }];
    const dasar = kelasLabels.map((k, i) => ({
      id: k.id,
      kunci: String(k.text || '').trim(),
      label: String(k.text || '').trim() || `Nilai ${i + 1}`,
    }));
    const ada = new Set(dasar.map((k) => k.kunci));
    const tambahan = [];
    [...nilaiTingkat]
      .sort((a, b) => new Date(a.created_date || 0).getTime() - new Date(b.created_date || 0).getTime())
      .forEach((rec) => {
        const teks = String(rec.kompetensi_bab || rec.label || '').trim();
        if (!teks || ada.has(teks)) return;
        ada.add(teks);
        tambahan.push({ id: `x:${teks}`, kunci: teks, label: teks });
      });
    return [...dasar, ...tambahan];
  }, [isHarianKategori, kelasLabels, jenisPenilaian, nilaiTingkat]);

  // Gabungan nilai tersimpan satu tingkat + isian yang sedang diketik di kelas ini
  const peta = useMemo(() => {
    const p = new Map();
    nilaiTingkat.forEach((rec) => {
      const asli = nilaiAsliDari(rec);
      if (typeof asli !== 'number' || Number.isNaN(asli)) return;
      p.set(`${rec.siswa_id}|${String(rec.kompetensi_bab || rec.label || '').trim()}`, asli);
    });
    kelasNilaiData.forEach((row) => {
      kolom.forEach((k) => {
        const kunci = `${row.siswa_id}|${k.kunci}`;
        const v = row.values?.[k.id];
        if (v === '' || v === null || v === undefined) {
          if (row.values && k.id in row.values) p.delete(kunci);
          return;
        }
        const n = Number(v);
        if (!Number.isNaN(n)) p.set(kunci, n);
      });
    });
    return p;
  }, [nilaiTingkat, kelasNilaiData, kolom]);

  const rombel = useMemo(() => kelasSatuTingkat.map((k) => {
    const siswa = siswaList.filter((s) => s.kelas_id === k.id).sort((a, b) => a.nama.localeCompare(b.nama));
    const rows = siswa.map((s, i) => ({
      key: s.id,
      no: i + 1,
      nama: s.nama,
      nis: s.nis,
      rombel: k.nama_kelas,
      nilai: kolom.map((c) => peta.get(`${s.id}|${c.kunci}`)),
    }));
    return {
      id: k.id,
      nama: k.nama_kelas,
      jumlah: siswa.length,
      terisi: rows.filter((r) => r.nilai.some((v) => typeof v === 'number')).length,
      rows,
    };
  }), [kelasSatuTingkat, siswaList, kolom, peta]);

  // Rentang asli = nilai terisi pada tabel di bawah (sel kosong tidak dihitung)
  const rentang = useMemo(() => {
    let min = null, max = null, jumlah = 0;
    rombel.forEach((r) => r.rows.forEach((row) => row.nilai.forEach((v) => {
      if (typeof v !== 'number') return;
      jumlah += 1;
      if (min === null || v < min) min = v;
      if (max === null || v > max) max = v;
    })));
    return { min, max, jumlah };
  }, [rombel]);

  const pesan = validasiKonversi({
    aktif: true,
    asliMin: rentang.min ?? '',
    asliMax: rentang.max ?? '',
    targetMin,
    targetMax,
  });

  const baris = tampilan === 'gabungan'
    ? rombel.flatMap((r) => r.rows)
    : (rombel.find((r) => r.id === rombelId)?.rows || []);

  const sel = (v) => {
    if (v === null || v === undefined) return <span className="text-slate-300">–</span>;
    return <span className={v >= kkmPts ? 'font-semibold text-emerald-700' : 'font-semibold text-red-600'}>{fmt(v)}</span>;
  };

  const simpan = async () => {
    if (pesan) return;
    const ok = await onSimpan({ targetMin, targetMax, asliMin: rentang.min ?? '', asliMax: rentang.max ?? '' });
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[96vw] max-w-5xl overflow-y-auto">
        <DialogHeader className="pr-8">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Wand2 className="h-4 w-4 text-blue-600" />
            {konversi?.aktif ? 'Ubah Rentang Konversi' : 'Aktifkan Konversi Nilai'}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Tingkat {tingkat || '-'} • {labelKombinasi} • berlaku untuk seluruh rombel setingkat.
            Nilai Asli Terendah/Tertinggi terisi otomatis dari daftar nilai di bawah.
          </DialogDescription>
        </DialogHeader>

        {/* Rentang nilai */}
        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-4">
          <label className="flex flex-col gap-1">
            <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              Nilai Asli Terendah <Wand2 className="h-2.5 w-2.5 text-blue-500" />
            </span>
            <input
              type="number" readOnly value={rentang.min ?? ''} placeholder="–"
              title="Terisi otomatis dari seluruh nilai terisi pada tingkat ini"
              className="h-9 cursor-default rounded-lg border border-blue-200 bg-blue-50/70 px-2 text-right text-sm font-bold tabular-nums text-blue-800"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
              Nilai Asli Tertinggi <Wand2 className="h-2.5 w-2.5 text-blue-500" />
            </span>
            <input
              type="number" readOnly value={rentang.max ?? ''} placeholder="–"
              title="Terisi otomatis dari seluruh nilai terisi pada tingkat ini"
              className="h-9 cursor-default rounded-lg border border-blue-200 bg-blue-50/70 px-2 text-right text-sm font-bold tabular-nums text-blue-800"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold text-slate-500">Nilai Tujuan Terendah</span>
            <input
              type="number" inputMode="decimal" placeholder="75" value={targetMin}
              onChange={(e) => setTargetMin(e.target.value)}
              className={`h-9 rounded-lg border bg-white px-2 text-right text-sm font-bold tabular-nums text-slate-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/30 ${pesan ? 'border-red-300' : 'border-slate-300'}`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-semibold text-slate-500">Nilai Tujuan Tertinggi</span>
            <input
              type="number" inputMode="decimal" placeholder="88" value={targetMax}
              onChange={(e) => setTargetMax(e.target.value)}
              className={`h-9 rounded-lg border bg-white px-2 text-right text-sm font-bold tabular-nums text-slate-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/30 ${pesan ? 'border-red-300' : 'border-slate-300'}`}
            />
          </label>
          <p className="col-span-2 flex items-center gap-1.5 text-[11px] text-slate-500 sm:col-span-4">
            {pesan ? (
              <><AlertTriangle className="h-3.5 w-3.5 text-red-500" /> <span className="font-medium text-red-600">{pesan}</span></>
            ) : (
              <><Users className="h-3.5 w-3.5 text-slate-400" /> <span className="tabular-nums">{rentang.jumlah}</span> nilai terisi dari <span className="tabular-nums">{rombel.reduce((s, r) => s + r.jumlah, 0)}</span> siswa di {rombel.length} rombel tingkat {tingkat}.</>
            )}
          </p>
        </div>

        {/* Rincian tiap rombel */}
        <div className="flex flex-wrap gap-1.5">
          {rombel.map((r) => (
            <span
              key={r.id}
              className={`inline-flex items-baseline gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                r.id === kelasIdAktif ? 'border-blue-300 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              {r.nama}
              <span className={`tabular-nums text-[10px] font-bold ${r.terisi === r.jumlah && r.jumlah > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                {r.terisi}/{r.jumlah}
              </span>
            </span>
          ))}
        </div>

        {/* Pilihan tampilan */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setTampilan('gabungan')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${tampilan === 'gabungan' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <Layers className="h-3.5 w-3.5" /> Gabungan
            </button>
            <button
              type="button"
              onClick={() => setTampilan('rombel')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${tampilan === 'rombel' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <List className="h-3.5 w-3.5" /> Per Rombel
            </button>
          </div>
          {tampilan === 'rombel' && (
            <div className="flex flex-wrap gap-1.5">
              {rombel.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRombelId(r.id)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    r.id === rombelId ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {r.nama}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Daftar nilai asli */}
        <div className="max-h-[38vh] overflow-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-max border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="border-b border-slate-200 px-2 py-1.5 text-center font-semibold">No</th>
                {tampilan === 'gabungan' && (
                  <th className="border-b border-slate-200 px-2 py-1.5 text-center font-semibold">Rombel</th>
                )}
                <th className="border-b border-slate-200 px-2 py-1.5 text-left font-semibold">Nama Siswa</th>
                {kolom.map((c) => (
                  <th key={c.id} className="border-b border-slate-200 px-2 py-1.5 text-center font-semibold normal-case">{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {baris.length === 0 && (
                <tr>
                  <td colSpan={kolom.length + 3} className="px-3 py-8 text-center text-slate-400">
                    Belum ada siswa pada rombel ini.
                  </td>
                </tr>
              )}
              {baris.map((row, i) => (
                <tr key={`${row.key}-${row.rombel}`} className={i % 2 ? 'bg-slate-50/60' : 'bg-white'}>
                  <td className="border-b border-slate-100 px-2 py-1.5 text-center tabular-nums text-slate-400">
                    {tampilan === 'gabungan' ? i + 1 : row.no}
                  </td>
                  {tampilan === 'gabungan' && (
                    <td className="border-b border-slate-100 px-2 py-1.5 text-center text-[11px] font-semibold text-slate-500">{row.rombel}</td>
                  )}
                  <td className="border-b border-slate-100 px-2 py-1.5 font-medium text-slate-700">{row.nama}</td>
                  {row.nilai.map((v, idx) => (
                    <td key={kolom[idx].id} className="border-b border-slate-100 px-2 py-1.5 text-center tabular-nums">
                      {sel(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Lock className="h-3.5 w-3.5 text-slate-400" />
            Setelah disimpan, rentang tujuan terkunci. Nilai asli tetap bisa diedit.
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={menyimpan}>Batal</Button>
            <Button
              type="button"
              onClick={simpan}
              disabled={!!pesan || menyimpan}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {menyimpan ? 'Menyimpan…' : konversi?.aktif ? 'Simpan Perubahan' : 'Simpan & Aktifkan'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}