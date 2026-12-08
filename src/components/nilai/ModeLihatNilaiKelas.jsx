import React from 'react';
import { Loader2, TableProperties, Lock } from 'lucide-react';

const fmt = (v) => (typeof v === 'number' && !Number.isNaN(v) ? String(Math.round(v * 100) / 100) : '–');

// Penanda kolom yang nilainya memakai hasil konversi (hanya kategori & jenis yang diaktifkan)
const TandaKonversi = () => (
  <span className="ml-1 rounded bg-blue-100 px-1 text-[9px] font-bold text-blue-700" title="Kolom ini memakai nilai konversi">K</span>
);

const batasi = (teks) => {
  const num = String(teks ?? '').replace(/[^0-9]/g, '');
  if (!num) return '';
  return String(Math.min(100, Number(num)));
};

/**
 * Tabel Mode Lihat Nilai: seluruh Nilai Harian & Nilai Ujian yang sudah diinput untuk
 * kelas + mapel terpilih, ditutup kolom Nilai Akhir Rapor.
 * Saat modeEdit aktif, nilai asli bisa diubah langsung; sel yang memakai nilai konversi
 * tetap hanya-baca karena angkanya hasil hitung rentang.
 */
export default function ModeLihatNilaiKelas({
  hasil, memuat, kkm = 75, bisaEdit = false, modeEdit = false, draft = {}, setDraft,
}) {
  const kolomHarian = hasil?.kolomHarian || [];
  const kolomUjian = hasil?.kolomUjian || [];
  const konversiHarian = hasil?.kolomHarianKonversi || [];
  const konversiUjian = hasil?.kolomUjianKonversi || [];
  const rows = hasil?.rows || [];

  const ubahDraft = (id, nilai) => {
    if (!setDraft) return;
    setDraft(prev => ({ ...prev, [id]: batasi(nilai) }));
  };

  // Sel yang bisa diedit: record sudah ada & nilainya bukan hasil konversi
  const selEdit = (info) => {
    if (!modeEdit || !info || info.konversiAktif) return null;
    return draft[info.id] !== undefined
      ? draft[info.id]
      : (typeof info.asli === 'number' ? String(info.asli) : '');
  };

  if (memuat) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Memuat seluruh nilai…
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="m-4 rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
        Belum ada siswa aktif di kelas ini.
      </div>
    );
  }

  const kosong = kolomHarian.length === 0 && kolomUjian.length === 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-1.5 text-[11px] text-slate-500">
        <span className="flex items-center gap-1.5 font-semibold text-slate-600">
          <TableProperties className="h-3.5 w-3.5 text-blue-500" /> Seluruh nilai yang sudah diinput
        </span>
        <span className={`rounded-full px-2 py-0.5 font-semibold ${
          modeEdit ? 'bg-amber-50 text-amber-700'
            : hasil?.konversiAktif ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'
        }`}>
          {modeEdit
            ? 'Mode edit: kolom bertanda K tidak dapat diedit'
            : hasil?.konversiAktif ? 'K = kolom memakai nilai konversi' : 'Nilai Asli'}
        </span>
      </div>

      {kosong ? (
        <div className="m-4 rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          Belum ada nilai yang diinput untuk kelas &amp; mata pelajaran ini.
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          <table className={`w-full border-collapse text-xs ${modeEdit ? '' : 'min-w-max'}`}>
            <thead className="sticky top-0 z-10 bg-slate-100 text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th rowSpan={2} className="border border-slate-200 px-2 py-1.5 text-center font-semibold">No</th>
                <th rowSpan={2} className="border border-slate-200 px-2 py-1.5 text-center font-semibold">NIS</th>
                <th rowSpan={2} className="sticky left-0 z-30 border border-slate-200 bg-slate-100 px-2 py-1.5 text-left font-semibold shadow-[2px_0_4px_-2px_rgba(15,23,42,0.18)]">Nama Siswa</th>
                {kolomHarian.length > 0 && (
                  <th colSpan={kolomHarian.length} className="border border-slate-200 px-2 py-1.5 text-center font-bold text-emerald-700">Nilai Harian</th>
                )}
                {kolomUjian.length > 0 && (
                  <th colSpan={kolomUjian.length} className="border border-slate-200 px-2 py-1.5 text-center font-bold text-indigo-700">Nilai Ujian</th>
                )}
                <th rowSpan={2} className="border border-slate-200 px-2 py-1.5 text-center font-semibold">Nilai Akhir</th>
              </tr>
              <tr>
                {kolomHarian.map(k => (
                  <th key={`h-${k}`} className="border border-slate-200 px-2 py-1.5 text-center font-medium normal-case">
                    {k}{konversiHarian.includes(k) && <TandaKonversi />}
                  </th>
                ))}
                {kolomUjian.map(j => (
                  <th key={`u-${j}`} className="border border-slate-200 px-2 py-1.5 text-center font-medium">
                    {j}{konversiUjian.includes(j) && <TandaKonversi />}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.siswa_id} className={i % 2 ? 'bg-slate-50/60' : 'bg-white'}>
                  <td className="border border-slate-200 px-2 py-1.5 text-center tabular-nums text-slate-400">{i + 1}</td>
                  <td className="border border-slate-200 px-2 py-1.5 text-center tabular-nums text-slate-500">{r.nis || '-'}</td>
                  <td className={`sticky left-0 z-20 border border-slate-200 px-2 py-1.5 font-medium text-slate-700 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.14)] ${i % 2 ? 'bg-slate-50' : 'bg-white'}`}>{r.nama}</td>
                  {kolomHarian.map(k => {
                    const info = r.sel?.harian?.[k];
                    const nilai = selEdit(info);
                    return (
                      <td key={`h-${r.siswa_id}-${k}`} className="border border-slate-200 px-1 py-1 text-center tabular-nums text-slate-700">
                        {nilai === null ? (
                          <span title={modeEdit ? 'Nilai konversi tidak dapat diedit' : undefined} className={modeEdit ? 'inline-flex items-center gap-0.5 text-slate-400' : ''}>
                            {fmt(r.harian?.[k])}{modeEdit && info?.konversiAktif && <Lock className="h-2.5 w-2.5" />}
                          </span>
                        ) : (
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={3}
                            value={nilai}
                            onChange={(e) => ubahDraft(info.id, e.target.value)}
                            className="w-10 rounded border border-slate-300 bg-white px-1 py-0.5 text-center text-xs tabular-nums text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-200"
                          />
                        )}
                      </td>
                    );
                  })}
                  {kolomUjian.map(j => {
                    const info = r.sel?.ujian?.[j];
                    const nilai = selEdit(info);
                    return (
                      <td key={`u-${r.siswa_id}-${j}`} className="border border-slate-200 px-1 py-1 text-center tabular-nums text-slate-700">
                        {nilai === null ? (
                          <span title={modeEdit ? 'Nilai konversi tidak dapat diedit' : undefined} className={modeEdit ? 'inline-flex items-center gap-0.5 text-slate-400' : ''}>
                            {fmt(r.ujian?.[j])}{modeEdit && info?.konversiAktif && <Lock className="h-2.5 w-2.5" />}
                          </span>
                        ) : (
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={3}
                            value={nilai}
                            onChange={(e) => ubahDraft(info.id, e.target.value)}
                            className="w-10 rounded border border-slate-300 bg-white px-1 py-0.5 text-center text-xs tabular-nums text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-200"
                          />
                        )}
                      </td>
                    );
                  })}
                  <td className={`border border-slate-200 px-2 py-1.5 text-center font-bold tabular-nums ${
                    r.nilaiAkhir === null || r.nilaiAkhir === undefined ? 'text-slate-300'
                      : r.nilaiAkhir >= kkm ? 'text-emerald-700' : 'text-red-600'
                  }`}>
                    {r.nilaiAkhir === null || r.nilaiAkhir === undefined ? '–' : r.nilaiAkhir}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modeEdit && bisaEdit && (
        <p className="border-t border-slate-100 px-4 py-1.5 text-[11px] text-slate-400">
          Nilai Akhir dan rerata mengikuti perubahan secara langsung. Klik Simpan untuk menyimpan ke database.
        </p>
      )}
    </div>
  );
}