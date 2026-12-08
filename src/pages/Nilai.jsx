import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { BookOpen, Plus, Search, TrendingUp, Calculator, CheckCircle, XCircle, Award, Users, User, FileText, Loader2, RefreshCw } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/alert-dialog-confirm";
import AnalisisNilai from "@/components/nilai/AnalisisNilai";
import PengelolaanNilai from "@/components/nilai/PengelolaanNilai";
import TkaTab from "@/components/nilai/TkaTab";
import NilaiCardList from "@/components/nilai/NilaiCardList";
import NilaiEditSheet from "@/components/nilai/NilaiEditSheet";
import PtsTab from "@/components/nilai/PtsTab";
import PtsGuruView from "@/components/nilai/PtsGuruView";
import { useToast } from "@/components/ui/use-toast";
import { useActiveAcademicYear } from '@/context/ActiveAcademicYearContext';
import { fetchAllNilai, fetchNilai } from '@/lib/nilaiLoad';
import { semesterAktifSekarang, semesterTerkunci as hitungSemesterTerkunci } from '@/lib/semesterAktif';
import { konversiNilai, konversiAktifRecord } from '@/lib/nilaiKonversi';

// Hitung ulang hasil konversi dari parameter rentang yang tersimpan pada record,
// sehingga mengubah nilai asli tidak menghapus riwayat konversinya.
const konversiUlangRecord = (rec, nilaiAsli) => {
  const k = rec?.konversi;
  if (!k || typeof k.asli_min !== 'number' || typeof k.asli_max !== 'number') return null;
  return konversiNilai(nilaiAsli, {
    aktif: true, asliMin: k.asli_min, asliMax: k.asli_max,
    targetMin: k.target_min, targetMax: k.target_max,
  });
};

// Daftar mapel lama — hanya dipakai sebagai cadangan jika data Mapel kosong
const MAPEL_FALLBACK = [
  "PAI", "Bahasa Indonesia", "Matematika", "IPA", "IPS",
  "Bahasa Inggris", "PJOK", "Seni Musik", "Seni Rupa",
  "Akidah Akhlak", "BTAQ"
];

const TABS = [
  { key: 'input', label: 'Input Nilai', icon: BookOpen },
  { key: 'analisis', label: 'Analisis', icon: TrendingUp },
  { key: 'pengelolaan', label: 'Pengelolaan', icon: Calculator },
  { key: 'pts', label: 'PTS', icon: FileText },
];

