import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useToast } from '@/components/ui/use-toast';
import { muatLabelHarian, gantiLabelNilai } from '@/lib/labelHarian';
import { sinkronStrukturSetingkat } from '@/lib/sinkronSetingkat';

const pesanError = (err) => err?.response?.data?.detail || err?.message || 'Terjadi kesalahan pada server';

/**
 * Label Nilai Harian milik SATU rombel (kunci: kelas + mapel + semester + tahun ajaran).
 * Label rombel lain tidak ditampilkan dan tidak pernah disalin otomatis, sehingga
 * ejaan label serta nilai yang sudah diinput tiap rombel tetap utuh.
 */
export function useLabelHarian({
  enabled, tingkatKelas, kelasId, namaKelas = '', mapel, semester, tahun_ajaran,
  isHarianKategori, existingForCombo = [], setKelasNilaiData, setActiveLabelId, user,
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [labelDraft, setLabelDraft] = useState({});
  const [menyimpanLabel, setMenyimpanLabel] = useState(false);
  const [hapusInfo, setHapusInfo] = useState(null);

  const labelKey = [kelasId, mapel, semester, tahun_ajaran].join('|');

  const { data: labelServer = [] } = useQuery({
    queryKey: ['label-harian', labelKey],
    queryFn: () => muatLabelHarian({ mapel, semester, tahun_ajaran, kelasId }),
    enabled: enabled && isHarianKategori && !!kelasId,
    staleTime: 30000,
  });

  // Label rombel ini + label dari nilai lama kelas ini yang belum punya record label
  // (nilai lama dibiarkan apa adanya, tidak diubah).
  const kelasLabels = useMemo(() => {
    if (!isHarianKategori) return [];
    const rombel = (labelServer || []).map(l => ({
      id: `s:${l.id}`, sharedId: l.id, teksAsli: l.label || '', text: l.label || '', exKey: l.label || '',
    }));
    const teksRombel = new Set(rombel.map(l => l.teksAsli));
    const lama = [...new Set(existingForCombo.map(n => (n.kompetensi_bab || n.label || 'Nilai Harian')))]
      .filter(t => !teksRombel.has(t))
      .map(t => ({ id: `t:${t}`, sharedId: null, teksAsli: t, text: t, exKey: t }));
    return [...rombel, ...lama].map(l => ({ ...l, text: labelDraft[l.id] ?? l.text }));
  }, [isHarianKategori, labelServer, existingForCombo, labelDraft]);

  // Setiap perubahan struktur kolom rombel ini otomatis menyesuaikan rombel lain
  // setingkat: kolom baru dibuat kosong, urutan disamakan, angka nilai tidak disentuh.
  const sinkronSetingkat = async (gantiNama) => {
    try {
      await sinkronStrukturSetingkat({
        tingkat: tingkatKelas, mapel, semester, tahun_ajaran,
        kelasAcuanId: kelasId, gantiNama,
      });
      queryClient.invalidateQueries({ queryKey: ['label-harian'] });
    } catch (err) {
      console.error('Sinkron struktur setingkat gagal:', err);
    }
  };

  const tambahLabel = async () => {
    if (!isHarianKategori || !kelasId || !mapel) return;
    const urutan = (labelServer || []).reduce((m, l) => Math.max(m, Number(l.urutan) || 0), 0) + 1;
    setMenyimpanLabel(true);
    try {
      const rec = await base44.entities.LabelNilaiHarian.create({
        tingkat: tingkatKelas, kelas_id: kelasId, nama_kelas: namaKelas,
        mapel, semester, tahun_ajaran,
        label: `Nilai ${urutan}`, urutan, dibuat_oleh: user?.full_name || '',
      });
      await queryClient.refetchQueries({ queryKey: ['label-harian', labelKey] });
      setActiveLabelId(`s:${rec.id}`);
      await sinkronSetingkat();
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
      toast({ title: 'Nama label sudah dipakai', description: `Label "${teksBaru}" sudah ada di kelas ini. Gunakan nama lain.`, variant: 'destructive' });
      setLabelDraft(prev => ({ ...prev, [id]: l.teksAsli }));
      return;
    }
    setMenyimpanLabel(true);
    try {
      await base44.entities.LabelNilaiHarian.update(l.sharedId, { label: teksBaru });
      await gantiLabelNilai({
        kelasId, mapel, semester, tahun_ajaran, dari: l.teksAsli, ke: teksBaru,
      });
      // Ejaan baru ikut ke rombel lain yang memakai ejaan lama persis sama
      await sinkronSetingkat({ dari: l.teksAsli, ke: teksBaru });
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
      toast({ title: 'Label diperbarui', description: 'Nama kolom ikut disamakan pada rombel lain setingkat.' });
    } catch (err) {
      toast({ title: 'Gagal memperbarui label', description: pesanError(err), variant: 'destructive' });
    } finally {
      setMenyimpanLabel(false);
    }
  };

  // Hitung dampak sebelum kolom dihapus dari rombel ini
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
        kelas_id: kelasId, mapel, semester, tahun_ajaran, kompetensi_bab: { $in: daftarTeks },
      });
      setHapusInfo({ id, teks: teksTarget, jumlah: rows.length, rombel: 1, legacy: false });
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
    const teksTarget = String(l.text || '').trim() || l.teksAsli;
    const daftarTeks = [...new Set([l.teksAsli, teksTarget].filter(Boolean))];
    setMenyimpanLabel(true);
    try {
      await base44.entities.Nilai.deleteMany({
        kelas_id: kelasId, mapel, semester, tahun_ajaran, kompetensi_bab: { $in: daftarTeks },
      });
      await base44.entities.Nilai.deleteMany({
        kelas_id: kelasId, mapel, semester, tahun_ajaran, label: { $in: daftarTeks },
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
      toast({ title: 'Label dihapus', description: `Kolom "${teksTarget}" dihapus dari kelas ${namaKelas || 'ini'}.` });
    } catch (err) {
      toast({ title: 'Gagal menghapus label', description: pesanError(err), variant: 'destructive' });
    } finally {
      setMenyimpanLabel(false);
    }
  };

  const deskripsiHapus = hapusInfo
    ? hapusInfo.legacy
      ? 'Kolom ini berasal dari nilai lama yang sudah tersimpan dan dibiarkan apa adanya.'
      : `Kolom Nilai "${hapusInfo.teks}" beserta nilainya akan dihapus dari kelas ${namaKelas || 'ini'} saja.${hapusInfo.jumlah > 0 ? ` ${hapusInfo.jumlah} nilai ikut terhapus.` : ' Belum ada nilai terisi pada kolom ini.'} Tindakan ini tidak dapat dibatalkan.`
    : 'Apakah Anda yakin ingin menghapus kolom label ini?';

  return {
    kelasLabels, labelServer, menyimpanLabel, deskripsiHapus,
    tambahLabel, ubahLabel, simpanLabel, mintaHapus, hapusLabel,
  };
}