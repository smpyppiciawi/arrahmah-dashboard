import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatAlamatLengkap } from '@/lib/dapodikConstants';
import { getFotoAktif } from '@/lib/fotoSiswa';
import { collectBukuIndukData } from '@/lib/bukuIndukData';
import { useActiveAcademicYear } from '@/context/ActiveAcademicYearContext';
import BukuIndukPreviewDialog from '@/components/bukinduk/BukuIndukPreviewDialog';
import SiswaFotoViewer from '@/components/siswa/SiswaFotoViewer';
import SuratMutasiDialog from '@/components/surat/SuratMutasiDialog';
import SuratArsipDialog from '@/components/surat/SuratArsipDialog';
import { format as formatDateFns, parseISO } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import {
  User, UserCircle, MapPin, Home, Edit2, History, LogIn, LogOut, BookText,
  BookOpen, Wallet, Trophy, AlertTriangle, Stethoscope, TrendingDown,
  Loader2, FileText,
} from "lucide-react";

const formatRupiah = (v) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(v || 0);

const formatTanggal = (val) => {
  if (!val) return '';
  try {
    const d = typeof val === 'string' ? parseISO(val) : new Date(val);
    if (isNaN(d.getTime())) return val;
    return formatDateFns(d, 'dd-MM-yyyy');
  } catch { return val; }
};

const KATEGORI_BADGE = {
  'Pindah': 'bg-blue-100 text-blue-700',
  'Meninggal Dunia': 'bg-slate-200 text-slate-700',
  'Mengundurkan Diri': 'bg-amber-100 text-amber-700',
  'Lainnya': 'bg-purple-100 text-purple-700',
};

const Field = ({ label, value }) => (
  <div>
    <p className="text-xs text-slate-400 font-medium">{label}</p>
    <p className="text-sm text-slate-700 mt-0.5">{value || <span className="text-slate-300">-</span>}</p>
  </div>
);

const OrtuSection = ({ title, data, prefix, color }) => (
  <div className={`p-4 rounded-xl border ${color}`}>
    <h4 className="text-sm font-bold mb-3 flex items-center gap-2"><User className="w-4 h-4" /> {title}</h4>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Nama" value={data[`nama_${prefix === 'ayah' ? 'ayah_kandung' : prefix === 'ibu' ? 'ibu_kandung' : 'wali'}`]} />
      <Field label="Tahun Lahir" value={data[`tahun_lahir_${prefix}`]} />
      <Field label="Pendidikan" value={data[`pendidikan_${prefix}`]} />
      <Field label="Pekerjaan" value={data[`pekerjaan_${prefix}`]} />
      <Field label="Penghasilan" value={data[`penghasilan_${prefix}`]} />
      <Field label="NIK" value={data[`nik_${prefix}`]} />
    </div>
  </div>
);

const CatatanSection = ({ icon: Icon, title, color, children }) => (
  <div>
    <p className={`text-xs font-semibold mb-1.5 flex items-center gap-1 ${color}`}>
      <Icon className="w-3.5 h-3.5" /> {title}
    </p>
    <div className="space-y-1.5">{children}</div>
  </div>
);

