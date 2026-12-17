import React, { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Wallet, User, Plus, Printer } from 'lucide-react';
import { fmtRp } from '@/lib/spmbUtils';
import { statusPembayaran } from '@/lib/spmbRepo';
import FormTambahPembayaran from './pembayaran/FormTambahPembayaran';
import RiwayatPembayaranTable from './pembayaran/RiwayatPembayaranTable';
import PendaftarCetakDialog from './pendaftar/PendaftarCetakDialog';
import BiayaKeringananCard from './pembayaran/BiayaKeringananCard';

const WARNA_STATUS = {
  Lunas: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cicilan: 'bg-amber-50 text-amber-700 border-amber-200',
};

export default function PembayaranSpmbDialog({
  open,
  onOpenChange,
  pendaftar,
  pendaftarList,
  gelombangList,
  canInput,
  canHapus,
  canBiaya,
  onChanged,
}) {
  const { toast } = useToast();
  const [pilihId, setPilihId] = useState('');
  const [tambahOpen, setTambahOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyHapus, setBusyHapus] = useState('');
  const [gelombangId, setGelombangId] = useState('');
  const [cetakOpen, setCetakOpen] = useState(false);
  // payment_id dibuat sekali per sesi input agar klik ulang tidak menghasilkan pembayaran ganda
  const paymentIdRef = useRef('');

  // Hanya disetel saat dialog dibuka / pendaftar berganti — penyegaran data
  // di latar belakang tidak boleh mengosongkan isian yang sedang diketik.
  useEffect(() => {
    if (!open) return;
    setPilihId(pendaftar?.id || '');
    setTambahOpen(false);
    setGelombangId(pendaftar?.gelombang_id || '');
    paymentIdRef.current = '';
  }, [open, pendaftar?.id]);

  const target = pendaftar?.id
    ? pendaftar
    : (pendaftarList || []).find((p) => p.id === pilihId) || null;

  const biaya = Number(target?.biaya_akhir) || Number(target?.biaya_tertagih) || 0;
  const tarifDasar = Number(target?.tarif_dasar) || 0;
  const dibayar = Number(target?.total_dibayar) || 0;
  const sisa = Math.max(0, biaya - dibayar);
  const kelebihan = Math.max(0, dibayar - biaya);
  const persen = biaya > 0 ? Math.min(100, Math.round((dibayar / biaya) * 100)) : 0;
  const status = target?.payment_status || statusPembayaran(dibayar, biaya) || 'Belum Bayar';

  const bukaTambah = () => {
    if (!paymentIdRef.current && target) {
      paymentIdRef.current = `SPMB-${target.reg_number}-${Date.now()}`;
    }
    setTambahOpen(true);
  };

  const simpan = async (data) => {
    if (!target) return;
    if (!paymentIdRef.current) {
      paymentIdRef.current = `SPMB-${target.reg_number}-${Date.now()}`;
    }
    setBusy(true);
    try {
      const res = await base44.functions.invoke('catatPembayaranSpmb', {
        pendaftar_id: target.id,
        payment_id: paymentIdRef.current,
        tanggal: data.tanggal,
        nominal: data.nominal,
        catatan: data.catatan,
        gelombang_id: data.gelombang_id || '',
      });
      const hasil = res?.data || {};
      if (hasil.error) throw new Error(hasil.error);

      toast({
        title: hasil.sudah_ada ? 'Pembayaran sudah tercatat' : 'Pembayaran tercatat',
        description: `${fmtRp(data.nominal)} — ${target.nama} · masuk buku kas Bendahara`,
      });
      paymentIdRef.current = '';
      setTambahOpen(false);
      onChanged?.();
    } catch (e) {
      toast({ title: 'Gagal menyimpan pembayaran', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  const hapus = async (r) => {
    const yakin = window.confirm(
      `Hapus pembayaran ${fmtRp(r.nominal)} tanggal ${r.tanggal}?\n\n` +
      'Transaksi buku kas yang tertaut ikut dihapus, lalu total & status pembayaran dihitung ulang.'
    );
    if (!yakin) return;
    setBusyHapus(r.payment_id);
    try {
      const res = await base44.functions.invoke('hapusPembayaranSpmb', {
        pendaftar_id: target.id,
        payment_id: r.payment_id,
      });
      if (res?.data?.error) throw new Error(res.data.error);
      toast({ title: 'Pembayaran dihapus', description: fmtRp(r.nominal) });
      onChanged?.();
    } catch (e) {
      toast({ title: 'Gagal menghapus', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusyHapus('');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <Wallet className="w-5 h-5 text-emerald-600" /> Pembayaran
          </DialogTitle>
        </DialogHeader>

        {!target ? (
          <div className="space-y-1">
            <Label className="text-xs text-slate-600">Pendaftar</Label>
            <Select value={pilihId} onValueChange={setPilihId}>
              <SelectTrigger><SelectValue placeholder="Pilih pendaftar..." /></SelectTrigger>
              <SelectContent>
                {(pendaftarList || []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.nama} — {p.reg_number}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Identitas + ringkasan tagihan */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 text-slate-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 leading-tight">{target.nama}</p>
                  <p className="text-sm text-slate-500 font-mono">{target.reg_number}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                      {target.wave || 'Gelombang -'}
                    </span>
                    <span className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${WARNA_STATUS[status] || 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                      {status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-200 space-y-1.5 text-sm">
                {tarifDasar > 0 && tarifDasar !== biaya && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Tarif Dasar Gelombang</span>
                    <span className="font-medium text-slate-500">{fmtRp(tarifDasar)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Kewajiban Akhir</span>
                  <span className="font-semibold text-slate-800">{fmtRp(biaya)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Sudah Dibayar</span>
                  <span className="font-semibold text-emerald-600">{fmtRp(dibayar)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Sisa</span>
                  <span className={`font-semibold ${sisa > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{fmtRp(sisa)}</span>
                </div>
                {kelebihan > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Kelebihan Bayar</span>
                    <span className="font-semibold text-amber-600">{fmtRp(kelebihan)}</span>
                  </div>
                )}
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden mt-2">
                  <div
                    className={`h-full rounded-full ${sisa > 0 ? 'bg-emerald-500' : 'bg-emerald-600'}`}
                    style={{ width: `${persen}%` }}
                  />
                </div>
              </div>
            </div>

            <BiayaKeringananCard
              pendaftar={target}
              gelombangList={gelombangList}
              canEdit={!!canBiaya}
              onSaved={onChanged}
            />

            {/* Riwayat pembayaran */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="font-semibold text-slate-800">Riwayat Pembayaran</h3>
                {canInput && !tambahOpen && (
                  <Button size="sm" onClick={bukaTambah} className="h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700">
                    <Plus className="w-3.5 h-3.5" /> Tambah Biaya
                  </Button>
                )}
              </div>

              {tambahOpen && (
                <div className="mb-2">
                  <FormTambahPembayaran
                    sisa={sisa}
                    busy={busy}
                    butuhGelombang={!target.gelombang_id && !target.wave}
                    gelombangList={gelombangList}
                    gelombangId={gelombangId}
                    onGelombang={setGelombangId}
                    onSimpan={simpan}
                    onBatal={() => { setTambahOpen(false); paymentIdRef.current = ''; }}
                  />
                </div>
              )}

              <RiwayatPembayaranTable
                pembayaran={target.pembayaran}
                canHapus={canHapus}
                busyId={busyHapus}
                onHapus={hapus}
              />

              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700">Total Pembayaran</span>
                <span className="text-lg font-bold text-emerald-600">{fmtRp(dibayar)}</span>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          {target && dibayar > 0 && canInput && (
            <Button variant="outline" onClick={() => setCetakOpen(true)} className="gap-2">
              <Printer className="w-4 h-4" /> Bukti Pendaftaran
            </Button>
          )}
          <Button onClick={() => onOpenChange(false)}>Tutup</Button>
        </div>
      </DialogContent>

      <PendaftarCetakDialog
        open={cetakOpen}
        onOpenChange={setCetakOpen}
        data={target}
        jenis="bukti"
      />
    </Dialog>
  );
}