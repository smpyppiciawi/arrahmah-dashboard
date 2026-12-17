import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Save, CalendarClock, Wallet } from 'lucide-react';
import RupiahInput from '@/components/ui/RupiahInput';
import { JENIS_PEMBIAYAAN } from '@/lib/spmbDaftar';
import { fmtRp } from '@/lib/spmbUtils';
import { perbaruiPendaftar, hitungUlangPembayaran } from '@/lib/spmbRepo';

export default function PembayaranFormDialog({ open, onOpenChange, pendaftar, pendaftarList, gelombangList, tahunAjaran, picName, onSaved }) {
  const { toast } = useToast();
  const [pendaftarId, setPendaftarId] = useState('');
  const [gelombangId, setGelombangId] = useState('');
  const [jenis, setJenis] = useState('Biaya Pendaftaran');
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [nominal, setNominal] = useState('');
  const [catatan, setCatatan] = useState('');
  const [busy, setBusy] = useState(false);

  // Sumber resmi biaya: Tarif Iuran yang ditetapkan Bendahara
  const tarifQ = useQuery({
    queryKey: ['TarifIuran', 'spmb-aktif'],
    queryFn: () => base44.entities.TarifIuran.filter({ status: 'Aktif' }),
    enabled: open,
  });
  const tarifList = tarifQ.data || [];

  useEffect(() => {
    if (open) {
      setPendaftarId(pendaftar?.id || '');
      setGelombangId(pendaftar?.gelombang_id || '');
      setJenis('Biaya Pendaftaran');
      setTanggal(new Date().toISOString().slice(0, 10));
      setNominal(pendaftar?.biaya_tertagih ? String(pendaftar.biaya_tertagih) : '');
      setCatatan('');
    }
  }, [open, pendaftar]);

  const target = useMemo(
    () => (pendaftar?.id ? pendaftar : (pendaftarList || []).find((p) => p.id === pendaftarId) || null),
    [pendaftar, pendaftarList, pendaftarId]
  );

  const gelombang = useMemo(
    () => (gelombangList || []).find((g) => g.id === gelombangId) || null,
    [gelombangList, gelombangId]
  );

  const tarif = useMemo(() => {
    const id = gelombang?.tarif_iuran_id || target?.tarif_iuran_id;
    return id ? tarifList.find((t) => t.id === id) || null : null;
  }, [gelombang, target, tarifList]);

  const tahunKas = tahunAjaran || '';
  const tahunTujuan = target?.tahun_ajaran || gelombang?.tahun_ajaran || '';

  const pilihGelombang = (id) => {
    setGelombangId(id);
    const g = (gelombangList || []).find((x) => x.id === id);
    const t = g?.tarif_iuran_id ? tarifList.find((x) => x.id === g.tarif_iuran_id) : null;
    const nilai = t?.nominal || g?.biaya;
    if (nilai) setNominal(String(nilai));
  };

  const handleSave = async () => {
    if (!target) { toast({ title: 'Pilih pendaftar dulu', variant: 'destructive' }); return; }
    const jml = Number(nominal) || 0;
    if (jml <= 0) { toast({ title: 'Nominal wajib diisi', variant: 'destructive' }); return; }
    if (!tahunTujuan) {
      toast({ title: 'Tahun ajaran tujuan belum diisi', description: 'Lengkapi tahun ajaran pendaftar dulu.', variant: 'destructive' });
      return;
    }

    setBusy(true);
    try {
      const paymentId = `SPMB-${target.reg_number}-${Date.now()}`;
      const tarifId = tarif?.id || gelombang?.tarif_iuran_id || target.tarif_iuran_id || '';

      const keu = await base44.entities.Keuangan.create({
        tanggal,
        jenis: 'Pemasukan',
        tipe_transaksi: 'Daftar Ulang',
        kategori: 'Daftar Ulang',
        uraian: `SPMB ${target.reg_number} — ${target.nama} (${jenis}${gelombang ? ' · ' + gelombang.nama : ''})${catatan ? ' — ' + catatan : ''}`,
        jumlah: jml,
        siswa_id: target.finalized && target.siswa_id ? target.siswa_id : '',
        siswa_uid: target.finalized ? (target.uid || '') : '',
        tarif_iuran_id: tarifId,
        ref_payment_id: paymentId,
        nama_siswa: target.nama,
        sumber_rekening: 'SPMB',
        pic: picName || 'Petugas SPMB',
        status_bayar: 'Lunas',
        // Dua dimensi: tahun kas saat uang diterima, dan tahun ajaran tujuan pendaftaran
        tahun_ajaran: tahunKas,
        spmb_uid: target.uid || '',
        spmb_reg_number: target.reg_number || '',
        spmb_tahun_ajaran: tahunTujuan,
      });

      await base44.entities.SPMBPembayaran.create({
        pendaftar_id: target.id,
        reg_number: target.reg_number || '',
        uid: target.uid || '',
        nama: target.nama || '',
        payment_id: paymentId,
        tanggal,
        jenis,
        nominal: jml,
        catatan,
        keuangan_id: keu.id,
        tahun_ajaran_kas: tahunKas,
        tahun_ajaran_tujuan: tahunTujuan,
        dicatat_oleh: picName || 'Petugas SPMB',
        sumber: 'Input Manual',
      });

      const patch = {};
      if (!target.tahun_ajaran) patch.tahun_ajaran = tahunTujuan;
      if (!target.tarif_iuran_id && tarifId) patch.tarif_iuran_id = tarifId;
      if (Object.keys(patch).length > 0) await perbaruiPendaftar(target.id, patch);
      await hitungUlangPembayaran(target.id);

      // Pembayaran yang dicatat pada tahun kas berbeda dari tahun tujuan sudah masuk kas
      // tahun tersebut → diakui sebagai "sudah dibayar" pada kewajiban PPDB siswa aktif
      // agar tunggakan tahun tujuan tidak menghitung ulang.
      if (target.finalized && target.tagihan_biaya_khusus_id && tahunKas && tahunTujuan && tahunKas !== tahunTujuan) {
        try {
          const tgh = await base44.entities.BiayaKhusus.get(target.tagihan_biaya_khusus_id);
          await base44.entities.BiayaKhusus.update(tgh.id, { sudah_bayar: (Number(tgh.sudah_bayar) || 0) + jml });
        } catch (e) { /* tagihan belum ada — diabaikan */ }
      }

      toast({
        title: 'Pembayaran tercatat',
        description: `${fmtRp(jml)} — ${target.nama} (kas ${tahunKas || '-'} · tujuan ${tahunTujuan})`,
      });
      onSaved?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: 'Gagal menyimpan pembayaran', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Input Pembayaran SPMB</DialogTitle>
          <DialogDescription>Pembayaran otomatis tercatat pada Transaksi Bendahara.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {!pendaftar?.id && (
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Pendaftar</Label>
              <Select value={pendaftarId} onValueChange={setPendaftarId}>
                <SelectTrigger><SelectValue placeholder="Pilih pendaftar..." /></SelectTrigger>
                <SelectContent>
                  {(pendaftarList || []).map((p) => <SelectItem key={p.id} value={p.id}>{p.nama} — {p.reg_number}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {target && (
            <div className="bg-slate-50 rounded-xl px-3 py-2">
              <p className="font-semibold text-slate-800">{target.nama}</p>
              <p className="text-xs text-slate-500 font-mono">{target.reg_number} · dibayar {fmtRp(target.total_dibayar)}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-200 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1"><Wallet className="w-3 h-3" /> Tahun Kas</p>
              <p className="text-sm font-semibold text-slate-800">{tahunKas || '-'}</p>
            </div>
            <div className="rounded-xl border border-slate-200 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1"><CalendarClock className="w-3 h-3" /> TA Tujuan</p>
              <p className="text-sm font-semibold text-slate-800">{tahunTujuan || '-'}</p>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Gelombang</Label>
            <Select value={gelombangId} onValueChange={pilihGelombang}>
              <SelectTrigger><SelectValue placeholder="Pilih gelombang..." /></SelectTrigger>
              <SelectContent>
                {(gelombangList || []).map((g) => <SelectItem key={g.id} value={g.id}>{g.nama}{g.biaya ? ` — ${fmtRp(g.biaya)}` : ''}</SelectItem>)}
              </SelectContent>
            </Select>
            {tarif && (
              <p className="text-[11px] text-slate-500">
                Tarif Bendahara: <span className="font-semibold text-slate-700">{tarif.nama}</span> · {fmtRp(tarif.nominal)} · TA {tarif.tahun_ajaran || '-'}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Jenis Pembiayaan</Label>
              <Select value={jenis} onValueChange={setJenis}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{JENIS_PEMBIAYAAN.map((j) => <SelectItem key={j} value={j}>{j}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-600">Tanggal</Label>
              <Input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Nominal</Label>
            <RupiahInput value={nominal} onChange={setNominal} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Catatan</Label>
            <Input value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Opsional" />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button onClick={handleSave} disabled={busy} className="gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Simpan
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}