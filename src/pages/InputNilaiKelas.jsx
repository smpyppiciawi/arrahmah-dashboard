import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, Users, Eye, Printer, Pencil, Save } from 'lucide-react';
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from '@/lib/AuthContext';
import { useActiveAcademicYear } from '@/context/ActiveAcademicYearContext';
import { fetchNilai } from '@/lib/nilaiLoad';
import KelasMetaStrip from "@/components/nilai/KelasMetaStrip";
import KelasNilaiInputArea from "@/components/nilai/KelasNilaiInputArea";
import KonversiTingkatDialog from "@/components/nilai/KonversiTingkatDialog";
import RerataNilaiBar from "@/components/nilai/RerataNilaiBar";
import ModeLihatNilaiKelas from "@/components/nilai/ModeLihatNilaiKelas";
import RerataLihatNilai from "@/components/nilai/RerataLihatNilai";
import { susunLihatNilai } from '@/lib/lihatNilaiKelas';
import { cetakLeggerNilai } from '@/lib/leggerNilaiCetak';
import { KONVERSI_KOSONG, validasiKonversi, konversiNilai, hitungPQ, konversiDariRecord, samaKonversi, filterKonversiNilai, konversiAktifRecord } from '@/lib/nilaiKonversi';
import { filterKonversiTingkat, hitungRentangAsli } from '@/lib/konversiTingkat';
import { semesterAktifSekarang, semesterTerkunci as hitungSemesterTerkunci } from '@/lib/semesterAktif';
import { tingkatDariNamaKelas } from '@/lib/labelHarian';
import { useLabelHarian } from '@/hooks/useLabelHarian';
import { sinkronStrukturSetingkat } from '@/lib/sinkronSetingkat';

// Daftar mapel lama — hanya dipakai sebagai cadangan jika data Mapel kosong
const MAPEL_FALLBACK = [
  "PAI", "Bahasa Indonesia", "Matematika", "IPA", "IPS",
  "Bahasa Inggris", "PJOK", "Seni Musik", "Seni Rupa",
  "Akidah Akhlak", "BTAQ"
];

const JENIS_HARIAN = ['Harian', 'Ulangan Harian', 'Tugas', 'Praktik'];

/**
 * Halaman Input Nilai Per Kelas (sebelumnya berupa popup).
 * Fungsi & fitur sama: isian kelas, kolom Nilai Harian per BAB, konversi rentang,
 * rerata, serta simpan massal. Hanya tampilannya yang menjadi halaman penuh.
 */
