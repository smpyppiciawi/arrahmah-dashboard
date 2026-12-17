import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/alert-dialog-confirm';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Pencil, Trash2, Loader2, Save, RefreshCw, CalendarDays, Wallet } from 'lucide-react';
import { fmtRp } from '@/lib/spmbUtils';
import GelombangBiayaFields from './gelombang/GelombangBiayaFields';
import { totalRincian } from '@/lib/biayaSpmb';

const empty = () => ({
  nama: '', tanggal_mulai: '', tanggal_selesai: '', biaya: '', keterangan: '', status: 'Aktif', tahun_ajaran: '', tarif_iuran_id: '',
  biaya_khusus_aktif: false, biaya_yatim: '', biaya_yatim_piatu: '', rincian_biaya: [],
});

export default function GelombangManager({ gelombangList, tahunAjaran, onChanged }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [form, setForm] = useState(empty());
  const [busy, setBusy] = useState(false);
  const [hapus, setHapus] = useState(null);

  const tarifQ = useQuery({
    queryKey: ['TarifIuran', 'ppdb'],
    queryFn: () => base44.entities.TarifIuran.filter({ status: 'Aktif' }),
  });
  const tarifList = (tarifQ.data || []).filter((t) => ['PPDB Gel 1', 'PPDB Gel 2'].includes(t.jenis_iuran));

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Biaya gelombang mengikuti nominal Tarif Iuran yang ditetapkan Bendahara
  const pilihTarif = (id) => {
    const t = tarifList.find((x) => x.id === id);
    setForm((f) => ({
      ...f,
      tarif_iuran_id: id,
      biaya: t ? String(t.nominal ?? '') : '',
      tahun_ajaran: t?.tahun_ajaran || '',
    }));
  };

  const buka = (g) => {
    setEdit(g || null);
    if (g) {
      // Tampilkan nominal tarif terkini agar tidak menyimpan angka lama
      const t = tarifList.find((x) => x.id === g.tarif_iuran_id);
      setForm({
        ...empty(),
        ...g,
        biaya: String(t?.nominal ?? g.biaya ?? ''),
        biaya_yatim: g.biaya_yatim ? String(g.biaya_yatim) : '',
        biaya_yatim_piatu: g.biaya_yatim_piatu ? String(g.biaya_yatim_piatu) : '',
        rincian_biaya: Array.isArray(g.rincian_biaya) ? g.rincian_biaya : [],
      });
    } else {
      setForm(empty());
    }
    setOpen(true);
  };

  const simpan = async () => {
    if (!form.nama.trim()) { toast({ title: 'Nama gelombang wajib diisi', variant: 'destructive' }); return; }
    if (!form.tarif_iuran_id) { toast({ title: 'Pilih Tarif Iuran terlebih dahulu', description: 'Biaya dan tahun pelajaran mengikuti tarif dari Bendahara.', variant: 'destructive' }); return; }
    // Nominal gelombang selalu mengikuti Tarif Iuran yang ditetapkan Bendahara
    const tarif = tarifList.find((t) => t.id === form.tarif_iuran_id);
    const biaya = Number(tarif?.nominal ?? form.biaya) || 0;
    const rincian = Array.isArray(form.rincian_biaya) ? form.rincian_biaya : [];
    if (rincian.length > 0) {
      const total = totalRincian(rincian);
      if (total !== biaya) {
        toast({
          title: 'Total rincian belum sesuai',
          description: `Total ${fmtRp(total)} harus sama dengan biaya gelombang ${fmtRp(biaya)}.`,
          variant: 'destructive',
        });
        return;
      }
    }

    setBusy(true);
    try {
      const res = await base44.functions.invoke('simpanGelombangBiaya', {
        id: edit?.id || '',
        ...form,
        biaya,
        tahun_ajaran: String(tarif?.tahun_ajaran || form.tahun_ajaran || '').trim() || tahunAjaran || '',
      });
      if (res?.data?.error) throw new Error(res.data.error);

      toast({
        title: 'Gelombang disimpan',
        description: `${form.nama} — pengaturan biaya berlaku untuk pendaftar baru.`,
      });
      setOpen(false);
      onChanged?.();
    } catch (e) {
      toast({ title: 'Gagal menyimpan', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  // Perbaiki biaya seluruh pendaftar yang sudah ada (idempoten)
  const [busySinkron, setBusySinkron] = useState(false);
  const sinkronSemua = async () => {
    setBusySinkron(true);
    try {
      const res = await base44.functions.invoke('sinkronTarifSpmb', {});
      const h = res?.data || {};
      toast({
        title: 'Biaya pendaftar disinkronkan',
        description: `${h.gelombang_diperbarui || 0} gelombang dan ${h.pendaftar_diperbarui || 0} pendaftar diperbarui mengikuti Tarif Iuran${Number(h.pendaftar_dilewati) > 0 ? ` · ${h.pendaftar_dilewati} pendaftar bersnapshot tetap` : ''}.`,
      });
      onChanged?.();
    } catch (e) {
      toast({ title: 'Gagal sinkronisasi', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusySinkron(false);
    }
  };

  const hapusGelombang = async () => {
    if (!hapus) return;
    try {
      await base44.entities.GelombangSPMB.delete(hapus.id);
      toast({ title: 'Gelombang dihapus', description: hapus.nama });
      setHapus(null);
      onChanged?.();
    } catch (e) {
      toast({ title: 'Gagal menghapus', description: String(e?.message || e), variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Gelombang Pendaftaran</h2>
          <p className="text-sm text-slate-500">Biaya tiap gelombang mengikuti Tarif Iuran PPDB. Rincian item dan biaya khusus berlaku untuk pendaftar baru.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={sinkronSemua} disabled={busySinkron} className="gap-2 bg-white">
            <RefreshCw className={`w-4 h-4 ${busySinkron ? 'animate-spin' : ''}`} /> Sinkronkan Biaya
          </Button>
          <Button onClick={() => buka(null)} className="gap-2"><Plus className="w-4 h-4" /> Tambah Gelombang</Button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {(!gelombangList || gelombangList.length === 0) ? (
          <div className="p-10 text-center text-slate-400 text-sm">Belum ada gelombang. Tambahkan gelombang pertama.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 uppercase tracking-wider border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-3 font-semibold">Gelombang</th>
                  <th className="px-4 py-3 font-semibold">Periode</th>
                  <th className="px-4 py-3 font-semibold text-right">Biaya</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {gelombangList.map((g) => (
                  <tr key={g.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium text-slate-800">
                      {g.nama}
                      {g.tahun_ajaran && <span className="block text-[11px] font-normal text-slate-400">TP {g.tahun_ajaran}</span>}
                      {tarifList.find((t) => t.id === g.tarif_iuran_id) && (
                        <span className="block text-[11px] font-normal text-teal-600">
                          Tarif: {tarifList.find((t) => t.id === g.tarif_iuran_id).nama}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {g.tanggal_mulai || '-'}{g.tanggal_selesai ? ` s/d ${g.tanggal_selesai}` : ''}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span className="font-semibold text-slate-800">{fmtRp(g.biaya)}</span>
                      {(g.rincian_biaya?.length > 0 || (g.biaya_khusus_aktif && (g.biaya_yatim || g.biaya_yatim_piatu))) && (
                        <span className="block text-[11px] font-normal text-slate-400">
                          {g.rincian_biaya?.length > 0 ? `${g.rincian_biaya.length} item` : ''}
                          {g.rincian_biaya?.length > 0 && g.biaya_khusus_aktif && (g.biaya_yatim || g.biaya_yatim_piatu) ? ' · ' : ''}
                          {g.biaya_khusus_aktif && g.biaya_yatim ? `Yatim ${fmtRp(g.biaya_yatim)}` : ''}
                          {g.biaya_khusus_aktif && g.biaya_yatim_piatu ? ` · Yatim Piatu ${fmtRp(g.biaya_yatim_piatu)}` : ''}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${g.status === 'Tidak Aktif' ? 'bg-slate-100 text-slate-500' : 'bg-emerald-100 text-emerald-700'}`}>
                        {g.status || 'Aktif'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex gap-1">
                        <button onClick={() => buka(g)} className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50" title="Ubah">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => setHapus(g)} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50" title="Hapus">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{edit ? 'Ubah Gelombang' : 'Tambah Gelombang'}</DialogTitle></DialogHeader>
          <div className="grid gap-4 md:grid-cols-2">
            {/* Kolom kiri — data gelombang */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <CalendarDays className="w-4 h-4 text-slate-400" />
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Data Gelombang</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-600">Nama Gelombang</Label>
                <Input value={form.nama} onChange={(e) => set('nama', e.target.value)} placeholder="Gelombang 1" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Tanggal Mulai</Label>
                  <Input type="date" value={form.tanggal_mulai} onChange={(e) => set('tanggal_mulai', e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Tanggal Selesai</Label>
                  <Input type="date" value={form.tanggal_selesai} onChange={(e) => set('tanggal_selesai', e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-600">Tarif Iuran (ditetapkan Bendahara)</Label>
                <Select value={form.tarif_iuran_id || ''} onValueChange={pilihTarif}>
                  <SelectTrigger><SelectValue placeholder="Pilih tarif PPDB..." /></SelectTrigger>
                  <SelectContent>
                    {tarifList.length === 0 && <SelectItem value="__kosong__" disabled>Belum ada tarif PPDB</SelectItem>}
                    {tarifList.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.nama} — {fmtRp(t.nominal)} (TA {t.tahun_ajaran || '-'})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-slate-400">Biaya gelombang mengikuti nominal tarif terpilih.</p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-600">Biaya Pendaftaran</Label>
                <Input value={form.biaya ? fmtRp(Number(form.biaya) || 0) : '-'} readOnly className="bg-slate-50 text-slate-600" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Tahun Pelajaran</Label>
                  <Input value={form.tahun_ajaran || '-'} readOnly className="bg-slate-50 text-slate-600" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-600">Status</Label>
                  <Select value={form.status} onValueChange={(v) => set('status', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Aktif">Aktif</SelectItem>
                      <SelectItem value="Tidak Aktif">Tidak Aktif</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-600">Keterangan</Label>
                <Input value={form.keterangan} onChange={(e) => set('keterangan', e.target.value)} />
              </div>
            </div>

            {/* Kolom kanan — rincian biaya & biaya khusus */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                <Wallet className="w-4 h-4 text-slate-400" />
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">Rincian Biaya</p>
              </div>
              <GelombangBiayaFields form={form} set={set} biaya={Number(form.biaya) || 0} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Batal</Button>
            <Button onClick={simpan} disabled={busy} className="gap-2">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Simpan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!hapus}
        onOpenChange={(o) => !o && setHapus(null)}
        onConfirm={hapusGelombang}
        title="Hapus Gelombang"
        description={`Gelombang "${hapus?.nama}" akan dihapus. Lanjutkan?`}
      />
    </div>
  );
}