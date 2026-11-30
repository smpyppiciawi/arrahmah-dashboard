import React, { useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import { cetakElemen } from '@/lib/spmbPrint';
import FormulirPendaftaranPrint from './FormulirPendaftaranPrint';
import BuktiPendaftaranPrint from './BuktiPendaftaranPrint';

const JUDUL = {
  formulir: 'Formulir Pendaftaran',
  bukti: 'Bukti Pendaftaran & Kwitansi',
};

export default function PendaftarCetakDialog({ open, onOpenChange, data, jenis = 'formulir' }) {
  const ref = useRef(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[860px] max-h-[92vh] overflow-y-auto p-0">
        <DialogHeader className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 pr-12">
          <DialogTitle className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-base">{JUDUL[jenis]} — {data?.nama || ''}</span>
            <Button onClick={() => cetakElemen(ref.current)} className="gap-2 h-9 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
              <Printer className="w-4 h-4" /> Cetak
            </Button>
          </DialogTitle>
        </DialogHeader>

        <div className="bg-slate-100 p-4 overflow-x-auto">
          <div ref={ref}>
            <div className="shadow-lg">
              {jenis === 'formulir' ? <FormulirPendaftaranPrint d={data} /> : <BuktiPendaftaranPrint d={data} />}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}