export default function ArsipSiswaDetailDialog({
  siswa, siswaKeluar, canEdit = false, onClose, onEdit, onKembali, onDetailRiwayat,
}) {
  const { activeAcademicYear } = useActiveAcademicYear();
  const [gen, setGen] = useState(false);
  const [bundles, setBundles] = useState(null);
  const [showFoto, setShowFoto] = useState(false);
  const [suratMode, setSuratMode] = useState(null); // 'generate' | 'arsip'
  const [suratUri, setSuratUri] = useState(siswaKeluar?.surat_pdf_uri || '');

  const siswaId = siswa?.id;
  const nis = siswa?.nis || siswaKeluar?.nis;

  const queryKeyRef = useMemo(() => {
    const or = [];
    if (siswaId) or.push({ siswa_id: siswaId });
    if (nis) or.push({ nis });
    return or.length ? { $or: or } : null;
  }, [siswaId, nis]);
  const enabled = !!queryKeyRef;

  const { data: nilaiList = [] } = useQuery({
    queryKey: ['arsip-nilai', siswaId, nis],
    queryFn: () => base44.entities.Nilai.filter(queryKeyRef),
    enabled,
  });
  const { data: keuanganList = [] } = useQuery({
    queryKey: ['arsip-keuangan', siswaId, nis],
    queryFn: () => base44.entities.Keuangan.filter(queryKeyRef),
    enabled,
  });
  const { data: prestasiList = [] } = useQuery({
    queryKey: ['arsip-prestasi', siswaId, nis],
    queryFn: () => base44.entities.Prestasi.filter(queryKeyRef),
    enabled,
  });
  const { data: pelanggaranList = [] } = useQuery({
    queryKey: ['arsip-pelanggaran', siswaId, nis],
    queryFn: () => base44.entities.Pelanggaran.filter(queryKeyRef),
    enabled,
  });
  const { data: pelanggaranImpList = [] } = useQuery({
    queryKey: ['arsip-pelanggaran-improvement', siswaId, nis],
    queryFn: () => base44.entities.PelanggaranImprovement.filter(queryKeyRef),
    enabled,
  });
  const { data: improvementList = [] } = useQuery({
    queryKey: ['arsip-improvement', siswaId, nis],
    queryFn: () => base44.entities.Improvement.filter(queryKeyRef),
    enabled,
  });
  const { data: uksList = [] } = useQuery({
    queryKey: ['arsip-uks', siswaId, nis],
    queryFn: () => base44.entities.UKS.filter(queryKeyRef),
    enabled,
  });

  const nilaiSorted = useMemo(
    () => nilaiList.slice().sort((a, b) => (b.tahun_ajaran || '').localeCompare(a.tahun_ajaran || '') || (b.semester || '').localeCompare(a.semester || '')),
    [nilaiList]
  );
  const keuanganSorted = useMemo(
    () => keuanganList.slice().sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || '')),
    [keuanganList]
  );

  const keuanganStats = useMemo(() => {
    const lunas = keuanganList.filter((k) => k.status_bayar === 'Lunas');
    const tunggakan = keuanganList.filter((k) => k.status_bayar && k.status_bayar !== 'Lunas');
    return {
      totalBayar: lunas.filter((k) => k.jenis === 'Pemasukan').reduce((s, k) => s + (k.jumlah || 0), 0),
      totalTunggakan: tunggakan.filter((k) => k.jenis === 'Pemasukan').reduce((s, k) => s + (k.jumlah || 0), 0),
      tunggakanCount: tunggakan.length,
    };
  }, [keuanganList]);

  const totalCatatan = prestasiList.length + pelanggaranList.length + pelanggaranImpList.length + improvementList.length + uksList.length;

  if (!siswa) return null;

  const foto = getFotoAktif(siswa);
  const kategoriLabel = siswaKeluar?.kategori === 'Lainnya' && siswaKeluar?.kategori_manual
    ? siswaKeluar.kategori_manual
    : siswaKeluar?.kategori;

  const handleBukuInduk = async () => {
    setGen(true);
    try {
      const bundle = await collectBukuIndukData(siswa, activeAcademicYear);
      setBundles([bundle]);
    } finally {
      setGen(false);
    }
  };

  return (
    <>
      <Dialog open={!bundles} onOpenChange={(open) => { if (!open && !bundles) onClose(); }}>
        <DialogContent className="w-[95vw] max-w-3xl max-h-[90vh] flex flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="flex-shrink-0 px-5 pt-5 pb-3 space-y-0 border-b border-slate-100">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => foto && setShowFoto(true)}
                className={`relative w-16 h-20 rounded-xl overflow-hidden bg-slate-100 flex-shrink-0 flex items-center justify-center ${foto ? 'cursor-zoom-in ring-offset-2 focus:outline-none focus:ring-2 focus:ring-blue-400' : 'cursor-default'}`}
                title={foto ? 'Lihat foto' : 'Foto belum tersedia'}
              >
                {foto ? (
                  <img src={foto} alt={siswa.nama} className="w-full h-full object-cover" />
                ) : (
                  <UserCircle className="w-8 h-8 text-slate-300" />
                )}
              </button>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <DialogTitle className="text-left min-w-0">
                    <span className="text-lg block truncate">{siswa.nama}</span>
                    <p className="text-xs text-slate-400 font-normal mt-0.5">NIS: {siswa.nis || '-'} • NISN: {siswa.nisn || '-'}</p>
                  </DialogTitle>
                  <div className="flex flex-wrap gap-1.5 flex-shrink-0 mr-5">
                    <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs text-indigo-600 border-indigo-200 hover:bg-indigo-50" onClick={handleBukuInduk} disabled={gen}>
                      {gen ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <BookText className="w-3.5 h-3.5 mr-1" />}
                      Buku Induk
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs text-amber-600 border-amber-200 hover:bg-amber-50" onClick={() => onDetailRiwayat?.(siswa)}>
                      <History className="w-3.5 h-3.5 mr-1" /> Detail Riwayat
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {siswaKeluar ? (
                    <Badge className={KATEGORI_BADGE[siswaKeluar.kategori] || 'bg-slate-100 text-slate-700'}>
                      {kategoriLabel || 'Keluar'}
                    </Badge>
                  ) : (
                    <Badge className="bg-blue-100 text-blue-700">{siswa.status || 'Lulus'}</Badge>
                  )}
                  <Badge variant="secondary" className="bg-blue-100 text-blue-700">{siswa.nama_kelas || '-'}</Badge>
                  <Badge variant="secondary">{siswa.jenis_kelamin || '-'}</Badge>
                  {siswa.penerima_kip === 'Ya' && <Badge className="bg-amber-100 text-amber-700">Penerima KIP</Badge>}
                </div>
              </div>
            </div>
          </DialogHeader>

          <Tabs defaultValue="profil" className="w-full flex-1 min-h-0 flex flex-col">
            <div className="flex-shrink-0 px-5 pt-3">
              <TabsList className="grid grid-cols-4 w-full">
                <TabsTrigger value="profil">Profil</TabsTrigger>
                <TabsTrigger value="catatan">Catatan ({totalCatatan})</TabsTrigger>
                <TabsTrigger value="nilai">Nilai ({nilaiList.length})</TabsTrigger>
                <TabsTrigger value="keuangan">Keuangan ({keuanganList.length})</TabsTrigger>
              </TabsList>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3">

            <TabsContent value="profil" className="space-y-3 mt-0">
              <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-xl">
                <Field label="NIS" value={siswa.nis} />
                <Field label="NISN" value={siswa.nisn} />
                <Field label="Nama Lengkap" value={siswa.nama} />
                <Field label="Jenis Kelamin" value={siswa.jenis_kelamin} />
                <Field label="Kelas" value={siswa.nama_kelas} />
                <Field label="Agama" value={siswa.agama} />
                <Field label="Tempat Lahir" value={siswa.tempat_lahir} />
                <Field label="Tanggal Lahir" value={formatTanggal(siswa.tanggal_lahir)} />
                <Field label="NIK" value={siswa.nik} />
                <Field label="Penerima KIP" value={siswa.penerima_kip} />
              </div>

              <div className="p-4 bg-slate-50 rounded-xl">
                <h4 className="text-sm font-bold mb-3 flex items-center gap-2 text-slate-700"><Home className="w-4 h-4" /> Alamat Lengkap</h4>
                <p className="text-sm text-slate-700 mb-4 p-3 bg-white rounded-lg border">{formatAlamatLengkap(siswa) || '-'}</p>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Alamat (Jalan)" value={siswa.alamat} />
                  <Field label="RT / RW" value={siswa.rt || siswa.rw ? `${siswa.rt || '-'}/${siswa.rw || '-'}` : ''} />
                  <Field label="Kelurahan/Desa" value={siswa.kelurahan} />
                  <Field label="Kecamatan" value={siswa.kecamatan} />
                </div>
                {siswa.koordinat && (
                  <div className="mt-3 p-3 bg-violet-50 rounded-lg border border-violet-100">
                    <h4 className="text-xs font-bold mb-1 flex items-center gap-2 text-violet-700"><MapPin className="w-3.5 h-3.5" /> Koordinat Rumah</h4>
                    <p className="text-xs font-mono text-slate-600">{siswa.koordinat}</p>
                  </div>
                )}
              </div>

              {siswaKeluar && (
                <div className="p-4 bg-orange-50 rounded-xl border border-orange-100">
                  <h4 className="text-sm font-bold mb-3 flex items-center gap-2 text-orange-700"><LogOut className="w-4 h-4" /> Data Mutasi Keluar</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Kategori" value={kategoriLabel} />
                    <Field label="Nomor Surat" value={siswaKeluar.nomor_surat} />
                    <Field label="Tanggal Keluar" value={formatTanggal(siswaKeluar.tanggal_keluar)} />
                    <Field label="Tahun Ajaran" value={siswaKeluar.tahun_ajaran} />
                    <Field label="Kelas Terakhir" value={siswaKeluar.nama_kelas} />
                    {siswaKeluar.kategori === 'Pindah' && (
                      <>
                        <Field label="Sekolah Tujuan" value={siswaKeluar.nama_sekolah_tujuan} />
                        <Field label="NPSN Sekolah Tujuan" value={siswaKeluar.npsn_sekolah_tujuan} />
                      </>
                    )}
                    <div className="col-span-2">
                      <Field label="Alasan" value={siswaKeluar.alasan} />
                    </div>
                    <div className="col-span-2 flex items-center justify-between gap-2 pt-2 border-t border-orange-200/60">
                      <Field
                        label="Surat Mutasi Keluar"
                        value={suratUri ? 'PDF final tersimpan' : 'Belum ada PDF tersimpan'}
                      />
                      {suratUri ? (
                        <Button size="sm" variant="outline" className="h-7 text-xs text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => setSuratMode('arsip')}>
                          <FileText className="w-3.5 h-3.5 mr-1" /> Lihat / Cetak
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}

              <OrtuSection title="Data Ayah" data={siswa} prefix="ayah" color="bg-blue-50 border-blue-100 text-blue-700" />
              <OrtuSection title="Data Ibu" data={siswa} prefix="ibu" color="bg-pink-50 border-pink-100 text-pink-700" />
              <OrtuSection title="Data Wali" data={siswa} prefix="wali" color="bg-amber-50 border-amber-100 text-amber-700" />
            </TabsContent>

            <TabsContent value="catatan" className="space-y-4 mt-3">
              {totalCatatan === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <AlertTriangle className="w-9 h-9 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">Belum ada catatan untuk siswa ini</p>
                </div>
              ) : (
                <>
                  {prestasiList.length > 0 && (
                    <CatatanSection icon={Trophy} title={`Prestasi (${prestasiList.length})`} color="text-amber-600">
                      {prestasiList.map((p) => (
                        <div key={p.id} className="p-2.5 bg-amber-50 rounded-lg text-xs">
                          <p className="font-semibold text-slate-800">{p.nama_prestasi}</p>
                          <p className="text-slate-500 mt-0.5">
                            {[p.kategori, p.tingkat, p.tanggal ? formatTanggal(p.tanggal) : null].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      ))}
                    </CatatanSection>
                  )}

                  {pelanggaranImpList.length > 0 && (
                    <CatatanSection icon={AlertTriangle} title={`Pelanggaran (${pelanggaranImpList.length})`} color="text-red-600">
                      {pelanggaranImpList.map((p) => (
                        <div key={p.id} className="p-2.5 bg-red-50 rounded-lg text-xs flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800">{p.uraian_pelanggaran || p.uraian}</p>
                            <p className="text-slate-500 mt-0.5">{[p.kode, p.kategori_utama, formatTanggal(p.tanggal)].filter(Boolean).join(' · ')}</p>
                          </div>
                          <Badge className="bg-red-100 text-red-700 text-[10px] shrink-0">{p.poin} poin</Badge>
                        </div>
                      ))}
                    </CatatanSection>
                  )}

                  {pelanggaranList.length > 0 && (
                    <CatatanSection icon={AlertTriangle} title={`Pelanggaran Lama (${pelanggaranList.length})`} color="text-amber-700">
                      {pelanggaranList.map((p) => (
                        <div key={p.id} className="p-2.5 bg-amber-50 rounded-lg text-xs flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800">{p.uraian}</p>
                            <p className="text-slate-500 mt-0.5">{[p.jenis_pelanggaran, formatTanggal(p.tanggal)].filter(Boolean).join(' · ')}</p>
                          </div>
                          <Badge className="bg-red-100 text-red-700 text-[10px] shrink-0">{p.poin} poin</Badge>
                        </div>
                      ))}
                    </CatatanSection>
                  )}

                  {improvementList.length > 0 && (
                    <CatatanSection icon={TrendingDown} title={`Kegiatan Pembinaan (${improvementList.length})`} color="text-emerald-600">
                      {improvementList.map((i) => (
                        <div key={i.id} className="p-2.5 bg-emerald-50 rounded-lg text-xs flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800">{i.kegiatan_pembinaan_nama || i.uraian}</p>
                            <p className="text-slate-500 mt-0.5">{[i.kategori, formatTanggal(i.tanggal)].filter(Boolean).join(' · ')}</p>
                          </div>
                          <Badge className="bg-emerald-100 text-emerald-700 text-[10px] shrink-0">−{i.poin_pengurangan} poin</Badge>
                        </div>
                      ))}
                    </CatatanSection>
                  )}

                  {uksList.length > 0 && (
                    <CatatanSection icon={Stethoscope} title={`Kunjungan UKS (${uksList.length})`} color="text-teal-600">
                      {uksList.map((u) => (
                        <div key={u.id} className="p-2.5 bg-teal-50 rounded-lg text-xs">
                          <p className="font-semibold text-slate-800">{u.keluhan}</p>
                          <p className="text-slate-500 mt-0.5">{[u.diagnosa, u.penanganan, formatTanggal(u.tanggal)].filter(Boolean).join(' · ')}</p>
                        </div>
                      ))}
                    </CatatanSection>
                  )}
                </>
              )}
            </TabsContent>

            <TabsContent value="nilai" className="mt-3">
              {nilaiSorted.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <BookOpen className="w-9 h-9 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">Belum ada data nilai</p>
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto border rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Mapel</th>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Jenis</th>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Semester</th>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Tahun Ajaran</th>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      {nilaiSorted.map((n) => (
                        <tr key={n.id} className="border-t">
                          <td className="px-3 py-2 text-slate-700">{n.mapel}</td>
                          <td className="px-3 py-2 text-slate-500">{n.jenis_penilaian || n.kategori || '-'}</td>
                          <td className="px-3 py-2 text-slate-500">{n.semester || '-'}</td>
                          <td className="px-3 py-2 text-slate-500">{n.tahun_ajaran || '-'}</td>
                          <td className="px-3 py-2 font-semibold text-slate-800">{n.nilai}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>

            <TabsContent value="keuangan" className="mt-3 space-y-3">
              <div className={`p-4 rounded-xl border ${keuanganStats.totalTunggakan > 0 ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
                <div className="flex items-center gap-2 mb-3">
                  <div className={`p-2 rounded-lg ${keuanganStats.totalTunggakan > 0 ? 'bg-red-500' : 'bg-emerald-500'}`}>
                    <Wallet className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-700">Ringkasan Keuangan</p>
                    <p className="text-xs text-slate-500">Status pembayaran selama bersekolah</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div>
                    <p className="text-xs text-slate-500">Total Dibayar</p>
                    <p className="font-bold text-emerald-600 text-sm">{formatRupiah(keuanganStats.totalBayar)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Tunggakan</p>
                    <p className={`font-bold text-sm ${keuanganStats.totalTunggakan > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                      {formatRupiah(keuanganStats.totalTunggakan)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Transaksi</p>
                    <p className="font-bold text-slate-700 text-sm">{keuanganList.length}</p>
                  </div>
                </div>
              </div>

              {keuanganSorted.length === 0 ? (
                <div className="text-center py-8 text-slate-400">
                  <Wallet className="w-9 h-9 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">Belum ada transaksi keuangan</p>
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto border rounded-lg">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 sticky top-0">
                      <tr>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Tanggal</th>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Tipe</th>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Uraian</th>
                        <th className="text-right font-semibold text-slate-500 px-3 py-2">Jumlah</th>
                        <th className="text-left font-semibold text-slate-500 px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {keuanganSorted.map((k) => (
                        <tr key={k.id} className="border-t">
                          <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                            {k.tanggal ? formatDateFns(new Date(k.tanggal), 'd MMM yy', { locale: idLocale }) : '-'}
                          </td>
                          <td className="px-3 py-2 text-slate-500">{k.tipe_transaksi || k.kategori || '-'}</td>
                          <td className="px-3 py-2 text-slate-700">{k.uraian || '-'}</td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-800 whitespace-nowrap">{formatRupiah(k.jumlah)}</td>
                          <td className="px-3 py-2">
                            <Badge className={k.status_bayar === 'Lunas' || !k.status_bayar ? 'bg-green-100 text-green-700 text-[10px]' : 'bg-red-100 text-red-700 text-[10px]'}>
                              {k.status_bayar || 'Lunas'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>
            </div>
          </Tabs>

          <div className="flex-shrink-0 flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-slate-100 bg-white">
            <div className="flex flex-wrap gap-2">
              {siswaKeluar && canEdit && onEdit && (
                <Button size="sm" variant="outline" onClick={() => onEdit(siswa)}>
                  <Edit2 className="w-4 h-4 mr-1.5" /> Edit
                </Button>
              )}
              {siswaKeluar && canEdit && onKembali && (
                <Button size="sm" variant="outline" className="text-emerald-600 border-emerald-200 hover:bg-emerald-50" onClick={() => onKembali(siswa)}>
                  <LogIn className="w-4 h-4 mr-1.5" /> Kembali Masuk
                </Button>
              )}
              {siswaKeluar && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-rose-600 border-rose-200 hover:bg-rose-50"
                  onClick={() => setSuratMode(suratUri ? 'arsip' : 'generate')}
                >
                  <FileText className="w-4 h-4 mr-1.5" /> {suratUri ? 'Surat Mutasi' : 'Buat Surat Mutasi'}
                </Button>
              )}
            </div>
            <Button size="sm" variant="outline" onClick={onClose}>Tutup</Button>
          </div>
        </DialogContent>
      </Dialog>

      {showFoto && <SiswaFotoViewer siswa={siswa} onClose={() => setShowFoto(false)} />}

      {bundles && (
        <BukuIndukPreviewDialog
          open={!!bundles}
          bundles={bundles}
          defaultDownload="gabungan"
          onClose={() => setBundles(null)}
        />
      )}

      {suratMode === 'generate' && siswaKeluar && (
        <SuratMutasiDialog
          jenis="keluar"
          siswa={siswa}
          mutasi={siswaKeluar}
          onClose={() => setSuratMode(null)}
          onSaved={(uri) => { setSuratUri(uri); setSuratMode('arsip'); }}
        />
      )}

      {suratMode === 'arsip' && siswaKeluar && (suratUri || siswaKeluar.surat_pdf_uri) && (
        <SuratArsipDialog
          jenis="keluar"
          nama={siswa.nama}
          fileUri={suratUri || siswaKeluar.surat_pdf_uri}
          onClose={() => setSuratMode(null)}
          onRegenerate={() => setSuratMode('generate')}
        />
      )}
    </>
  );
}