export default function Nilai() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('input');
  const [isOpen, setIsOpen] = useState(false);
  const [editingData, setEditingData] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKelas, setFilterKelas] = useState('all');
  const [filterMapel, setFilterMapel] = useState('all');
  const [filterJenisPenilaian, setFilterJenisPenilaian] = useState('all');
  const [filterKelasInput, setFilterKelasInput] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [sheetRow, setSheetRow] = useState(null);
  const [inputChoiceOpen, setInputChoiceOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { activeAcademicYear, pengaturan } = useActiveAcademicYear();
  const semesterAktif = semesterAktifSekarang(pengaturan);
  const { data: pengaturanList = [] } = useQuery({ queryKey: ['pengaturan-aplikasi'], queryFn: () => base44.entities.PengaturanAplikasi.list(), staleTime: 300000 });
  const kkmPts = Number(pengaturanList[0]?.kkm_pts) || 75;

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(console.error);
  }, []);

  // Default tahun_ajaran ke tahun ajaran aktif
  useEffect(() => {
    if (activeAcademicYear) {
      setFormData(prev => prev.tahun_ajaran ? prev : { ...prev, tahun_ajaran: activeAcademicYear });
    }
  }, [activeAcademicYear]);

  const userRole = currentUser?.role || 'guru';
  const canEdit = ['admin', 'guru', 'tu', 'kepsek', 'operator'].includes(userRole);
  const isGuruRole = userRole === 'guru';

  const [formData, setFormData] = useState({
    siswa_id: '', nis: '', nama_siswa: '', kelas_id: '', nama_kelas: '',
    mapel: '', semester: semesterAktif, tahun_ajaran: '', kategori: '', jenis_penilaian: '',
    kompetensi_bab: '', nilai: '', kkm: 75, status_ketuntasan: '', nama_guru: ''
  });

  // Semester yang belum aktif pada tahun ajaran berjalan tidak boleh dipilih
  const semesterTerkunci = hitungSemesterTerkunci(pengaturan, formData.tahun_ajaran || activeAcademicYear, activeAcademicYear);

  const { data: siswaList = [] } = useQuery({ queryKey: ['siswa'], queryFn: () => base44.entities.Siswa.filter({ status: 'Aktif' }) });
  const { data: kelasList = [] } = useQuery({ queryKey: ['kelas'], queryFn: () => base44.entities.Kelas.list('nama_kelas') });
  const { data: guruList = [] } = useQuery({ queryKey: ['guru'], queryFn: () => base44.entities.Guru.list('nama'), staleTime: 60000 });
  const { data: mapelList = [] } = useQuery({ queryKey: ['mapel'], queryFn: () => base44.entities.Mapel.list('nama'), staleTime: 60000 });
  const opsiTahunAjaran = [...new Set([...kelasList.map(k => k.tahun_ajaran).filter(Boolean), activeAcademicYear, formData.tahun_ajaran].filter(Boolean))].sort().reverse();

  const guruData = guruList.find(g => g.email === currentUser?.email);

  // Akses Tab TKA: Admin/TU/Kepsek, Guru Wali Kelas 9, atau Guru Waka Kurikulum/Kesiswaan
  const tugasTambahanLc = String(guruData?.tugas_tambahan || '').toLowerCase();
  const isWakaTKA = userRole === 'guru' && tugasTambahanLc.includes('waka') && (tugasTambahanLc.includes('kurikulum') || tugasTambahanLc.includes('kesiswaan'));
  const isWaliKelas9TKA = userRole === 'guru' && kelasList.some(k =>
    String(k.nama_kelas || '').trim().startsWith('9') &&
    (k.wali_kelas === guruData?.nama || k.wali_kelas === currentUser?.full_name)
  );
  const canAccessTKA = ['admin', 'tu', 'kepsek'].includes(userRole) || isWakaTKA || isWaliKelas9TKA;
  const tabs = [...TABS, ...(canAccessTKA ? [{ key: 'tka', label: 'TKA', icon: Award }] : [])];

  // Fetch Pembelajaran assignments for guru
  const { data: pembelajaranGuru = [], isSuccess: pembelajaranGuruLoaded } = useQuery({
    queryKey: ['pembelajaran-guru', guruData?.id],
    queryFn: () => base44.entities.Pembelajaran.filter({ guru_id: guruData?.id }),
    enabled: isGuruRole && !!guruData?.id,
    staleTime: 60000,
  });

  const assignedKelasIds = useMemo(() => isGuruRole ? [...new Set(pembelajaranGuru.map(p => p.kelas_id))] : [], [isGuruRole, pembelajaranGuru]);
  const assignedMapel = useMemo(() => isGuruRole ? [...new Set(pembelajaranGuru.map(p => p.mapel))] : [], [isGuruRole, pembelajaranGuru]);
  const availableKelas = isGuruRole ? kelasList.filter(k => assignedKelasIds.includes(k.id)) : kelasList;
  // Daftar mapel dinamis dari data Mapel terdaftar (fallback ke daftar lama jika kosong)
  const daftarMapel = useMemo(() => {
    const nama = [...new Set(mapelList.map(m => m?.nama).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return nama.length > 0 ? nama : MAPEL_FALLBACK;
  }, [mapelList]);
  const availableMapel = isGuruRole ? assignedMapel : daftarMapel;

  // Data Pembelajaran seluruh kelas (untuk auto Nama Guru pada akun non-Guru)
  const { data: pembelajaranAll = [] } = useQuery({
    queryKey: ['pembelajaran-list-pts'],
    queryFn: () => base44.entities.Pembelajaran.list(),
    enabled: !isGuruRole,
    staleTime: 300000,
  });

  // Nama guru pengampu dari pasangan tugas Pembelajaran (kelas + mapel)
  const namaGuruPengampu = (kelasId, mapel) => {
    if (isGuruRole) return guruData?.nama || '';
    const p = pembelajaranAll.find(x => x.kelas_id === kelasId && x.mapel === mapel);
    return p?.nama_guru || '';
  };

  // Mapel yang diampu pada kelas terpilih (akun Guru: hanya pasangan dari Pembelajaran)
  const mapelUntukKelas = (kelasId) => {
    if (!isGuruRole) return daftarMapel;
    if (!kelasId) return assignedMapel;
    return [...new Set(pembelajaranGuru.filter(p => p.kelas_id === kelasId).map(p => p.mapel))];
  };

  const { data: nilaiList = [], isLoading, isError: nilaiError, refetch: refetchNilai } = useQuery({
    // Guru: filter di sisi server (hanya kelas & mapel yang diampu) — tidak memuat seluruh koleksi
    // Admin/TU: seluruh data dibutuhkan tab lintas tahun; dibagikan satu cache dengan Analisis & Pengelolaan
    queryKey: isGuruRole
      ? ['nilai', 'guru', assignedKelasIds.join(','), assignedMapel.join(',')]
      : ['nilai', 'all'],
    queryFn: () => isGuruRole
      ? fetchNilai({ kelas_id: { $in: assignedKelasIds }, mapel: { $in: assignedMapel } })
      : fetchAllNilai(),
    // Tunggu data penugasan selesai termuat agar daftar nilai tidak di-fetch dua kali (rate limit)
    enabled: !isGuruRole || (!!currentUser && !!guruData && pembelajaranGuruLoaded),
    staleTime: 60000,
  });

  const pesanError = (err) => err?.response?.data?.detail || err?.message || 'Terjadi kesalahan pada server';

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Nilai.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['nilai'] }); resetForm(); },
    onError: (err) => { toast({ title: 'Gagal menyimpan nilai', description: pesanError(err), variant: 'destructive' }); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Nilai.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['nilai'] }); resetForm(); },
    onError: (err) => { toast({ title: 'Gagal menyimpan nilai', description: pesanError(err), variant: 'destructive' }); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Nilai.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['nilai'] }); setDeleteConfirmOpen(false); setDeleteId(null); },
  });

  const resetForm = () => {
    setFormData({ siswa_id: '', nis: '', nama_siswa: '', kelas_id: '', nama_kelas: '', mapel: '', semester: semesterAktif, tahun_ajaran: activeAcademicYear || '', kategori: '', jenis_penilaian: '', kompetensi_bab: '', nilai: '', kkm: 75, status_ketuntasan: '', nama_guru: '' });
    setEditingData(null);
    setIsOpen(false);
  };

  const handleSiswaChange = (siswaId) => {
    const siswa = siswaList.find(s => s.id === siswaId);
    if (!siswa) return;
    // Mapel yang bisa dipilih mengikuti penugasan Pembelajaran di kelas siswa tersebut
    const mapelBoleh = mapelUntukKelas(siswa.kelas_id);
    const mapelDipakai = formData.mapel && mapelBoleh.includes(formData.mapel) ? formData.mapel : '';
    setFormData({
      ...formData, siswa_id: siswaId, nis: siswa.nis, nama_siswa: siswa.nama,
      kelas_id: siswa.kelas_id, nama_kelas: siswa.nama_kelas,
      mapel: mapelDipakai, nama_guru: namaGuruPengampu(siswa.kelas_id, mapelDipakai),
    });
  };

  // Pilihan mapel menentukan Nama Guru otomatis (dari data Pembelajaran)
  const handleMapelChangeSiswa = (mapel) => {
    setFormData(prev => ({ ...prev, mapel, nama_guru: namaGuruPengampu(prev.kelas_id, mapel) }));
  };

  const handleNilaiChange = (nilai) => {
    const value = batasiNilai(nilai);
    setFormData({
      ...formData, nilai: value,
      status_ketuntasan: value === '' ? '' : (Number(value) >= kkmPts ? 'Tuntas' : 'Belum Tuntas'),
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.siswa_id || !formData.mapel) {
      toast({ title: 'Lengkapi data', description: 'Siswa dan Mata Pelajaran wajib dipilih.', variant: 'destructive' });
      return;
    }
    if (!formData.kategori) {
      toast({ title: 'Kategori Nilai wajib dipilih', description: 'Pilih kategori Nilai Harian atau Nilai Ujian sebelum menyimpan.', variant: 'destructive' });
      return;
    }
    const isHarian = formData.kategori === 'Nilai Harian';
    if (isHarian && !String(formData.kompetensi_bab || '').trim()) {
      toast({ title: 'Label Nilai wajib diisi', description: 'Isi label BAB/materi untuk Nilai Harian (contoh: Nilai BAB 1).', variant: 'destructive' });
      return;
    }
    if (!isHarian && !formData.jenis_penilaian) {
      toast({ title: 'Jenis Penilaian wajib dipilih', description: 'Pilih jenis Nilai Ujian (PTS/PAS/US/UP) sebelum menyimpan.', variant: 'destructive' });
      return;
    }
    const labelHarian = isHarian ? String(formData.kompetensi_bab || '').trim() : '';
    const nilaiAsli = Number(formData.nilai);
    const hasilKonversi = konversiUlangRecord(editingData, nilaiAsli);
    const nilaiKonversi = hasilKonversi ? hasilKonversi.bulat : nilaiAsli;
    const nilaiPakai = konversiAktifRecord(editingData) ? nilaiKonversi : nilaiAsli;
    const payload = {
      ...formData,
      jenis_penilaian: isHarian ? 'Harian' : formData.jenis_penilaian,
      kompetensi_bab: labelHarian,
      label: labelHarian,
      nilai: nilaiAsli, nilai_asli: nilaiAsli, nilai_konversi: nilaiKonversi,
      nilai_konversi_desimal: hasilKonversi ? hasilKonversi.desimal : nilaiAsli,
      status_ketuntasan: nilaiPakai >= kkmPts ? 'Tuntas' : 'Belum Tuntas',
      kkm: kkmPts, tahun_ajaran: formData.tahun_ajaran || activeAcademicYear || '',
    };
    if (editingData) updateMutation.mutate({ id: editingData.id, data: payload });
    else createMutation.mutate(payload);
  };

  const handleEdit = (data) => {
    setEditingData(data);
    setFormData({
      ...data, nama_guru: data.nama_guru || '',
      kategori: data.kategori || (['Harian', 'Ulangan Harian', 'Tugas', 'Praktik'].includes(data.jenis_penilaian) ? 'Nilai Harian' : 'Nilai Ujian'),
    });
    setIsOpen(true);
  };

  // Simpan dari Bottom Sheet (edit cepat nilai)
  const handleSheetSave = (nilai) => {
    if (!sheetRow) return;
    const numNilai = Number(batasiNilai(nilai) || 0);
    const hasilKonversi = konversiUlangRecord(sheetRow, numNilai);
    const nilaiKonversi = hasilKonversi ? hasilKonversi.bulat : numNilai;
    const nilaiPakai = konversiAktifRecord(sheetRow) ? nilaiKonversi : numNilai;
    updateMutation.mutate({
      id: sheetRow.id,
      data: {
        ...sheetRow, nilai: numNilai, nilai_asli: numNilai, nilai_konversi: nilaiKonversi,
        nilai_konversi_desimal: hasilKonversi ? hasilKonversi.desimal : numNilai,
        status_ketuntasan: nilaiPakai >= kkmPts ? 'Tuntas' : 'Belum Tuntas',
      }
    });
    setSheetRow(null);
  };

  // Batas nilai 0–100: guru tidak bisa menginput nilai di atas 100
  const batasiNilai = (nilai) => {
    if (nilai === '' || nilai === null || nilai === undefined) return '';
    const num = Number(nilai);
    if (isNaN(num)) return '';
    return String(Math.min(100, Math.max(0, num)));
  };
  const filteredData = nilaiList.filter(item => {
    const matchSearch = item.nama_siswa?.toLowerCase().includes(searchQuery.toLowerCase()) || item.nis?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchKelas = filterKelas === 'all' || item.kelas_id === filterKelas;
    const matchMapel = filterMapel === 'all' || item.mapel === filterMapel;
    const matchJenis = filterJenisPenilaian === 'all' || item.jenis_penilaian === filterJenisPenilaian;
    return matchSearch && matchKelas && matchMapel && matchJenis;
  });

  const totalSiswa = filteredData.length;
  const totalTuntas = filteredData.filter(n => n.status_ketuntasan === 'Tuntas').length;
  const totalBelumTuntas = filteredData.filter(n => n.status_ketuntasan === 'Belum Tuntas').length;
  const persentaseTuntas = totalSiswa > 0 ? ((totalTuntas / totalSiswa) * 100).toFixed(1) : 0;

  const filteredSiswaForInput = (filterKelasInput
    ? siswaList.filter(s => s.kelas_id === filterKelasInput)
    : isGuruRole
      ? siswaList.filter(s => assignedKelasIds.includes(s.kelas_id))
      : siswaList
  ).sort((a, b) => a.nama.localeCompare(b.nama));

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header — App Bar Style */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-amber-100 rounded-full flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-900 leading-tight">Nilai Siswa</h1>
              <p className="text-xs text-slate-500 font-medium">Tahun Ajaran {activeAcademicYear || '-'}</p>
            </div>
          </div>

        </div>

        {/* Tab Navigation — grid 2 kolom di mobile agar rapi tanpa geser */}
        <div className="grid grid-cols-2 sm:flex sm:flex-nowrap sm:gap-1.5 gap-2 mb-5 bg-white border border-slate-200 p-1.5 sm:p-1 rounded-2xl shadow-sm sm:w-fit max-w-full">
          {tabs.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 justify-center px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab.key
                    ? 'bg-amber-500 text-white shadow-md shadow-amber-500/25'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Status pemuatan / kegagalan data nilai — berlaku untuk seluruh tampilan Nilai */}
        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-white border border-slate-200 rounded-xl px-3 py-2 mb-4">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat data nilai…
          </div>
        )}
        {nilaiError && (
          <div className="flex items-center justify-between gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-4">
            <span>Gagal memuat data nilai. Periksa koneksi lalu coba lagi.</span>
            <button onClick={() => refetchNilai()} className="inline-flex items-center gap-1 font-semibold text-amber-700">
              <RefreshCw className="w-3.5 h-3.5" /> Coba lagi
            </button>
          </div>
        )}

        {activeTab === 'analisis' && <AnalisisNilai />}
        {activeTab === 'pengelolaan' && <PengelolaanNilai userRole={userRole} />}
        {activeTab === 'tka' && <TkaTab userRole={userRole} guruData={guruData} kelasList={kelasList} siswaList={siswaList} currentUser={currentUser} />}
        {activeTab === 'pts' && (isGuruRole
          ? <PtsGuruView activeAcademicYear={activeAcademicYear} />
          : <PtsTab nilaiList={nilaiList} siswaList={siswaList} kelasList={kelasList} availableKelas={availableKelas} activeAcademicYear={activeAcademicYear} />)}

        {activeTab === 'input' && (
          <div className="space-y-5">
            {canEdit && (
              <>
                <Dialog open={isOpen} onOpenChange={setIsOpen}>
                  <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto max-md:overflow-x-hidden">
                    <DialogHeader><DialogTitle>{editingData ? 'Edit Nilai' : 'Input Nilai Baru'}</DialogTitle></DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div>
                        <Label className="text-xs text-slate-500">Filter Kelas</Label>
                        <Select value={filterKelasInput} onValueChange={setFilterKelasInput}>
                          <SelectTrigger className="mt-1"><SelectValue placeholder="Semua Kelas" /></SelectTrigger>
                          <SelectContent>
                            {availableKelas.map(k => <SelectItem key={k.id} value={k.id}>{k.nama_kelas}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs text-slate-500">Siswa</Label>
                        <Select value={formData.siswa_id} onValueChange={handleSiswaChange}>
                          <SelectTrigger className="mt-1"><SelectValue placeholder="Pilih Siswa" /></SelectTrigger>
                          <SelectContent>
                            {filteredSiswaForInput.map(s => <SelectItem key={s.id} value={s.id}>{s.nama} - {s.nama_kelas}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <Label className="text-xs text-slate-500">Mata Pelajaran</Label>
                          <Select value={formData.mapel} onValueChange={handleMapelChangeSiswa}>
                            <SelectTrigger className="mt-1"><SelectValue placeholder="Pilih" /></SelectTrigger>
                            <SelectContent>{mapelUntukKelas(formData.kelas_id).map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">Kategori Nilai</Label>
                          <Select value={formData.kategori} onValueChange={(v) => setFormData({...formData, kategori: v, jenis_penilaian: v === 'Nilai Harian' ? 'Harian' : ''})}>
                            <SelectTrigger className="mt-1"><SelectValue placeholder="Pilih" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Nilai Harian">Nilai Harian</SelectItem>
                              <SelectItem value="Nilai Ujian">Nilai Ujian</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <Label className="text-xs text-slate-500">Semester (Otomatis)</Label>
                          <Select value={formData.semester} onValueChange={(v) => setFormData({...formData, semester: v})}>
                            <SelectTrigger className="mt-1"><SelectValue placeholder="Pilih" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Ganjil" disabled={semesterTerkunci === 'Ganjil'}>Ganjil{semesterTerkunci === 'Ganjil' ? ' (belum aktif)' : ''}</SelectItem>
                              <SelectItem value="Genap" disabled={semesterTerkunci === 'Genap'}>Genap{semesterTerkunci === 'Genap' ? ' (belum aktif)' : ''}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">Tahun Ajaran</Label>
                          <Select value={formData.tahun_ajaran} onValueChange={(v) => setFormData({...formData, tahun_ajaran: v})}>
                            <SelectTrigger className="mt-1"><SelectValue placeholder="Pilih" /></SelectTrigger>
                            <SelectContent>{opsiTahunAjaran.map(ta => <SelectItem key={ta} value={ta}>{ta}</SelectItem>)}</SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs text-slate-500">Nama Guru (Otomatis dari Pembelajaran)</Label>
                        <Input value={formData.nama_guru || ''} disabled placeholder="Otomatis" className="mt-1 bg-slate-50" />
                      </div>
                      {formData.kategori === 'Nilai Harian' && (
                        <div>
                          <Label className="text-xs text-slate-500">Label Nilai (Bebas — mis. Nilai BAB 1, Nilai BAB 2)</Label>
                          <Input className="mt-1" value={formData.kompetensi_bab} onChange={(e) => setFormData({...formData, kompetensi_bab: e.target.value})} placeholder="Contoh: Nilai BAB 1" />
                        </div>
                      )}
                      {formData.kategori === 'Nilai Ujian' && (
                        <div>
                          <Label className="text-xs text-slate-500">Jenis Penilaian Ujian</Label>
                          <Select value={formData.jenis_penilaian} onValueChange={(v) => setFormData({...formData, jenis_penilaian: v})}>
                            <SelectTrigger className="mt-1"><SelectValue placeholder="Pilih" /></SelectTrigger>
                            <SelectContent>
                              {['PTS','PAS','US','UP'].map(j => <SelectItem key={j} value={j}>{j === 'US' ? 'US (Ujian Sekolah)' : j === 'UP' ? 'UP (Ujian Praktik)' : j}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                      <div className="grid gap-4 grid-cols-3">
                        <div>
                          <Label className="text-xs text-slate-500">Nilai</Label>
                          <Input type="number" min="0" max="100" value={formData.nilai} onChange={(e) => handleNilaiChange(e.target.value)} required className="mt-1 text-center font-bold text-lg" />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">KKM (Global)</Label>
                          <Input type="number" value={kkmPts} disabled className="mt-1 bg-slate-50 font-semibold" />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">Status</Label>
                          <div className={`mt-1 h-9 rounded-lg flex items-center justify-center gap-1.5 text-xs font-semibold ${
                            formData.status_ketuntasan === 'Tuntas' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : formData.status_ketuntasan === 'Belum Tuntas' ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-slate-50 text-slate-400 border border-slate-200'
                          }`}>
                            {formData.status_ketuntasan === 'Tuntas' ? <CheckCircle className="w-3.5 h-3.5" /> : formData.status_ketuntasan === 'Belum Tuntas' ? <XCircle className="w-3.5 h-3.5" /> : null}
                            {formData.status_ketuntasan || '-'}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:gap-3 pt-2">
                        <Button type="button" variant="outline" onClick={resetForm} className="w-full h-11 sm:flex-1">Batal</Button>
                        <Button type="submit" className="w-full h-11 sm:flex-1 bg-amber-500 hover:bg-amber-600 text-white" disabled={createMutation.isPending || updateMutation.isPending}>
                          {(createMutation.isPending || updateMutation.isPending) ? (
                            <>
                              <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Menyimpan…
                            </>
                          ) : (editingData ? 'Simpan' : 'Tambah')}
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              </>
            )}

            {isGuruRole && assignedKelasIds.length === 0 && (
              <Card className="border-0 shadow-sm">
                <CardContent className="p-8 text-center">
                  <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-700 font-medium">Belum ada penugasan pembelajaran</p>
                  <p className="text-slate-400 text-sm mt-1">Hubungi admin untuk penugasan mapel & kelas.</p>
                </CardContent>
              </Card>
            )}

            {/* Ringkasan Data — kartu scroll horizontal */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-4 mb-4">
              <p className="text-sm font-semibold text-slate-700 mb-3">Ringkasan Data</p>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 snap-x">
                {[
                  { label: 'Total Data', val: totalSiswa, text: 'text-slate-800', bar: 'bg-blue-500' },
                  { label: 'Tuntas', val: totalTuntas, text: 'text-emerald-600', bar: 'bg-emerald-500' },
                  { label: 'Blm Tuntas', val: totalBelumTuntas, text: 'text-red-500', bar: 'bg-red-500' },
                  { label: 'Ketuntasan', val: `${persentaseTuntas}%`, text: 'text-amber-500', bar: 'bg-amber-500' },
                ].map(s => (
                  <div key={s.label} className="min-w-[120px] flex-none bg-white border border-slate-200 rounded-2xl p-3 shadow-sm snap-start">
                    <div className="text-slate-500 text-xs mb-1">{s.label}</div>
                    <div className={`text-2xl font-bold ${s.text}`}>{s.val}</div>
                    <div className={`mt-2 w-6 h-1 ${s.bar} rounded-full`} />
                  </div>
                ))}
              </div>
            </div>

            {/* Pencarian & Filter — sticky, app style */}
            <div className="sticky top-0 z-20 bg-slate-50/95 backdrop-blur py-3 mb-3 shadow-sm border-b border-slate-200">
              <div className="relative mb-3">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <Input placeholder="Cari siswa atau NIS..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 pr-4 py-2.5 h-auto rounded-xl bg-white border-slate-300" />
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                <Select value={filterKelas} onValueChange={setFilterKelas}>
                  <SelectTrigger className="flex-none h-auto rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm w-auto">
                    <SelectValue placeholder="Kelas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Kelas</SelectItem>
                    {availableKelas.map(k => <SelectItem key={k.id} value={k.id}>{k.nama_kelas}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={filterMapel} onValueChange={setFilterMapel}>
                  <SelectTrigger className="flex-none h-auto rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm w-auto">
                    <SelectValue placeholder="Mapel" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Mapel</SelectItem>
                    {availableMapel.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={filterJenisPenilaian} onValueChange={setFilterJenisPenilaian}>
                  <SelectTrigger className="flex-none h-auto rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm w-auto">
                    <SelectValue placeholder="Jenis" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Jenis</SelectItem>
                    {['Harian','PTS','PAS','US','UP'].map(j => <SelectItem key={j} value={j}>{j}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Daftar Siswa — kartu app style */}
            <div className="pb-24">
              <NilaiCardList
                data={filteredData}
                canEdit={canEdit}
                onEdit={(row) => setSheetRow(row)}
                loading={isLoading}
              />
            </div>

            <ConfirmDialog
              open={deleteConfirmOpen}
              onOpenChange={setDeleteConfirmOpen}
              onConfirm={() => deleteId && deleteMutation.mutate(deleteId)}
              title="Hapus Data Nilai"
              description="Apakah Anda yakin ingin menghapus data nilai ini?"
            />

            {/* Bottom Sheet — Detail & Edit Nilai */}
            <NilaiEditSheet
              row={sheetRow}
              open={!!sheetRow}
              onOpenChange={(v) => !v && setSheetRow(null)}
              onSave={handleSheetSave}
              onDelete={(row) => { setSheetRow(null); setDeleteId(row.id); setDeleteConfirmOpen(true); }}
            />

            {/* Dialog pilih mode input nilai */}
            <Dialog open={inputChoiceOpen} onOpenChange={setInputChoiceOpen}>
              <DialogContent className="w-[95vw] max-w-sm">
                <DialogHeader><DialogTitle>Tambah Nilai</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <button
                    className="w-full flex items-center gap-3 p-4 rounded-2xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50 transition-colors text-left"
                    onClick={() => { setInputChoiceOpen(false); resetForm(); setIsOpen(true); }}
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-blue-500" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">Input Nilai Per Siswa</p>
                      <p className="text-xs text-slate-500">Tambah nilai untuk satu siswa</p>
                    </div>
                  </button>
                  <button
                    className="w-full flex items-center gap-3 p-4 rounded-2xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50 transition-colors text-left"
                    onClick={() => {
                      setInputChoiceOpen(false);
                      navigate('/InputNilaiKelas');
                    }}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
                      <Users className="w-5 h-5 text-emerald-500" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">Input Nilai Per Kelas</p>
                      <p className="text-xs text-slate-500">Tambah nilai seluruh siswa satu kelas</p>
                    </div>
                  </button>
                </div>
              </DialogContent>
            </Dialog>

            {/* FAB — Tambah Nilai */}
            {canEdit && (
              <button
                onClick={() => setInputChoiceOpen(true)}
                className="fixed bottom-20 lg:bottom-8 right-4 lg:right-8 z-40 w-14 h-14 bg-amber-500 text-white rounded-2xl shadow-[0_8px_16px_rgba(245,158,11,0.35)] flex items-center justify-center active:scale-95 transition-transform"
                title="Tambah Nilai"
              >
                <Plus className="w-6 h-6" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}