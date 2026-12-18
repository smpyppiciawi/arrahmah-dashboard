import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import StatusBadge from '@/components/spmb/StatusBadge';
import { DOC_FIELDS } from '@/lib/spmbDaftar';
import { fmtRp } from '@/lib/spmbUtils';
import { perbaruiPendaftar } from '@/lib/spmbRepo';
import { usulKategori } from '@/lib/biayaSpmb';
import { Pencil, FileText, Receipt, Users } from 'lucide-react';
import DetailTabData from './DetailTabData';
import DetailTabSeragam from './DetailTabSeragam';
import DetailTabMengaji from './DetailTabMengaji';
import DetailTabPembayaran from './DetailTabPembayaran';

export default function PendaftarDetailDialog({ data, open, onOpenChange, canManage, onEdit, onCetak, onSaved }) {
  const [row, setRow] = useState(data);

  useEffect(() => {
    setRow(data);
  }, [data?.id]);

  if (!row) return null;

  const berkas = DOC_FIELDS.filter((b) => row[b.key]).length;
  const kategori = usulKategori(row);
  const gayaKategori = kategori === 'Yatim'
    ? 'border-blue-200 bg-blue-50 text-blue-700'
    : kategori === 'Yatim Piatu'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : '';

  const simpan = async (patch) => {
    await perbaruiPendaftar(row.id, patch);
    setRow((r) => ({ ...r, ...patch }));
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-3">
            <span>{row.nama}</span>
            <StatusBadge status={row.status} />
            <span className="font-mono text-xs font-normal text-slate-500">{row.reg_number}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Gelombang</p>
              <p className="text-sm font-semibold text-slate-800">{row.wave || '-'}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Biaya Tertagih</p>
              <p className="text-sm font-semibold text-slate-800">{fmtRp(row.biaya_tertagih)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Dibayar</p>
              <p className="text-sm font-semibold text-emerald-600">{fmtRp(row.total_dibayar)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Berkas</p>
              <p className="text-sm font-semibold text-slate-800">{berkas}/{DOC_FIELDS.length}</p>
            </div>
          </div>

          {kategori !== 'Reguler' && (
            <div className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${gayaKategori}`}>
              <Users className="h-4 w-4" />
              Keterangan: {kategori}
              <span className="font-normal opacity-80">
                (Ayah {row.father_status || 'Hidup'}, Ibu {row.mother_status || 'Hidup'})
              </span>
            </div>
          )}

          <Tabs defaultValue="data">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="data">Data</TabsTrigger>
              <TabsTrigger value="seragam">Seragam</TabsTrigger>
              <TabsTrigger value="mengaji">Mengaji</TabsTrigger>
              <TabsTrigger value="pembayaran">Pembayaran</TabsTrigger>
            </TabsList>

            <TabsContent value="data" className="pt-3">
              <DetailTabData key={`data-${row.id}`} row={row} canManage={canManage} onSave={simpan} />
            </TabsContent>
            <TabsContent value="seragam" className="pt-3">
              <DetailTabSeragam key={`seragam-${row.id}`} row={row} canManage={canManage} onSave={simpan} />
            </TabsContent>
            <TabsContent value="mengaji" className="pt-3">
              <DetailTabMengaji key={`mengaji-${row.id}`} row={row} canManage={canManage} onSave={simpan} />
            </TabsContent>
            <TabsContent value="pembayaran" className="pt-3">
              <DetailTabPembayaran row={row} />
            </TabsContent>
          </Tabs>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onCetak(row, 'formulir')} className="gap-2">
            <FileText className="h-4 w-4" /> Cetak Formulir
          </Button>
          <Button variant="outline" onClick={() => onCetak(row, 'bukti')} className="gap-2">
            <Receipt className="h-4 w-4" /> Cetak Bukti &amp; Kwitansi
          </Button>
          {canManage && (
            <Button onClick={() => onEdit(row)} className="gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
              <Pencil className="h-4 w-4" /> Ubah
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}