export default function InputNilaiKelas() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { activeAcademicYear, pengaturan } = useActiveAcademicYear();

  const semesterAktif = semesterAktifSekarang(pengaturan);
  const kkmPts = Number(pengaturan?.kkm_pts) || 75;

  const [kelasFormData, setKelasFormData] = useState({
    kelas_id: '', mapel: '', kategori: '', jenis_penilaian: '',
    semester: semesterAktif, tahun_ajaran: activeAcademicYear || '', nama_guru: ''
  });
  const [kelasNilaiData, setKelasNilaiData] = useState([]);
  const [konversi, setKonversi] = useState(KONVERSI_KOSONG);
  const [activeLabelId, setActiveLabelId] = useState(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [modeLihat, setModeLihat] = useState(false);
  const [dialogKonversi, setDialogKonversi] = useState(false);
  const [menyimpanKonversi, setMenyimpanKonversi] = useState(false);
  const [editLihat, setEditLihat] = useState(false);
  const [draftLihat, setDraftLihat] = useState({});
  const [menyimpanLihat, setMenyimpanLihat] = useState(false);
  const lastComboRef = useRef('');

  const userRole = user?.role || 'guru';
  const isGuruRole = userRole === 'guru';
  const canEdit = ['admin', 'guru', 'tu', 'kepsek', 'operator'].includes(userRole);
  // Edit dari Mode Lihat: hanya admin & guru
  const bisaEditLihat = ['admin', 'guru'].includes(userRole);

  const { data: siswaList = [] } = useQuery({ queryKey: ['siswa'], queryFn: () => base44.entities.Siswa.filter({ status: 'Aktif' }) });
  const { data: kelasList = [] } = useQuery({ queryKey: ['kelas'], queryFn: () => base44.entities.Kelas.list('nama_kelas') });
  const { data: guruList = [] } = useQuery({ queryKey: ['guru'], queryFn: () => base44.entities.Guru.list('nama'), staleTime: 60000 });
  const { data: mapelList = [] } = useQuery({ queryKey: ['mapel'], queryFn: () => base44.entities.Mapel.list('nama'), staleTime: 60000 });

  const guruData = guruList.find(g => g.email === user?.email);

  const { data: pembelajaranGuru = [] } = useQuery({
    queryKey: ['pembelajaran-guru', guruData?.id],
    queryFn: () => base44.entities.Pembelajaran.filter({ guru_id: guruData?.id }),
    enabled: isGuruRole && !!guruData?.id,
    staleTime: 60000,
  });
  const { data: pembelajaranAll = [] } = useQuery({
    queryKey: ['pembelajaran-list-pts'],
    queryFn: () => base44.entities.Pembelajaran.list(),
    enabled: !isGuruRole,
    staleTime: 300000,
  });

  const assignedKelasIds = isGuruRole ? [...new Set(pembelajaranGuru.map(p => p.kelas_id))] : [];
  const assignedMapel = isGuruRole ? [...new Set(pembelajaranGuru.map(p => p.mapel))] : [];
  const availableKelas = isGuruRole ? kelasList.filter(k => assignedKelasIds.includes(k.id)) : kelasList;
  const daftarMapel = [...new Set(mapelList.map(m => m?.nama).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const mapelTersedia = daftarMapel.length > 0 ? daftarMapel : MAPEL_FALLBACK;

  const mapelUntukKelas = (kelasId) => {
    if (!isGuruRole) return mapelTersedia;
    if (!kelasId) return assignedMapel;
    return [...new Set(pembelajaranGuru.filter(p => p.kelas_id === kelasId).map(p => p.mapel))];
  };

  const namaGuruPengampu = (kelasId, mapel) => {
    if (isGuruRole) return guruData?.nama || '';
    const p = pembelajaranAll.find(x => x.kelas_id === kelasId && x.mapel === mapel);
    return p?.nama_guru || '';
  };

  const isHarianKategori = kelasFormData.kategori === 'Nilai Harian';
  const tahunTerpilih = kelasFormData.tahun_ajaran || activeAcademicYear || '';
  const semesterTerkunci = hitungSemesterTerkunci(pengaturan, tahunTerpilih, activeAcademicYear);
  const comboReady = !!kelasFormData.kelas_id && !!kelasFormData.mapel && !!kelasFormData.kategori
    && (isHarianKategori || !!kelasFormData.jenis_penilaian);

  // Default tahun ajaran mengikuti tahun ajaran aktif
  useEffect(() => {
    if (!activeAcademicYear) return;
    setKelasFormData(prev => ({ ...prev, tahun_ajaran: prev.tahun_ajaran || activeAcademicYear }));
  }, [activeAcademicYear]);

  // Semester yang belum aktif tidak boleh dipakai
  useEffect(() => {
    if (semesterTerkunci && kelasFormData.semester === semesterTerkunci) {
      setKelasFormData(prev => ({ ...prev, semester: semesterAktif }));
    }
  }, [semesterTerkunci, semesterAktif]);

  const comboKey = [kelasFormData.kategori, kelasFormData.jenis_penilaian, kelasFormData.kelas_id, kelasFormData.mapel, kelasFormData.semester, tahunTerpilih].join('|');

  const kelasTerpilih = kelasList.find(k => k.id === kelasFormData.kelas_id);
  const tingkatKelas = tingkatDariNamaKelas(kelasTerpilih?.nama_kelas);
  const kelasSatuTingkat = useMemo(
    () => kelasList.filter(k => tingkatDariNamaKelas(k.nama_kelas) === tingkatKelas),
    [kelasList, tingkatKelas]
  );

  const { data: existingForCombo = [], isFetching: memuatNilai } = useQuery({
    queryKey: ['nilai-kelas-input', comboKey],
    queryFn: () => fetchNilai({
      kelas_id: kelasFormData.kelas_id,
      mapel: kelasFormData.mapel,
      jenis_penilaian: isHarianKategori ? { $in: JENIS_HARIAN } : kelasFormData.jenis_penilaian,
      semester: kelasFormData.semester,
      tahun_ajaran: tahunTerpilih,
    }),
    enabled: comboReady && !modeLihat,
    staleTime: 30000,
  });

  // ===== Pengaturan konversi rentang: SATU setelan untuk seluruh rombel pada tingkat yang sama =====
  const konversiKey = [
    tingkatKelas, kelasFormData.mapel, kelasFormData.semester,
    tahunTerpilih, kelasFormData.kategori,
    isHarianKategori ? '' : kelasFormData.jenis_penilaian,
  ].join('|');

  const { data: konversiTersimpan = null, isFetching: memuatKonversi } = useQuery({
    queryKey: ['konversi-nilai', konversiKey],
    queryFn: async () => {
      const rows = await base44.entities.KonversiNilai.filter(filterKonversiTingkat({
        tingkat: tingkatKelas, mapel: kelasFormData.mapel,
        semester: kelasFormData.semester, tahun_ajaran: tahunTerpilih,
        kategori: kelasFormData.kategori,
        jenis_penilaian: isHarianKategori ? '' : kelasFormData.jenis_penilaian,
      }));
      if (rows[0]) return rows[0];
      // Setelan lama yang masih tersimpan per kelas dipakai sebagai titik awal
      const lama = await base44.entities.KonversiNilai.filter(filterKonversiNilai({
        kelas_id: kelasFormData.kelas_id, mapel: kelasFormData.mapel,
        semester: kelasFormData.semester, tahun_ajaran: tahunTerpilih,
        kategori: kelasFormData.kategori,
        jenis_penilaian: isHarianKategori ? '' : kelasFormData.jenis_penilaian,
      }));
      return lama[0] || null;
    },
    enabled: comboReady && !modeLihat && !!tingkatKelas,
    staleTime: 30000,
  });

  // Setelan konversi terpisah per kombinasi (Kategori + Jenis Ujian). Saat kombinasi
  // berganti, kontrol konversi dikosongkan lebih dulu agar setelan PTS tidak terbawa
  // ke PAS/US/UP maupun ke Nilai Harian.
  const konversiTermuatRef = useRef('');
  const konversiDisentuhRef = useRef('');
  useEffect(() => {
    setKonversi(KONVERSI_KOSONG);
    konversiTermuatRef.current = '';
  }, [konversiKey]);

  // Tampilkan kembali rentang konversi yang sudah tersimpan saat kombinasi dibuka
  useEffect(() => {
    if (!comboReady || modeLihat || memuatKonversi) return;
    if (konversiTermuatRef.current === konversiKey) return;
    if (konversiDisentuhRef.current === konversiKey) return;
    konversiTermuatRef.current = konversiKey;
    // Batas nilai asli selalu dihitung otomatis, jadi hanya tujuan & sakelar yang dimuat
    const tersimpan = konversiDariRecord(konversiTersimpan);
    setKonversi({
      aktif: tersimpan.aktif,
      targetMin: tersimpan.targetMin,
      targetMax: tersimpan.targetMax,
      asliMin: '',
      asliMax: '',
    });
  }, [comboReady, modeLihat, memuatKonversi, konversiKey, konversiTersimpan]);
  // ===== Mode Lihat Nilai: seluruh nilai (Harian & Ujian) untuk kelas + mapel =====
  const lihatKey = [kelasFormData.kelas_id, kelasFormData.mapel, kelasFormData.semester, tahunTerpilih].join('|');
  const lihatReady = !!kelasFormData.kelas_id && !!kelasFormData.mapel;

  // Mode edit hanya berlaku di Mode Lihat pada kelas & mapel yang sama
  useEffect(() => {
    setEditLihat(false);
    setDraftLihat({});
  }, [modeLihat, lihatKey]);

  const { data: nilaiLihat = [], isFetching: memuatLihat } = useQuery({
    queryKey: ['nilai-kelas-lihat', lihatKey],
    queryFn: () => fetchNilai({
      kelas_id: kelasFormData.kelas_id,
      mapel: kelasFormData.mapel,
      semester: kelasFormData.semester,
      tahun_ajaran: tahunTerpilih,
    }),
    enabled: modeLihat && lihatReady,
    staleTime: 30000,
  });

  const { data: profilList = [] } = useQuery({
    queryKey: ['profil-sekolah'],
    queryFn: () => base44.entities.ProfilSekolah.list('-updated_date', 1),
    enabled: modeLihat,
    staleTime: 300000,
  });

  // Label Nilai Harian milik rombel ini saja — nilai & ejaan rombel lain tidak tersentuh
  const {
    kelasLabels, labelServer, menyimpanLabel, deskripsiHapus,
    tambahLabel, ubahLabel, simpanLabel, mintaHapus, hapusLabel,
  } = useLabelHarian({
    enabled: comboReady && !modeLihat,
    tingkatKelas, kelasId: kelasFormData.kelas_id, namaKelas: kelasTerpilih?.nama_kelas || '',
    mapel: kelasFormData.mapel,
    semester: kelasFormData.semester, tahun_ajaran: tahunTerpilih,
    isHarianKategori, existingForCombo, setKelasNilaiData, setActiveLabelId, user,
  });

  // Rombel yang belum punya kolom Nilai Harian menarik struktur kolom dari rombel lain
  // setingkat, sehingga pengisian bisa dimulai dari rombel mana pun tanpa kolom kosong.
  const tarikStrukturRef = useRef(new Set());
  useEffect(() => {
    if (!isHarianKategori || !comboReady || memuatNilai || !tingkatKelas || modeLihat) return;
    if ((labelServer || []).length > 0) return;
    const kunci = [kelasFormData.kelas_id, kelasFormData.mapel, kelasFormData.semester, tahunTerpilih].join('|');
    if (tarikStrukturRef.current.has(kunci)) return;
    tarikStrukturRef.current.add(kunci);
    sinkronStrukturSetingkat({
      tingkat: tingkatKelas, mapel: kelasFormData.mapel,
      semester: kelasFormData.semester, tahun_ajaran: tahunTerpilih,
      kelasAcuanId: kelasFormData.kelas_id,
    })
      .then(() => queryClient.invalidateQueries({ queryKey: ['label-harian'] }))
      .catch((err) => console.error('Gagal menarik struktur kolom setingkat:', err));
  }, [
    isHarianKategori, comboReady, memuatNilai, tingkatKelas, labelServer, modeLihat,
    kelasFormData.kelas_id, kelasFormData.mapel, kelasFormData.semester, tahunTerpilih, queryClient,
  ]);
  // Nilai seluruh rombel setingkat — sumber batas Nilai Asli Terendah/Tertinggi otomatis
  const rentangKey = [
    tingkatKelas, kelasFormData.mapel, kelasFormData.semester,
    tahunTerpilih, kelasFormData.kategori,
    isHarianKategori ? '' : kelasFormData.jenis_penilaian,
  ].join('|');
  const { data: nilaiTingkat = [] } = useQuery({
    queryKey: ['nilai-tingkat-konversi', rentangKey],
    queryFn: () => fetchNilai({
      kelas_id: { $in: kelasSatuTingkat.map(k => k.id) },
      mapel: kelasFormData.mapel,
      jenis_penilaian: isHarianKategori ? { $in: JENIS_HARIAN } : kelasFormData.jenis_penilaian,
      semester: kelasFormData.semester,
      tahun_ajaran: tahunTerpilih,
    }),
    enabled: comboReady && !modeLihat && kelasSatuTingkat.length > 0,
    staleTime: 15000,
  });

  const formatNilaiAkhir = Number(pengaturan?.format_nilai_akhir) || 1;

  // Draft Edit Mode Lihat dipakai untuk menghitung ulang Nilai Akhir & rerata secara
  // langsung di layar — belum ada yang tersimpan sebelum tombol Simpan ditekan.
  const hasilLihat = useMemo(() => susunLihatNilai({
    nilaiRows: nilaiLihat,
    siswaList,
    kelasId: kelasFormData.kelas_id,
    semester: kelasFormData.semester,
    tingkat: tingkatKelas,
    format: formatNilaiAkhir,
    draft: draftLihat,
  }), [nilaiLihat, siswaList, kelasFormData.kelas_id, kelasFormData.semester, tingkatKelas, formatNilaiAkhir, draftLihat]);

  const handleCetakLegger = () => {
    if (!hasilLihat.rows.length || (!hasilLihat.kolomHarian.length && !hasilLihat.kolomUjian.length)) {
      toast({ title: 'Belum ada nilai', description: 'Tidak ada nilai untuk dicetak pada kelas & mata pelajaran ini.', variant: 'destructive' });
      return;
    }
    const dibuka = cetakLeggerNilai({
      profil: profilList[0] || {},
      kelasNama: kelasTerpilih?.nama_kelas || '-',
      mapel: kelasFormData.mapel,
      semester: kelasFormData.semester,
      tahunAjaran: tahunTerpilih,
      guru: kelasFormData.nama_guru || namaGuruPengampu(kelasFormData.kelas_id, kelasFormData.mapel),
      kkm: kkmPts,
      modeNilai: pengaturan?.mode_nilai_siswa || 'Nilai',
      ...hasilLihat,
    });
    if (!dibuka) {
      toast({ title: 'Jendela cetak diblokir', description: 'Izinkan popup pada browser untuk mencetak legger.', variant: 'destructive' });
    }
  };

  /**
   * Simpan perubahan dari Edit Mode Lihat: hanya nilai asli (konversi tidak bisa diedit).
   * Payload sama dengan Mode Input, sehingga Nilai Akhir & rerata ikut menyesuaikan.
   */
  const simpanLihat = async () => {
    const updates = [];
    for (const id of Object.keys(draftLihat)) {
      const rec = nilaiLihat.find(n => n.id === id);
      const teks = String(draftLihat[id] ?? '').trim();
      if (!rec || teks === '') continue;
      const nilaiAsli = Math.min(100, Math.max(0, Number(teks)));
      if (Number.isNaN(nilaiAsli)) continue;
      const lama = typeof rec.nilai_asli === 'number' ? rec.nilai_asli : rec.nilai;
      if (nilaiAsli === lama) continue;
      updates.push({
        id,
        nilai: nilaiAsli,
        nilai_asli: nilaiAsli,
        nilai_konversi: nilaiAsli,
        nilai_konversi_desimal: nilaiAsli,
        konversi_aktif: false,
        status_ketuntasan: nilaiAsli >= kkmPts ? 'Tuntas' : 'Belum Tuntas',
      });
    }
    if (!updates.length) {
      setDraftLihat({});
      setEditLihat(false);
      return;
    }
    setMenyimpanLihat(true);
    try {
      await base44.entities.Nilai.bulkUpdate(updates);
      setDraftLihat({});
      setEditLihat(false);
      queryClient.invalidateQueries({ queryKey: ['nilai-kelas-lihat'] });
      queryClient.invalidateQueries({ queryKey: ['nilai-kelas-input'] });
      queryClient.invalidateQueries({ queryKey: ['nilai-tingkat-konversi'] });
      queryClient.invalidateQueries({ queryKey: ['nilai'] });
      toast({
        title: 'Nilai tersimpan',
        description: `${updates.length} nilai diperbarui. Nilai Akhir dan rerata ikut dihitung ulang.`,
      });
    } catch (err) {
      toast({ title: 'Gagal menyimpan nilai', description: pesanError(err), variant: 'destructive' });
    } finally {
      setMenyimpanLihat(false);
    }
  };

  // Susun daftar siswa + nilai tersimpan setiap kombinasi berubah
  useEffect(() => {
    if (!comboReady) {
      lastComboRef.current = '';
      setKelasNilaiData([]);
      setActiveLabelId(null);
      return;
    }
    if (memuatNilai) return;
    const samaCombo = comboKey === lastComboRef.current;
    if (!samaCombo) {
      lastComboRef.current = comboKey;
      // Kolom nilai kembali terkunci saat guru berganti kelas/mapel/jenis ujian
      setActiveLabelId(null);
    }
    const kelas = kelasList.find(k => k.id === kelasFormData.kelas_id);
    const roster = siswaList.filter(s => s.kelas_id === kelasFormData.kelas_id).sort((a, b) => a.nama.localeCompare(b.nama));
    setKelasNilaiData(prev => roster.map(s => {
      // Pertahankan isian yang sedang diketik bila kombinasi tidak berubah
      if (samaCombo) {
        const lama = prev.find(x => x.siswa_id === s.id);
        if (lama) return lama;
      }
      const existing = {};
      existingForCombo.filter(n => n.siswa_id === s.id).forEach(n => {
        const lid = isHarianKategori ? (n.kompetensi_bab || n.label || 'Nilai Harian') : 'ujian';
        existing[lid] = { id: n.id, nilai: (typeof n.nilai_asli === 'number' ? n.nilai_asli : n.nilai) };
      });
      return { siswa_id: s.id, nis: s.nis, nama_siswa: s.nama, nama_kelas: kelas?.nama_kelas || '', values: {}, existing };
    }));
  }, [comboKey, comboReady, memuatNilai, existingForCombo, siswaList, kelasList, isHarianKategori, kelasFormData.kelas_id]);

  // Kolom Nilai Harian terkunci sampai salah satu kolom dipilih
  useEffect(() => {
    if (isHarianKategori && !kelasLabels.some(l => l.id === activeLabelId)) {
      setActiveLabelId(null);
    }
  }, [kelasLabels, activeLabelId, isHarianKategori]);

  const handleKelasChange = (kelasId) => {
    setKelasFormData(prev => ({ ...prev, kelas_id: kelasId, mapel: '', nama_guru: '' }));
  };

  const handleMapelChange = (mapel) => {
    setKelasFormData(prev => ({ ...prev, mapel, nama_guru: namaGuruPengampu(prev.kelas_id, mapel) }));
  };

  // Batas nilai 0–100
  const batasiNilai = (nilai) => {
    if (nilai === '' || nilai === null || nilai === undefined) return '';
    const num = Number(nilai);
    if (isNaN(num)) return '';
    return String(Math.min(100, Math.max(0, num)));
  };
  const setNilaiCell = (siswaId, labelId, nilai) => setKelasNilaiData(prev => prev.map(r => r.siswa_id === siswaId ? { ...r, values: { ...r.values, [labelId]: batasiNilai(nilai) } } : r));

  const kolomAktif = isHarianKategori ? kelasLabels : [{ id: 'ujian', text: '', exKey: 'ujian' }];
  const totalTerisi = kelasNilaiData.reduce((s, r) => s + kolomAktif.filter(k => r.values[k.id] !== '' && r.values[k.id] != null).length, 0);

  // Batas Nilai Asli Terendah/Tertinggi dihitung otomatis & realtime: seluruh nilai terisi
  // pada tingkat yang sama, termasuk nilai yang sedang diketik di kelas ini (belum disimpan).
  const rentangAsli = useMemo(() => hitungRentangAsli({
    nilaiTingkat, rows: kelasNilaiData, kolomList: kolomAktif,
  }), [nilaiTingkat, kelasNilaiData, kolomAktif]);

  const konversiEfektif = useMemo(() => ({
    ...konversi,
    asliMin: rentangAsli.min,
    asliMax: rentangAsli.max,
  }), [konversi, rentangAsli]);

  const pesanKonversiAktif = validasiKonversi(konversiEfektif);
  // Perlu disimpan bila keaktifan/rentang berubah, atau nilai tersimpan belum mengikuti status konversi ini.
  const perluSimpanKonversi = useMemo(() => {
    // Rentang asli hanya dibandingkan saat konversi aktif (saat nonaktif nilainya diabaikan)
    const acuan = konversiEfektif.aktif ? konversiEfektif : { ...konversiEfektif, asliMin: '', asliMax: '' };
    const berubah = !samaKonversi(acuan, konversiDariRecord(konversiTersimpan));
    if (berubah) return konversiEfektif.aktif ? !pesanKonversiAktif : true;
    if (pesanKonversiAktif) return false;
    return existingForCombo.some(r => konversiAktifRecord(r) !== !!konversiEfektif.aktif
      || (konversiEfektif.aktif && typeof r.nilai_konversi !== 'number'));
  }, [konversiEfektif, konversiTersimpan, pesanKonversiAktif, existingForCombo]);

  const pesanError = (err) => err?.response?.data?.detail || err?.message || 'Terjadi kesalahan pada server';

  /**
   * Terapkan setelan konversi SATU TINGKAT (aktifkan / ubah rentang tujuan / nonaktifkan).
   * Rentang asli selalu hasil hitung otomatis dari nilai terisi pada tingkat tersebut.
   * Hasil konversi seluruh rombel setingkat diperbarui; nilai asli tidak pernah diubah.
   */
  const terapkanKonversi = async ({
    aktif, targetMin = '', targetMax = '',
    asliMin = rentangAsli.min, asliMax = rentangAsli.max,
  }) => {
    if (!tingkatKelas) return false;
    const konvObj = { aktif: !!aktif, targetMin, targetMax, asliMin, asliMax };
    const pesan = validasiKonversi(konvObj);
    if (pesan) {
      toast({ title: 'Rentang belum valid', description: pesan, variant: 'destructive' });
      return false;
    }
    setMenyimpanKonversi(true);
    try {
      const pq = konvObj.aktif ? hitungPQ(konvObj) : null;
      const rentangSimpan = konvObj.aktif && pq ? {
        asli_min: Number(konvObj.asliMin), asli_max: Number(konvObj.asliMax),
        target_min: Number(konvObj.targetMin), target_max: Number(konvObj.targetMax),
        p: Number(pq.p.toFixed(6)), q: Number(pq.q.toFixed(6)),
      } : null;

      const semua = await fetchNilai({
        kelas_id: { $in: kelasSatuTingkat.map(k => k.id) },
        mapel: kelasFormData.mapel,
        jenis_penilaian: isHarianKategori ? { $in: JENIS_HARIAN } : kelasFormData.jenis_penilaian,
        semester: kelasFormData.semester, tahun_ajaran: tahunTerpilih,
      });
      const updates = [];
      for (const rec of semua) {
        const asli = typeof rec.nilai_asli === 'number' ? rec.nilai_asli : rec.nilai;
        if (typeof asli !== 'number') continue;
        const hasil = konvObj.aktif ? konversiNilai(asli, konvObj) : null;
        const konv = hasil ? hasil.bulat : asli;
        const pakai = konvObj.aktif ? konv : asli;
        updates.push({
          id: rec.id,
          nilai: asli,
          nilai_asli: asli,
          nilai_konversi: konv,
          nilai_konversi_desimal: hasil ? hasil.desimal : asli,
          konversi_aktif: konvObj.aktif,
          konversi: rentangSimpan,
          status_ketuntasan: pakai >= kkmPts ? 'Tuntas' : 'Belum Tuntas',
        });
      }
      for (let i = 0; i < updates.length; i += 400) {
        await base44.entities.Nilai.bulkUpdate(updates.slice(i, i + 400));
      }

      const kunciSetelan = filterKonversiTingkat({
        tingkat: tingkatKelas, mapel: kelasFormData.mapel,
        semester: kelasFormData.semester, tahun_ajaran: tahunTerpilih,
        kategori: kelasFormData.kategori,
        jenis_penilaian: isHarianKategori ? '' : kelasFormData.jenis_penilaian,
      });
      const setelan = {
        ...kunciSetelan,
        aktif: konvObj.aktif,
        jumlah_nilai: rentangAsli.jumlah,
        diperbarui_oleh: user?.full_name || '',
      };
      if (konvObj.aktif && pq) {
        setelan.asli_min = Number(konvObj.asliMin);
        setelan.asli_max = Number(konvObj.asliMax);
        setelan.target_min = Number(konvObj.targetMin);
        setelan.target_max = Number(konvObj.targetMax);
        setelan.p = Number(pq.p.toFixed(6));
        setelan.q = Number(pq.q.toFixed(6));
      }
      const setelanAda = await base44.entities.KonversiNilai.filter(kunciSetelan);
      if (setelanAda[0]?.id) {
        await base44.entities.KonversiNilai.update(setelanAda[0].id, setelan);
      } else {
        await base44.entities.KonversiNilai.create({
          ...setelan,
          kelas_id: kelasFormData.kelas_id,
          nama_kelas: kelasTerpilih?.nama_kelas || '',
        });
      }

      konversiTermuatRef.current = konversiKey;
      konversiDisentuhRef.current = konversiKey;
      setKonversi({
        aktif: konvObj.aktif,
        targetMin: konvObj.aktif ? targetMin : '',
        targetMax: konvObj.aktif ? targetMax : '',
        asliMin: '',
        asliMax: '',
      });
      queryClient.invalidateQueries({ queryKey: ['konversi-nilai'] });
      queryClient.invalidateQueries({ queryKey: ['nilai'] });
      queryClient.invalidateQueries({ queryKey: ['nilai-kelas-input'] });
      queryClient.invalidateQueries({ queryKey: ['nilai-tingkat-konversi'] });
      toast({
        title: konvObj.aktif ? 'Konversi aktif & terkunci' : 'Konversi dinonaktifkan',
        description: konvObj.aktif
          ? `Rentang ${konvObj.asliMin}–${konvObj.asliMax} menjadi ${targetMin}–${targetMax} untuk seluruh rombel tingkat ${tingkatKelas}. Nilai asli tetap bisa diedit.`
          : 'Seluruh nilai kembali memakai nilai asli guru.',
      });
      return true;
    } catch (err) {
      console.error('Gagal menerapkan konversi setingkat:', err);
      toast({ title: 'Gagal menyimpan konversi', description: pesanError(err), variant: 'destructive' });
      return false;
    } finally {
      setMenyimpanKonversi(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!kelasFormData.kelas_id || !kelasFormData.mapel || !kelasFormData.kategori) {
      toast({ title: 'Lengkapi data', description: 'Kelas, Mata Pelajaran & Kategori Nilai wajib dipilih.', variant: 'destructive' });
      return;
    }
    if (!isHarianKategori && !kelasFormData.jenis_penilaian) {
      toast({ title: 'Jenis Penilaian wajib dipilih', description: 'Pilih jenis Nilai Ujian (PTS/PAS/US/UP) sebelum menyimpan.', variant: 'destructive' });
      return;
    }
    const pesanKonversi = validasiKonversi(konversiEfektif);
    if (pesanKonversi) {
      toast({ title: 'Rentang konversi belum valid', description: pesanKonversi, variant: 'destructive' });
      return;
    }
    const konvAktif = !!konversiEfektif.aktif;
    const pqKonversi = konvAktif ? hitungPQ(konversiEfektif) : null;
    // Rentang asli selalu hasil hitung otomatis dari nilai terisi pada tingkat yang sama
    const rentangSimpan = konvAktif && pqKonversi ? {
      asli_min: Number(konversiEfektif.asliMin), asli_max: Number(konversiEfektif.asliMax),
      target_min: Number(konversiEfektif.targetMin), target_max: Number(konversiEfektif.targetMax),
      p: Number(pqKonversi.p.toFixed(6)), q: Number(pqKonversi.q.toFixed(6)),
    } : null;
    const finalTahunAjaran = tahunTerpilih;
    const namaGuruFinal = kelasFormData.nama_guru || namaGuruPengampu(kelasFormData.kelas_id, kelasFormData.mapel);
    // Kolom Nilai Harian = label bebas per BAB/materi; Nilai Ujian = satu kolom saja
    const kolom = (isHarianKategori ? kelasLabels : [{ id: 'ujian', label: '' }])
      .map(k => ({ id: k.id, label: isHarianKategori ? String(k.text || '').trim() : '' }));
    if (isHarianKategori && (kolom.length === 0 || kolom.some(k => !k.label))) {
      toast({ title: 'Label belum lengkap', description: 'Isi label setiap kolom Nilai Harian (contoh: Nilai BAB 1) atau hapus kolom yang kosong.', variant: 'destructive' });
      return;
    }
    const cells = [];
    for (const k of kolom) {
      for (const row of kelasNilaiData) {
        const v = row.values[k.id];
        if (v === '' || v === null || v === undefined) continue;
        cells.push({ row, k, nilai: Number(v) });
      }
    }
    if (!cells.length && !perluSimpanKonversi) {
      toast({ title: 'Tidak ada nilai terisi', description: 'Isi nilai siswa yang ingin disimpan — sel kosong dilewati.', variant: 'destructive' });
      return;
    }
    setMenyimpan(true);
    try {
      // Guard anti simpan ganda: cek ulang keberadaan record kombinasi sama di server.
      let existingServer = [];
      try {
        existingServer = await base44.entities.Nilai.filter({
          kelas_id: kelasFormData.kelas_id, mapel: kelasFormData.mapel,
          jenis_penilaian: isHarianKategori ? { $in: JENIS_HARIAN } : kelasFormData.jenis_penilaian,
          semester: kelasFormData.semester, tahun_ajaran: finalTahunAjaran,
        });
      } catch (guardErr) {
        console.error('Pemeriksaan server gagal, lanjut dengan data klien:', guardErr);
      }
      const byKeyServer = new Map(existingServer.map(n => [`${n.siswa_id}|${n.kompetensi_bab || ''}`, n]));
      const toCreate = [], toUpdate = [];
      const usedTarget = new Set();
      for (const c of cells) {
        const key = `${c.row.siswa_id}|${c.k.label}`;
        const server = byKeyServer.get(key);
        const existingRec = c.row.existing[c.k.exKey];
        const targetId = server?.id || existingRec?.id || null;
        if (targetId && usedTarget.has(targetId)) continue;
        if (targetId) usedTarget.add(targetId);
        const nilaiAsli = Number(c.nilai);
        const hasilKonversi = konvAktif ? konversiNilai(nilaiAsli, konversiEfektif) : null;
        const nilaiKonversi = hasilKonversi ? hasilKonversi.bulat : nilaiAsli;
        const nilaiPakai = konvAktif ? nilaiKonversi : nilaiAsli;
        const status = nilaiPakai >= kkmPts ? 'Tuntas' : 'Belum Tuntas';
        const payload = {
          kategori: kelasFormData.kategori,
          jenis_penilaian: isHarianKategori ? 'Harian' : kelasFormData.jenis_penilaian,
          mapel: kelasFormData.mapel,
          kompetensi_bab: c.k.label, label: c.k.label,
          kelas_id: kelasFormData.kelas_id, nama_kelas: c.row.nama_kelas,
          semester: kelasFormData.semester, tahun_ajaran: finalTahunAjaran,
          kkm: kkmPts, nama_guru: namaGuruFinal,
          nilai: nilaiAsli,
          nilai_asli: nilaiAsli,
          nilai_konversi: nilaiKonversi,
          nilai_konversi_desimal: hasilKonversi ? hasilKonversi.desimal : nilaiAsli,
          konversi_aktif: konvAktif,
          konversi: rentangSimpan,
          status_ketuntasan: status,
        };
        if (targetId) toUpdate.push({ id: targetId, ...payload });
        else toCreate.push({ ...payload, siswa_id: c.row.siswa_id, nis: c.row.nis, nama_siswa: c.row.nama_siswa });
      }
      // Setelan konversi berlaku untuk SELURUH rombel setingkat, jadi hasil konversi
      // semua nilai pada tingkat itu ikut diperbarui. Nilai asli guru tidak disentuh.
      if (perluSimpanKonversi) {
        const idTersentuh = new Set(toUpdate.map(u => u.id));
        let semuaTingkat = nilaiTingkat;
        try {
          semuaTingkat = await fetchNilai({
            kelas_id: { $in: kelasSatuTingkat.map(k => k.id) },
            mapel: kelasFormData.mapel,
            jenis_penilaian: isHarianKategori ? { $in: JENIS_HARIAN } : kelasFormData.jenis_penilaian,
            semester: kelasFormData.semester, tahun_ajaran: finalTahunAjaran,
          });
        } catch (tingkatErr) {
          console.error('Gagal memuat nilai satu tingkat, memakai data tampilan:', tingkatErr);
        }
        for (const rec of semuaTingkat) {
          if (idTersentuh.has(rec.id)) continue;
          const asli = typeof rec.nilai_asli === 'number' ? rec.nilai_asli : rec.nilai;
          if (typeof asli !== 'number') continue;
          const hasil = konvAktif ? konversiNilai(asli, konversiEfektif) : null;
          const konv = hasil ? hasil.bulat : asli;
          const pakai = konvAktif ? konv : asli;
          if (rec.konversi_aktif === konvAktif && rec.nilai_konversi === konv) continue;
          idTersentuh.add(rec.id);
          toUpdate.push({
            id: rec.id,
            nilai: asli,
            nilai_asli: asli,
            nilai_konversi: konv,
            nilai_konversi_desimal: hasil ? hasil.desimal : asli,
            konversi_aktif: konvAktif,
            konversi: rentangSimpan,
            status_ketuntasan: pakai >= kkmPts ? 'Tuntas' : 'Belum Tuntas',
          });
        }
      }

      if (toCreate.length) await base44.entities.Nilai.bulkCreate(toCreate);
      for (let i = 0; i < toUpdate.length; i += 400) {
        await base44.entities.Nilai.bulkUpdate(toUpdate.slice(i, i + 400));
      }

      // Simpan setelan konversi SATU TINGKAT (keaktifan + rentang tujuan)
      if (perluSimpanKonversi) {
        const kunciSetelan = filterKonversiTingkat({
          tingkat: tingkatKelas, mapel: kelasFormData.mapel,
          semester: kelasFormData.semester, tahun_ajaran: finalTahunAjaran,
          kategori: kelasFormData.kategori,
          jenis_penilaian: isHarianKategori ? '' : kelasFormData.jenis_penilaian,
        });
        const setelan = {
          ...kunciSetelan,
          aktif: konvAktif,
          jumlah_nilai: rentangAsli.jumlah,
          diperbarui_oleh: user?.full_name || '',
        };
        if (konvAktif && pqKonversi) {
          setelan.asli_min = Number(konversiEfektif.asliMin);
          setelan.asli_max = Number(konversiEfektif.asliMax);
          setelan.target_min = Number(konversiEfektif.targetMin);
          setelan.target_max = Number(konversiEfektif.targetMax);
          setelan.p = Number(pqKonversi.p.toFixed(6));
          setelan.q = Number(pqKonversi.q.toFixed(6));
        }
        const setelanAda = await base44.entities.KonversiNilai.filter(kunciSetelan);
        if (setelanAda[0]?.id) {
          await base44.entities.KonversiNilai.update(setelanAda[0].id, setelan);
        } else {
          await base44.entities.KonversiNilai.create({
            ...setelan,
            kelas_id: kelasFormData.kelas_id,
            nama_kelas: kelasTerpilih?.nama_kelas || '',
          });
        }
        konversiTermuatRef.current = konversiKey;
        queryClient.invalidateQueries({ queryKey: ['konversi-nilai'] });
      }

      queryClient.invalidateQueries({ queryKey: ['nilai'] });
      queryClient.invalidateQueries({ queryKey: ['nilai-kelas-input'] });
      queryClient.invalidateQueries({ queryKey: ['nilai-tingkat-konversi'] });
      const bagian = [];
      if (toCreate.length) bagian.push(`${toCreate.length} nilai baru`);
      if (toUpdate.length) bagian.push(`${toUpdate.length} nilai diperbarui`);
      if (!bagian.length) bagian.push('Pengaturan konversi tersimpan');
      const catatanKonversi = perluSimpanKonversi
        ? (konvAktif ? ' — Nilai Akhir di Pengelolaan memakai hasil konversi ini.' : ' — nilai kembali memakai nilai asli guru.')
        : '';
      const judul = perluSimpanKonversi
        ? (totalTerisi > 0 ? 'Nilai & konversi tersimpan' : 'Konversi tersimpan')
        : 'Nilai tersimpan';
      toast({ title: judul, description: `${bagian.join(', ')}${catatanKonversi}` });
      // Simpan konversi saja tidak memindahkan halaman — guru bisa lanjut mengisi nilai
      if (toCreate.length || toUpdate.length) navigate('/Nilai');
    } catch (err) {
      console.error('Simpan nilai per kelas gagal:', err);
      toast({ title: 'Gagal menyimpan nilai', description: `${pesanError(err)} — isian Anda tetap utuh, silakan klik Simpan lagi.`, variant: 'destructive' });
    } finally {
      setMenyimpan(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-8.5rem)] flex-col bg-slate-50 lg:h-screen lg:min-h-0 lg:overflow-hidden">
      {/* App bar: kembali ke daftar nilai */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur sm:px-5 sm:py-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('/Nilai')}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            title="Kembali ke daftar nilai"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden text-sm font-semibold sm:inline">Kembali</span>
          </button>
          <div className="min-w-0 flex-1 border-l border-slate-200 pl-2.5">
            <h1 className="truncate text-sm font-bold leading-tight text-slate-800 sm:text-base">Input Nilai Per Kelas</h1>
            <p className="truncate text-[11px] text-slate-500">
              TA {tahunTerpilih || '-'} • Semester {kelasFormData.semester || '-'}
              {modeLihat ? ' • Mode Lihat Nilai' : ''}
              {isGuruRole && guruData?.nama ? ` • ${guruData.nama}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setModeLihat(v => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:text-xs ${
                modeLihat
                  ? 'border-blue-600 bg-blue-600 text-white shadow-sm hover:bg-blue-700'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
              }`}
              title={modeLihat ? 'Kembali ke mode input nilai' : 'Lihat seluruh nilai yang sudah diinput'}
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{modeLihat ? 'Mode Lihat Aktif' : 'Mode Lihat Nilai'}</span>
            </button>
            {modeLihat && (
              <button
                type="button"
                onClick={handleCetakLegger}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 sm:text-xs"
                title="Cetak legger nilai kelas"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Cetak</span>
              </button>
            )}
            {modeLihat && bisaEditLihat && (
              <button
                type="button"
                onClick={() => (editLihat ? simpanLihat() : setEditLihat(true))}
                disabled={menyimpanLihat || memuatLihat}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold shadow-sm transition-colors disabled:opacity-60 sm:text-xs ${
                  editLihat
                    ? 'border-amber-600 bg-amber-500 text-white hover:bg-amber-600'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                }`}
                title={editLihat ? 'Simpan perubahan nilai' : 'Edit nilai asli langsung dari Mode Lihat'}
              >
                {menyimpanLihat
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : editLihat ? <Save className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{editLihat ? 'Simpan' : 'Edit'}</span>
              </button>
            )}
          </div>
          {((memuatNilai && comboReady) || (modeLihat && memuatLihat && lihatReady)) && (
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat…
            </span>
          )}
        </div>
      </header>

      <form id="form-input-nilai-kelas" onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col max-md:flex-none">
        <KelasMetaStrip
          kelasFormData={kelasFormData}
          setKelasFormData={setKelasFormData}
          handleKelasChange={handleKelasChange}
          handleMapelChange={handleMapelChange}
          availableKelas={availableKelas}
          mapelUntukKelas={mapelUntukKelas}
          kelasList={kelasList}
          kkmPts={kkmPts}
          isHarianKategori={isHarianKategori}
          semesterTerkunci={semesterTerkunci}
          modeLihat={modeLihat}
        />

        {!canEdit && (
          <div className="m-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            Akun Anda tidak memiliki akses menginput nilai.
          </div>
        )}

        {isGuruRole && assignedKelasIds.length === 0 && (
          <div className="m-4 rounded-xl border border-slate-200 bg-white px-4 py-6 text-center">
            <p className="font-medium text-slate-700">Belum ada penugasan pembelajaran</p>
            <p className="mt-1 text-sm text-slate-400">Hubungi admin untuk penugasan mapel & kelas.</p>
          </div>
        )}

        {modeLihat ? (
          !lihatReady ? (
            <div className="m-4 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
              <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">Pilih kelas &amp; mata pelajaran</p>
              <p className="mt-1 text-xs text-slate-500">Seluruh Nilai Harian &amp; Nilai Ujian akan tampil otomatis.</p>
            </div>
          ) : (
            <ModeLihatNilaiKelas
              hasil={hasilLihat}
              memuat={memuatLihat}
              kkm={kkmPts}
              bisaEdit={bisaEditLihat}
              modeEdit={editLihat}
              draft={draftLihat}
              setDraft={setDraftLihat}
            />
          )
        ) : !comboReady ? (
          <div className="m-4 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
            <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">Pilih kelas, mata pelajaran & kategori nilai</p>
            <p className="mt-1 text-xs text-slate-500">Daftar siswa dan kolom nilai akan tampil otomatis setelah pilihan lengkap.</p>
          </div>
        ) : comboReady && !memuatNilai && kelasNilaiData.length === 0 ? (
          <div className="m-4 rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
            Belum ada siswa aktif di kelas ini.
          </div>
        ) : (
          <KelasNilaiInputArea
            isHarianKategori={isHarianKategori}
            jenisPenilaian={kelasFormData.jenis_penilaian}
            kelasLabels={kelasLabels}
            kelasNilaiData={kelasNilaiData}
            kkmPts={kkmPts}
            setNilaiCell={setNilaiCell}
            tambahLabel={tambahLabel}
            ubahLabel={ubahLabel}
            simpanLabel={simpanLabel}
            hapusLabel={hapusLabel}
            mintaHapus={mintaHapus}
            deskripsiHapus={deskripsiHapus}
            menyimpanLabel={menyimpanLabel}
            catatanLabel={isHarianKategori && kelasTerpilih
              ? `Label kolom khusus kelas ${kelasTerpilih.nama_kelas}; nilai kelas lain tidak terpengaruh.`
              : ''}
            activeLabelId={activeLabelId}
            setActiveLabelId={setActiveLabelId}
            totalTerisi={totalTerisi}
            konversi={konversiEfektif}
            rentangAsli={rentangAsli}
            onAktifkanKonversi={() => setDialogKonversi(true)}
            onSimpanTarget={(t) => terapkanKonversi({ aktif: true, ...t })}
            onNonaktifkanKonversi={() => terapkanKonversi({ aktif: false })}
            menyimpanKonversi={menyimpanKonversi}
            tingkat={tingkatKelas}
            labelKombinasi={isHarianKategori ? 'Nilai Harian' : `Nilai Ujian ${kelasFormData.jenis_penilaian || ''}`.trim()}
          />
        )}

        {/* Footer: rerata + satu-satunya tombol simpan */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-2.5 max-md:sticky max-md:bottom-16 max-md:z-20 sm:px-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            {modeLihat ? (
              <RerataLihatNilai
                rerataHarian={hasilLihat.rerataHarian}
                rerataUjian={hasilLihat.rerataUjian}
                konversiHarian={hasilLihat.konversiHarian}
                konversiUjian={hasilLihat.konversiUjian}
              />
            ) : (
              <RerataNilaiBar
                rows={kelasNilaiData}
                kolomList={kolomAktif}
                konversi={konversiEfektif}
                labelKategori={isHarianKategori ? 'Nilai Harian' : `Nilai ${kelasFormData.jenis_penilaian || 'Ujian'}`}
              />
            )}
            {!modeLihat && (
            <Button
              type="submit"
              className="h-10 w-full bg-blue-600 text-white shadow-[0_3px_8px_rgba(37,99,235,0.18)] transition-all hover:bg-blue-700 active:translate-y-px sm:w-auto sm:px-6"
              disabled={!canEdit || menyimpan || (totalTerisi === 0 && !perluSimpanKonversi)}
            >
              {menyimpan ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Menyimpan…
                </>
              ) : (
                `Simpan Nilai${totalTerisi > 0 ? ` (${totalTerisi})` : ''}`
              )}
            </Button>
            )}
          </div>
        </div>
      </form>

      <KonversiTingkatDialog
        open={dialogKonversi}
        onOpenChange={setDialogKonversi}
        konversi={konversiEfektif}
        kelasLabels={kelasLabels}
        kelasNilaiData={kelasNilaiData}
        kelasSatuTingkat={kelasSatuTingkat}
        siswaList={siswaList}
        nilaiTingkat={nilaiTingkat}
        isHarianKategori={isHarianKategori}
        jenisPenilaian={kelasFormData.jenis_penilaian}
        kkmPts={kkmPts}
        kelasIdAktif={kelasFormData.kelas_id}
        tingkat={tingkatKelas}
        labelKombinasi={isHarianKategori ? 'Nilai Harian' : `Nilai Ujian ${kelasFormData.jenis_penilaian || ''}`.trim()}
        menyimpan={menyimpanKonversi}
        onSimpan={(t) => terapkanKonversi({ aktif: true, ...t })}
      />
    </div>
  );
}