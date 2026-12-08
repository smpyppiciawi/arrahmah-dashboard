import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { muatLabelHarian, gantiLabelNilai } from '@/lib/labelHarian';

const pesanError = (err) => err?.response?.data?.detail || err?.message || 'Terjadi kesalahan pada server';

/**
 * Label Nilai Harian yang dipakai bersama seluruh rombel pada tingkat yang sama
 * (kunci: tingkat + mapel + semester + tahun ajaran).
 * Nilai siswa tetap tersimpan terpisah per rombel; mengganti nama label hanya
 * mengubah teks label, angka nilai tidak berubah.
 */
export function useLabelHarian({
  enabled, tingkatKelas, kelasSatuTingkat = [], mapel, semester, tahun_ajaran,
  isHarianKategori, existingForCombo = [], setKelasNilaiData, setActiveLabelId, user,
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [labelDraft, setLabelDraft] = useState({});
  const [menyimpanLabel, setMenyimpanLabel] = useState(false);
  const [hapusInfo, setHapusInfo] = useState(null);

  const labelKey = [tingkatKelas, mapel, semester, tahun_ajaran].join('|');

  const { data: labelServer = [] } = useQuery({
    queryKey: ['label-harian', labelKey],
    queryFn: () => muatLabelHarian({
      tingkat: tingkatKelas, mapel, semester, tahun_ajaran,
      kelasIds: kelasSatuTingkat.map(k => k.id),
    }),
    enabled: enabled && isHarianKategori && !!tingkatKelas,
    staleTime: 30000,
  });

  // Label bersama + label dari nilai lama kelas ini yang belum masuk daftar bersama
  // (nilai lama dibiarkan apa adanya, tidak diubah).
  const kelasLabels = useMemo(() => {
    if (!isHarianKategori) return [];
    const bersama = (labelServer || []).map(l => ({
      id: `s:${l.id}`, sharedId: l.id, teksAsli: l.label || '', text: l.label || '', exKey: l.label || '',
    }));
    const teksBersama = new Set(bersama.map(l => l.teksAsli));
    const lama = [...new Set(existingForCombo.map(n => (n.kompetensi_bab || n.label || 'Nilai Harian')))]
      .filter(t => !teksBersama.has(t))
      .map(t => ({ id: `t:${t}`, sharedId: null, teksAsli: t, text: t, exKey: t }));
    return [...bersama, ...lama].map(l => ({ ...l, text: labelDraft[l.id] ?? l.text }));
  }, [isHarianKategori, labelServer, existingForCombo, labelDraft]);

  const tambahLabel = async () => {
    if (!isHarianKategori || !tingkatKelas || !mapel) return;
    const urutan = (labelServer || []).reduce((m, l) => Math.max(m, Number(l.urutan) || 0), 0) + 1;
    setMenyimpanLabel(true);
    try {
      const rec = await base44.entities.LabelNilaiHarian.create({
        tingkat: tingkatKelas, mapel, semester, tahun_ajaran,
        label: `Nilai ${urutan}`, urutan, dibuat_oleh: user?.full_name || '',
      });
      await queryClient.refetchQueries({ queryKey: ['label-harian', labelKey] });
      setActiveLabelId(`s:${rec.id}`);
    } catch (err) {
      toast({ title: 'Gagal menambah label', description: pesanError(err), variant: 'destructive' });
    } finally {
      setMenyimpanLabel(false);
    }
  };

  const ubahLabel = (id, text) => setLabelDraft(prev => ({ ...prev, [id]: text }));

  const simpanLabel = async (id) => {
    const l = kelasLabels.find(x => x.id === id);
    if (!l || !l.sharedId) return;
    const teksBaru = String(l.text || '').trim();
    if (!teksBaru) {
      setLabelDraft(prev => ({ ...prev, [id]: l.teksAsli }));
      return;
    }
    if (teksBaru === l.teksAsli) {
      setLabelDraft(prev => { const n = { ...prev }; delete n[id]; return n; });
      return;
    }
    if (kelasLabels.some(x => x.id !== id && String(x.text || '').trim() === teksBaru)) {
      toast({ title: 'Nama label sudah dipakai', description: `Label "${teksBaru}" sudah ada di tingkat ini. Gunakan nama lain.`, variant: 'destructive' });
      setLabelDraft(prev => ({ ...prev, [id]: l.teksAsli }));
      return;
    }
    setMenyimpanLabel(true);
    try {
      await base44.entities.LabelNilaiHarian.update(l.sharedId, { label: teksBaru });
      await gantiLabelNilai({
        kelasIds: kelasSatuTingkat.map(k => k.id),
        mapel, semester, tahun_ajaran, dari: l.teksAsli, ke: teksBaru,
      });
      // Nilai yang sudah tampil tetap di tempatnya sampai daftar label dimuat ulang
      setKelasNilaiData(prev => prev.map(r => {
        if (!r.existing?.[l.teksAsli]) return r;
        const ex = { ...r.existing };
        ex[teksBaru] = ex[l.teksAsli];
        return { ...r, existing: ex };
      }));
      setLabelDraft(prev => ({ ...prev, [id]: teksBaru }));
      queryClient.invalidateQueries({ queryKey: ['label-harian'] });
      queryClient.invalidateQueries({ queryKey: ['nilai'] });
      toast({ title: 'Label diperbarui', description: `Nama kolom berlaku untuk semua kelas tingkat ${tingkatKelas}.` });
    } catch (err) {
      toast({ title: 'Gagal memperbarui label', description: pesanError(err), variant: 'destructive' });
    } finally {
      setMenyimpanLabel(false);
    }
  };

  // Hitung dampak sebelum kolom dihapus dari seluruh tingkat
  const mintaHapus = async (id) => {
    const l = kelasLabels.find(x => x.id === id);
    if (!l) return;
    if (!l.sharedId) {
      setHapusInfo({ id, teks: l.teksAsli, jumlah: 0, rombel: 0, legacy: true });
      return;
    }
    const teksTarget = String(l.text || '').trim() || l.teksAsli;
    const daftarTeks = [...new Set([l.teksAsli, teksTarget].filter(Boolean))];
    setHapusInfo({ id, teks: teksTarget, jumlah: 0, rombel: 0, legacy: false });
    try {
      const rows = await base44.entities.Nilai.filter({
        kelas_id: { $in: kelasSatuTingkat.map(k => k.id) },
        mapel, semester, tahun_ajaran, kompetensi_bab: { $in: daftarTeks },
      });
      setHapusInfo({ id, teks: teksTarget, jumlah: rows.length, rombel: new Set(rows.map(r => r.kelas_id)).size, legacy: false });
    } catch (err) {
      console.error('Gagal menghitung dampak hapus label:', err);
    }
  };

  const hapusLabel = async (id) => {
    const l = kelasLabels.find(x => x.id === id);
    if (!l) return;
    if (!l.sharedId) {
      toast({ title: 'Tidak bisa dihapus', description: 'Kolom ini berasal dari nilai lama yang sudah tersimpan dan dibiarkan apa adanya.', variant: 'destructive' });
      return;
    }
    const kelasIds = kelasSatuTingkat.map(k => k.id);
    const teksTarget = String(l.text || '').trim() || l.teksAsli;
    const daftarTeks = [...new Set([l.teksAsli, teksTarget].filter(Boolean))];
    setMenyimpanLabel(true);
    try {
      await base44.entities.Nilai.deleteMany({
        kelas_id: { $in: kelasIds }, mapel, semester, tahun_ajaran, kompetensi_bab: { $in: daftarTeks },
      });
      await base44.entities.Nilai.deleteMany({
        kelas_id: { $in: kelasIds }, mapel, semester, tahun_ajaran, label: { $in: daftarTeks },
      });
      await base44.entities.LabelNilaiHarian.delete(l.sharedId);
      setKelasNilaiData(prev => prev.map(r => {
        const ex = { ...r.existing };
        daftarTeks.forEach(t => { delete ex[t]; });
        const v = { ...r.values };
        delete v[id];
        return { ...r, existing: ex, values: v };
      }));
      setActiveLabelId(null);
      setHapusInfo(null);
      setLabelDraft(prev => { const n = { ...prev }; delete n[id]; return n; });
      queryClient.invalidateQueries({ queryKey: ['label-harian'] });
      queryClient.invalidateQueries({ queryKey: ['nilai-kelas-input'] });
      queryClient.invalidateQueries({ queryKey: ['nilai'] });
      toast({ title: 'Label dihapus', description: `Kolom "${teksTarget}" dihapus dari semua kelas tingkat ${tingkatKelas}.` });
    } catch (err) {
      toast({ title: 'Gagal menghapus label', description: pesanError(err), variant: 'destructive' });
    } finally {
      setMenyimpanLabel(false);
    }
  };

  const deskripsiHapus = hapusInfo
    ? hapusInfo.legacy
      ? 'Kolom ini berasal dari nilai lama yang sudah tersimpan dan dibiarkan apa adanya.'
      : `Kolom Nilai "${hapusInfo.teks}" beserta seluruh nilainya akan dihapus dari SEMUA kelas tingkat ${tingkatKelas}.${hapusInfo.jumlah > 0 ? ` ${hapusInfo.jumlah} nilai di ${hapusInfo.rombel} kelas ikut terhapus.` : ' Belum ada nilai terisi pada kolom ini.'} Tindakan ini tidak dapat dibatalkan.`
    : 'Apakah Anda yakin ingin menghapus kolom label ini?';

  return {
    kelasLabels, labelServer, menyimpanLabel, deskripsiHapus,
    tambahLabel, ubahLabel, simpanLabel, mintaHapus, hapusLabel,
  };
}