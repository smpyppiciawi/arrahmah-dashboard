import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Save } from 'lucide-react';

export default function KuotaDialog({ open, onOpenChange, pengaturan, tahunAjaran, onSaved }) {
  const { toast } = useToast();
  const [nilai, setNilai] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setNilai(String(pengaturan?.kuota ?? ''));
  }, [open, pengaturan?.id]);

  const simpan = async () => {
    setBusy(true);
    try {
      const kuota = Number(nilai) || 0;
      if (pengaturan?.id) {
        await base44.entities.PengaturanSPMB.update(pengaturan.id, { kuota });
      } else {
        await base44.entities.PengaturanSPMB.create({ kuota, tahun_ajaran: tahunAjaran || '' });
      }
      toast({ title: 'Kuota disimpan', description: `${kuota} pendaftar` });
      onSaved?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: 'Gagal menyimpan kuota', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Kuota Pendaftar</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-600">Jumlah kuota yang akan diterima</p>
            <Input
              type="number"
              min="0"
              value={nilai}
              onChange={(e) => setNilai(e.target.value)}
              placeholder="Contoh: 120"
              className="bg-white"
              autoFocus
            />
            <p className="text-[11px] text-slate-400">
              Kuota dipakai untuk memantau jumlah kursi tersedia dan yang sudah terpakai.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
            <Button onClick={simpan} disabled={busy} className="gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}