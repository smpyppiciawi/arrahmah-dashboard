import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, ExternalLink, FilePenLine, Loader2, Printer } from "lucide-react";

export default function SuratArsipDialog({ jenis, nama, fileUri, onClose, onRegenerate }) {
  const isKeluar = jenis === 'keluar';

  const { data: signedUrl, isLoading } = useQuery({
    queryKey: ['surat-mutasi-signed', fileUri],
    queryFn: async () => {
      const res = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 900 });
      return res?.signed_url || '';
    },
    enabled: !!fileUri,
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="w-[96vw] max-w-4xl max-h-[92vh] flex flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="flex-shrink-0 px-5 py-4 border-b border-slate-100">
          <DialogTitle className="text-left text-base">
            Surat Mutasi {isKeluar ? 'Keluar' : 'Masuk'} — {nama || '-'}
            <span className="block text-xs font-normal text-slate-400 mt-0.5">
              PDF final yang sudah disetujui dan tersimpan pada Data Siswa Mutasi.
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 p-4 bg-slate-100 overflow-hidden">
          {isLoading ? (
            <div className="h-[62vh] flex items-center justify-center text-slate-400 text-sm">
              <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Memuat dokumen...
            </div>
          ) : signedUrl ? (
            <iframe
              src={signedUrl}
              title={`Surat Mutasi ${isKeluar ? 'Keluar' : 'Masuk'}`}
              className="w-full h-[62vh] rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="h-[62vh] flex items-center justify-center text-slate-400 text-sm">
              Dokumen surat tidak dapat dibuka.
            </div>
          )}
        </div>

        <div className="flex-shrink-0 flex flex-wrap items-center justify-end gap-2 px-5 py-3 border-t border-slate-100 bg-white">
          {onRegenerate && (
            <Button variant="outline" className="text-amber-600 border-amber-200 hover:bg-amber-50" onClick={onRegenerate}>
              <FilePenLine className="w-4 h-4 mr-1.5" /> Buat Ulang Surat
            </Button>
          )}
          <Button variant="outline" asChild disabled={!signedUrl}>
            <a href={signedUrl || '#'} target="_blank" rel="noreferrer">
              <Printer className="w-4 h-4 mr-1.5" /> Buka / Cetak
            </a>
          </Button>
          <Button variant="outline" asChild disabled={!signedUrl}>
            <a href={signedUrl || '#'} download={`Surat_Mutasi_${isKeluar ? 'Keluar' : 'Masuk'}_${(nama || 'Siswa').replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`}>
              <Download className="w-4 h-4 mr-1.5" /> Unduh PDF
            </a>
          </Button>
          <Button variant="outline" asChild disabled={!signedUrl}>
            <a href={signedUrl || '#'} target="_blank" rel="noreferrer">
              <ExternalLink className="w-4 h-4 mr-1.5" /> Tab Baru
            </a>
          </Button>
          <Button onClick={onClose}>Tutup</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}