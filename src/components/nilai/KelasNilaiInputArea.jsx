import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle, Plus, Trash2, Lock, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/alert-dialog-confirm";
import KonversiRentangBar from "@/components/nilai/KonversiRentangBar";
import { konversiNilai, validasiKonversi } from '@/lib/nilaiKonversi';

/**
 * Area isian nilai pada dialog Input Nilai Per Kelas.
 * Semua kolom Nilai Harian terkunci (read only) sampai Guru memilih satu kolom
 * dan mengonfirmasi "Ya". Kolom lain tetap terkunci agar tidak salah isi.
 * Desktop: tabel gaya Excel — baris judul & kolom Nama Siswa dibekukan (sticky),
 *          hanya area tabel yang bergeser, isian form & tombol aksi tetap terlihat.
 * Mobile : daftar kartu per siswa dengan pilihan Nomor Nilai di atas.
 * Kontrol rentang konversi sejajar judul daftar; rerata berada di bawah daftar.
 */
export default function KelasNilaiInputArea({
  isHarianKategori, jenisPenilaian, kelasLabels, kelasNilaiData, kkmPts,
  setNilaiCell, tambahLabel, ubahLabel, simpanLabel, hapusLabel,
  mintaHapus, deskripsiHapus, menyimpanLabel, catatanLabel,
  activeLabelId, setActiveLabelId, totalTerisi,
  konversi, labelKombinasi, rentangAsli, tingkat,
  onAktifkanKonversi, onSimpanTarget, onNonaktifkanKonversi, menyimpanKonversi,
}) {
  const [pendingKolom, setPendingKolom] = useState(null);
  const [hapusOpen, setHapusOpen] = useState(false);

  const kolomList = isHarianKategori ? kelasLabels : [{ id: 'ujian', text: '', exKey: 'ujian' }];
  const activeKolom = isHarianKategori ? kelasLabels.find(l => l.id === activeLabelId) || null : kolomList[0];
  const activeIndex = activeKolom ? kolomList.findIndex(k => k.id === activeKolom.id) : -1;
  // Nilai Ujian ikut terkunci seperti Nilai Harian begitu awal inputnya sudah tersimpan.
  const ujianTersimpan = !isHarianKategori && kelasNilaiData.some(i => !!i.existing.ujian);
  const ujianTerbuka = !isHarianKategori && activeLabelId === 'ujian';
  const isEditable = (id) => (isHarianKategori ? activeLabelId === id : !ujianTersimpan || ujianTerbuka);
  const tersimpan = kelasNilaiData.filter(i => Object.keys(i.existing).length > 0).length;
  const showTable = kelasNilaiData.length > 0;

  const aktifKonversiUjian = !isHarianKategori && !!konversi?.aktif;
  const pesanKonversi = validasiKonversi(konversi || {});

  const mintaAktif = (kolom) => {
    if (isEditable(kolom.id)) return;
    setPendingKolom(kolom);
  };
  const konfirmasiAktif = () => {
    if (pendingKolom) setActiveLabelId(pendingKolom.id);
    setPendingKolom(null);
  };
  const nilaiTeks = (val) => (val === '' || val == null ? '–' : val);
  const cellClass = (val) =>
    `w-20 mx-auto text-center h-9 font-semibold ${val !== '' && val != null ? (Number(val) >= kkmPts ? 'border-emerald-300 text-emerald-700 bg-emerald-50/40' : 'border-red-300 text-red-700 bg-red-50/40') : ''}`;
  const readClass = (val) =>
    val === '' || val == null
      ? 'border-slate-100 bg-slate-50/70 text-slate-300'
      : Number(val) >= kkmPts
        ? 'border-emerald-100 bg-emerald-50/60 text-emerald-700'
        : 'border-red-100 bg-red-50/60 text-red-600';

  const tambahButton = (extra = '') => (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={tambahLabel}
      disabled={menyimpanLabel}
      className={`h-[34px] flex-none whitespace-nowrap rounded-lg border-slate-300 bg-slate-100 px-3 text-[11px] font-bold text-slate-700 transition-all hover:bg-slate-200 active:translate-y-px ${extra}`}
    >
      <Plus className="w-4 h-4 mr-1" /> Tambah Nilai
    </Button>
  );

  const konversiSel = (raw) => (raw === '' || raw === null || raw === undefined ? null : konversiNilai(Number(raw), konversi));

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {showTable && (
        <>
          {/* ================= DESKTOP : tabel gaya Excel (nama & judul dibekukan) ================= */}
          <div className="hidden md:flex flex-col flex-1 min-h-0 bg-white">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-slate-200 bg-white px-4 py-3 lg:px-6">
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight text-slate-700">
                  Daftar Siswa ({kelasNilaiData.length})
                  <span className="ml-2.5 text-[11px] font-normal text-slate-500">Terisi {totalTerisi} • Tersimpan {tersimpan}</span>
                </p>
                {!isHarianKategori && (
                  <p className="mt-0.5 text-[11px] text-slate-500">Nilai {jenisPenilaian || 'Ujian'} — satu kali pelaksanaan</p>
                )}
                {catatanLabel && <p className="mt-0.5 text-[11px] text-blue-600">{catatanLabel}</p>}
                {konversi?.aktif && pesanKonversi && (
                  <p className="mt-0.5 text-[11px] font-medium text-red-600">{pesanKonversi}</p>
                )}
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <KonversiRentangBar
                  konversi={konversi}
                  labelKombinasi={labelKombinasi}
                  rentangAsli={rentangAsli}
                  tingkat={tingkat}
                  onAktifkan={onAktifkanKonversi}
                  onSimpanTarget={onSimpanTarget}
                  onNonaktifkan={onNonaktifkanKonversi}
                  menyimpan={menyimpanKonversi}
                />
                {isHarianKategori && tambahButton()}
              </div>
            </div>

            {isHarianKategori && (
              activeKolom ? (
                <div className="shrink-0 px-4 py-2.5 bg-amber-50/70 border-b border-amber-100 flex flex-wrap items-end gap-3">
                  <div className="flex-shrink-0 pb-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[11px] font-bold">
                      <Pencil className="w-3 h-3" /> Mengedit Nilai {activeIndex + 1}
                    </span>
                  </div>
                  <div className="flex-1 min-w-[240px]">
                    <Label className="text-[11px] text-slate-600">
                      Label Nilai Harian ({activeKolom.text || 'belum diisi'}) — teks bebas per BAB/Materi
                    </Label>
                    <Input
                      className="mt-1 h-9 bg-white"
                      value={activeKolom.text || ''}
                      onChange={(e) => ubahLabel(activeKolom.id, e.target.value)}
                      onBlur={() => simpanLabel(activeKolom.id)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                      placeholder="Contoh: BAB 2 Pidato"
                    />
                  </div>
                  <div className="flex gap-2 pb-1">
                    <Button type="button" size="sm" variant="outline" className="h-9 bg-white" onClick={() => setActiveLabelId(null)}>
                      <Lock className="w-3.5 h-3.5 mr-1" /> Selesai
                    </Button>
                    <Button
                      type="button" size="sm" variant="ghost" className="h-9 text-red-600 hover:bg-red-50"
                      onClick={async () => { await mintaHapus(activeKolom.id); setHapusOpen(true); }}
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1" /> Hapus
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="shrink-0 flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-2">
                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    Semua nilai terkunci. Klik judul kolom atau sel Nilai untuk mulai mengedit.
                  </p>
                </div>
              )
            )}

            {!isHarianKategori && ujianTersimpan && (
              ujianTerbuka ? (
                <div className="shrink-0 px-4 py-2.5 bg-amber-50/70 border-b border-amber-100 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[11px] font-bold">
                    <Pencil className="w-3 h-3" /> Mengedit Nilai {jenisPenilaian || 'Ujian'}
                  </span>
                  <p className="min-w-[200px] flex-1 text-[11px] text-amber-800">
                    Nilai sudah tersimpan — perubahan menimpa nilai sebelumnya saat Anda menyimpan.
                  </p>
                  <Button type="button" size="sm" variant="outline" className="h-9 bg-white" onClick={() => setActiveLabelId(null)}>
                    <Lock className="w-3.5 h-3.5 mr-1" /> Selesai
                  </Button>
                </div>
              ) : (
                <div className="shrink-0 flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-2">
                  <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    Nilai {jenisPenilaian || 'Ujian'} sudah tersimpan &amp; terkunci. Klik judul kolom atau sel nilai untuk mengubahnya.
                  </p>
                </div>
              )
            )}

            {/* Satu-satunya area yang bergeser (vertikal & horizontal) */}
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-max min-w-full text-sm border-separate border-spacing-0">
                <thead>
                  <tr>
                    <th className="sticky left-0 top-0 z-40 w-[15rem] min-w-[15rem] bg-slate-100 border-b border-r border-slate-200 px-4 py-2.5 text-left text-xs font-bold text-slate-600 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.15)]">
                      Nama Siswa
                    </th>
                    {kolomList.map((k, i) => {
                      const aktif = isEditable(k.id);
                      return (
                        <th
                          key={k.id}
                          className={`sticky top-0 z-30 min-w-[110px] border-b border-slate-200 px-2 py-2 ${aktif ? 'bg-amber-100' : 'bg-slate-100'}`}
                        >
                          <button
                            type="button"
                            onClick={() => mintaAktif(k)}
                            disabled={aktif}
                            className={`w-full flex flex-col items-center gap-0.5 rounded-md px-1 py-0.5 transition-colors ${aktif ? 'cursor-default' : 'hover:bg-white/70'}`}
                            title={isHarianKategori ? (k.text || 'Klik untuk mengedit label') : 'Nilai Ujian'}
                          >
                            <span className={`inline-flex items-center gap-1 text-xs font-bold ${aktif ? 'text-amber-700' : 'text-slate-600'}`}>
                              {isHarianKategori ? `Nilai ${i + 1}` : `Nilai ${jenisPenilaian || 'Ujian'}`}
                              {!aktif && <Lock className="w-3 h-3 text-slate-400" />}
                            </span>
                            {isHarianKategori && (
                              <span className={`text-[10px] max-w-[100px] truncate ${aktif ? 'text-amber-700 font-medium' : 'text-slate-400'}`}>
                                {k.text || 'Tanpa label'}
                              </span>
                            )}
                          </button>
                        </th>
                      );
                    })}
                    {aktifKonversiUjian && (
                      <>
                        <th className="sticky top-0 z-30 min-w-[78px] border-b border-slate-200 bg-slate-100 px-3 py-2 text-right text-[10px] font-bold tracking-wide text-slate-600">Asli</th>
                        <th className="sticky top-0 z-30 min-w-[92px] border-b border-slate-200 bg-slate-100 px-3 py-2 text-right text-[10px] font-bold tracking-wide text-slate-600">Konversi</th>
                        <th className="sticky top-0 z-30 min-w-[78px] border-b border-slate-200 bg-slate-100 px-3 py-2 text-right text-[10px] font-bold tracking-wide text-slate-600">Bulat</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {kelasNilaiData.map((item) => (
                    <tr key={item.siswa_id} className="group">
                      <td className="sticky left-0 z-20 bg-white group-hover:bg-slate-50 border-b border-r border-slate-100 px-4 py-2 align-middle shadow-[2px_0_4px_-2px_rgba(15,23,42,0.10)]">
                        <div className="flex items-start gap-1.5">
                          <span className="w-[12.5rem] text-[13px] leading-snug text-slate-800 break-words line-clamp-2" title={item.nama_siswa}>
                            {item.nama_siswa}
                          </span>
                          {Object.keys(item.existing).length > 0 && (
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                          )}
                        </div>
                      </td>
                      {kolomList.map((k) => {
                        const val = item.values[k.id] ?? item.existing[k.exKey]?.nilai ?? '';
                        const editable = isEditable(k.id);
                        return (
                          <td
                            key={k.id}
                            className={`border-b border-slate-100 px-2 py-1.5 text-center ${isHarianKategori && isEditable(k.id) ? 'bg-amber-50/50' : 'bg-white group-hover:bg-slate-50/70'}`}
                          >
                            {editable ? (
                              <Input
                                type="number" min="0" max="100" inputMode="numeric" placeholder="–"
                                className={cellClass(val)}
                                value={val}
                                onChange={(e) => setNilaiCell(item.siswa_id, k.id, e.target.value)}
                                onFocus={(e) => e.target.select()}
                              />
                            ) : (
                              <button
                                type="button"
                                onClick={() => mintaAktif(k)}
                                className={`w-20 mx-auto h-9 rounded-lg border text-sm font-semibold transition-colors hover:ring-2 hover:ring-amber-300 ${readClass(val)}`}
                                title="Klik untuk mengedit kolom ini"
                              >
                                {nilaiTeks(val)}
                              </button>
                            )}
                          </td>
                        );
                      })}
                      {aktifKonversiUjian && (() => {
                        const raw = item.values.ujian ?? item.existing.ujian?.nilai ?? '';
                        const h = konversiSel(raw);
                        return (
                          <>
                            <td className="border-b border-slate-100 px-3 py-1.5 text-right text-xs font-semibold tabular-nums text-slate-700">
                              {nilaiTeks(raw)}
                            </td>
                            <td className="border-b border-slate-100 px-3 py-1.5 text-right text-xs tabular-nums text-slate-500">
                              {h ? h.desimal.toFixed(2) : '–'}
                            </td>
                            <td className="border-b border-slate-100 px-3 py-1.5 text-right text-xs font-bold tabular-nums">
                              <span className={h?.diClamp ? 'text-amber-600' : 'text-emerald-600'}>{h ? h.bulat : '–'}</span>
                            </td>
                          </>
                        );
                      })()}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="shrink-0 px-4 py-2 text-[11px] text-slate-400 bg-slate-50 border-t border-slate-100">
              Baris kosong tidak tersimpan; nilai yang sudah ada otomatis diperbarui saat disimpan. Nilai maksimal 100.
            </p>
          </div>

          {/* ================= MOBILE ================= */}
          <div className="md:hidden flex flex-col flex-1 min-h-0 max-md:flex-none">
            <div className="shrink-0 px-4 py-2.5 bg-white border-b border-slate-200 space-y-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 leading-tight">Daftar Siswa ({kelasNilaiData.length})</p>
                <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                  Terisi {totalTerisi} • Tersimpan {tersimpan}
                  {tersimpan > 0 && <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />}
                </p>
                {konversi?.aktif && pesanKonversi && (
                  <p className="mt-0.5 text-[11px] font-medium text-red-600">{pesanKonversi}</p>
                )}
                {catatanLabel && <p className="mt-0.5 text-[10px] leading-snug text-blue-600">{catatanLabel}</p>}
              </div>

              <KonversiRentangBar
                konversi={konversi}
                labelKombinasi={labelKombinasi}
                rentangAsli={rentangAsli}
                tingkat={tingkat}
                onAktifkan={onAktifkanKonversi}
                onSimpanTarget={onSimpanTarget}
                onNonaktifkan={onNonaktifkanKonversi}
                menyimpan={menyimpanKonversi}
              />

              {isHarianKategori && tambahButton('w-full')}

              {/* Pilihan kolom Nilai 1..n */}
              {isHarianKategori && kolomList.length > 0 && (
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {kolomList.map((k, i) => {
                    const aktif = isEditable(k.id);
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => mintaAktif(k)}
                        className={`flex-none px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all border ${
                          aktif
                            ? 'bg-amber-500 border-amber-500 text-white shadow-md shadow-amber-500/30'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <span className="flex items-center gap-1">
                          Nilai {i + 1}
                          {!aktif && <Lock className="w-3 h-3 text-slate-400" />}
                        </span>
                        <span className={`block text-[10px] font-medium truncate max-w-[92px] ${aktif ? 'text-amber-50' : 'text-slate-400'}`}>
                          {k.text || 'Tanpa label'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Label kolom aktif */}
              {isHarianKategori && activeKolom && (
                <div className="flex items-center gap-2">
                  <Input
                    className="h-8 bg-white text-xs flex-1"
                    value={activeKolom.text || ''}
                    onChange={(e) => ubahLabel(activeKolom.id, e.target.value)}
                    onBlur={() => simpanLabel(activeKolom.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                    placeholder={`Label Nilai ${activeIndex + 1} (mis. BAB 2 Pidato)`}
                  />
                  <Button type="button" size="sm" variant="outline" className="h-8 px-2.5" onClick={() => setActiveLabelId(null)} title="Selesai mengedit">
                    <Lock className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button" size="sm" variant="ghost" className="h-8 px-2.5 text-red-600 hover:bg-red-50"
                    onClick={async () => { await mintaHapus(activeKolom.id); setHapusOpen(true); }}
                    title="Hapus kolom"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
              {isHarianKategori && !activeKolom && (
                <p className="text-[11px] text-slate-500 flex items-start gap-1.5 leading-relaxed">
                  <Lock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                  Semua nilai terkunci. Ketuk Nilai 1, Nilai 2, … di atas untuk mulai mengedit.
                </p>
              )}
              {!isHarianKategori && ujianTersimpan && !ujianTerbuka && (
                <p className="text-[11px] text-slate-500 flex items-start gap-1.5 leading-relaxed">
                  <Lock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                  Nilai {jenisPenilaian || 'Ujian'} sudah tersimpan &amp; terkunci. Ketuk nilai siswa untuk mengubahnya.
                </p>
              )}
              {ujianTerbuka && (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] leading-snug text-amber-700">
                    Mengedit Nilai {jenisPenilaian || 'Ujian'} — perubahan menimpa nilai tersimpan.
                  </p>
                  <Button type="button" size="sm" variant="outline" className="h-8 flex-none px-2.5" onClick={() => setActiveLabelId(null)} title="Selesai mengedit">
                    <Lock className="w-3.5 h-3.5" />
                  </Button>
                </div>
              )}
            </div>

            {/* Daftar siswa — semua nilai tetap terlihat */}
            <div className="flex-1 min-h-0 overflow-y-auto max-md:overflow-visible">
              <div className="divide-y divide-slate-100">
                {kelasNilaiData.map((item) => {
                  const kolomAktif = activeKolom;
                  const val = kolomAktif ? (item.values[kolomAktif.id] ?? item.existing[kolomAktif.exKey]?.nilai ?? '') : '';
                  const saved = kolomAktif ? !!item.existing[kolomAktif.exKey] : Object.keys(item.existing).length > 0;
                  const h = aktifKonversiUjian ? konversiSel(item.values.ujian ?? item.existing.ujian?.nilai ?? '') : null;
                  return (
                    <div key={item.siswa_id} className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="flex-1 min-w-0 text-[13px] font-medium text-slate-800 break-words leading-snug line-clamp-2">{item.nama_siswa}</span>
                        {saved && <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />}
                        {kolomAktif ? (
                          isEditable(kolomAktif.id) ? (
                            <Input
                              type="number" min="0" max="100" placeholder="–" inputMode="numeric"
                              className={`w-[76px] flex-shrink-0 h-9 ${cellClass(val)}`}
                              value={val}
                              onChange={(e) => setNilaiCell(item.siswa_id, kolomAktif.id, e.target.value)}
                              onFocus={(e) => e.target.select()}
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => mintaAktif(kolomAktif)}
                              className={`w-[76px] flex-shrink-0 h-9 rounded-lg border flex items-center justify-center text-sm font-semibold transition-colors hover:ring-2 hover:ring-amber-300 ${readClass(val)}`}
                              title="Ketuk untuk mengedit kolom ini"
                            >
                              {nilaiTeks(val)}
                            </button>
                          )
                        ) : null}
                      </div>
                      {/* Konversi ujian: asli, konversi desimal & bulat di samping nilai ujian */}
                      {h && (
                        <div className="mt-1.5 flex flex-wrap gap-1 text-[10px] font-semibold">
                          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 tabular-nums text-slate-600">
                            <span className="opacity-60">Asli</span> {nilaiTeks(item.values.ujian ?? item.existing.ujian?.nilai ?? '')}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 tabular-nums text-slate-500">
                            <span className="opacity-60">Konv</span> {h.desimal.toFixed(2)}
                          </span>
                          <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 tabular-nums ${h.diClamp ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
                            <span className="opacity-60">Bulat</span> {h.bulat}
                          </span>
                        </div>
                      )}
                      {/* Tanpa kolom aktif: seluruh nilai kolom ditampilkan ringkas */}
                      {!kolomAktif && kolomList.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {kolomList.map((k, i) => {
                            const v = item.values[k.id] ?? item.existing[k.exKey]?.nilai ?? '';
                            return (
                              <span
                                key={k.id}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${readClass(v)}`}
                                title={k.text || `Nilai ${i + 1}`}
                              >
                                <span className="opacity-60">N{i + 1}</span> {nilaiTeks(v)}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="px-4 py-2.5 text-[11px] text-slate-400">Nilai maksimal 100. Baris kosong tidak tersimpan; nilai yang sudah ada otomatis diperbarui saat disimpan.</p>
            </div>
          </div>
        </>
      )}

      {/* Konfirmasi sebelum kolom nilai aktif */}
      <Dialog open={!!pendingKolom} onOpenChange={(v) => !v && setPendingKolom(null)}>
        <DialogContent className="w-[92vw] max-w-sm">
          <DialogHeader>
            <DialogTitle>{pendingKolom && !isHarianKategori ? 'Ubah Nilai Tersimpan' : 'Aktifkan Kolom Nilai'}</DialogTitle>
            <DialogDescription>
              Anda akan mengedit{' '}
              <span className="font-semibold text-slate-800">
                {pendingKolom
                  ? (isHarianKategori
                    ? `Nilai ${kolomList.findIndex(k => k.id === pendingKolom.id) + 1}`
                    : `Nilai ${jenisPenilaian || 'Ujian'}`)
                  : 'Nilai'}
                {pendingKolom?.text ? ` (${pendingKolom.text})` : ''}
              </span>?{' '}
              {isHarianKategori
                ? 'Kolom nilai lain tetap terkunci dan hanya bisa dilihat.'
                : 'Nilai yang sudah tersimpan akan ditimpa saat Anda menyimpan.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 justify-end pt-1">
            <Button type="button" variant="outline" onClick={() => setPendingKolom(null)}>Tidak</Button>
            <Button type="button" className="bg-amber-500 hover:bg-amber-600 text-white" onClick={konfirmasiAktif}>Ya</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi hapus kolom label */}
      <ConfirmDialog
        open={hapusOpen}
        onOpenChange={setHapusOpen}
        onConfirm={() => { if (activeKolom) hapusLabel(activeKolom.id); setHapusOpen(false); }}
        title="Hapus Kolom Nilai"
        description={deskripsiHapus || 'Apakah Anda yakin ingin menghapus kolom label ini?'}
      />
    </div>
  );
}