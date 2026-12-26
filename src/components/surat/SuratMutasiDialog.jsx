import React, { useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { FileCheck2, Loader2 } from "lucide-react";
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import SuratMutasiDocument from '@/components/surat/SuratMutasiDocument';
import {
  susunSuratKeluar, susunSuratMasuk, FIELD_KELUAR, FIELD_MASUK,
} from '@/lib/suratMutasi';

const A4_W = 794;

export default function SuratMutasiDialog({ jenis, siswa = null, mutasi, onClose, onSaved }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState(false);
  const [scale, setScale] = useState(0.7);
  const previewBoxRef = useRef(null);
  const captureRef = useRef(null);

  const isKeluar = jenis === 'keluar';
  const fields = isKeluar ? FIELD_KELUAR : FIELD_MASUK;

  const { data: profilList = [], isFetched: profilFetched } = useQuery({
    queryKey: ['profil-sekolah'],
    queryFn: () => base44.entities.ProfilSekolah.list(),
  });

  const { data: siswaQuery, isFetched: siswaFetched } = useQuery({
    queryKey: ['surat-siswa', mutasi?.siswa_id],
    queryFn: () => base44.entities.Siswa.get(mutasi.siswa_id),
    enabled: !siswa && !!mutasi?.siswa_id,
  });

  const siswaData = siswa || siswaQuery || null;
  const siap = profilFetched && (siswa || !mutasi?.siswa_id || siswaFetched);

  useEffect(() => {
    if (data || !siap || !mutasi) return;
    const profil = profilList[0] || null;
    setData(isKeluar
      ? susunSuratKeluar(siswaData, mutasi, profil)
      : susunSuratMasuk(siswaData, mutasi, profil));
  }, [siap, data, mutasi, siswaData, profilList, isKeluar]);

  useEffect(() => {
    const el = previewBoxRef.current;
    if (!el) return;
    const hitung = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(1, (w - 16) / A4_W));
    };
    hitung();
    const ro = new ResizeObserver(hitung);
    ro.observe(el);
    return () => ro.disconnect();
  }, [data]);

  const set = (key, val) => setData((prev) => ({ ...prev, [key]: val }));

  const handleSimpan = async () => {
    if (!data) return;
    if (!data.nomor_surat?.trim()) {
      toast({ variant: 'destructive', title: 'Nomor surat belum diisi', description: 'Isi Nomor Surat sesuai penomoran pada data mutasi.' });
      return;
    }
    setSaving(true);
    try {
      const canvas = await html2canvas(captureRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
      });
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297);
      const blob = pdf.output('blob');
      const namaBersih = (data.nama || 'Siswa').replace(/[^a-zA-Z0-9]+/g, '_');
      const file = new File([blob], `Surat_Mutasi_${isKeluar ? 'Keluar' : 'Masuk'}_${namaBersih}.pdf`, { type: 'application/pdf' });
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });

      let user = null;
      try { user = await base44.auth.me(); } catch { /* abaikan */ }

      const entity = isKeluar ? base44.entities.SiswaKeluar : base44.entities.SiswaMasuk;
      await entity.update(mutasi.id, {
        surat_pdf_uri: file_uri,
        surat_dibuat_at: new Date().toISOString(),
        surat_dibuat_oleh: user?.full_name || '',
      });

      queryClient.invalidateQueries({ queryKey: [isKeluar ? 'siswaKeluar' : 'siswaMasuk'] });
      toast({ title: 'Surat tersimpan', description: 'PDF final disimpan pada Data Siswa Mutasi.' });
      onSaved?.(file_uri);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Gagal menyimpan surat', description: e?.message || 'Terjadi kesalahan.' });
    } finally {
      setSaving(false);
    }
  };

  const previewHeight = useMemo(() => Math.round(1123 * scale), [scale]);

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="w-[96vw] max-w-6xl h-[92vh] p-0 gap-0 flex flex-col overflow-hidden">
        <DialogHeader className="flex-shrink-0 px-5 py-4 border-b border-slate-100">
          <DialogTitle className="text-left text-base">
            Pratinjau & Edit Surat Mutasi {isKeluar ? 'Keluar' : 'Masuk'}
            <span className="block text-xs font-normal text-slate-400 mt-0.5">
              Periksa dan edit isi surat, lalu setujui untuk menyimpan PDF final pada Data Siswa Mutasi.
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 min-h-0 grid md:grid-cols-[minmax(0,380px)_1fr]">
          {/* Panel edit */}
          <div className="overflow-y-auto p-4 border-b md:border-b-0 md:border-r border-slate-100 space-y-3">
            {!data ? (
              <div className="flex items-center justify-center py-10 text-slate-400 text-sm">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Menyiapkan data surat...
              </div>
            ) : (
              fields.map((f) => (
                <div key={f.key} className={f.textarea ? '' : ''}>
                  <Label className="text-xs text-slate-500">{f.label}</Label>
                  {f.textarea ? (
                    <Textarea
                      value={data[f.key] || ''}
                      onChange={(e) => set(f.key, e.target.value)}
                      rows={3}
                      className="mt-1 text-sm"
                    />
                  ) : (
                    <Input
                      value={data[f.key] || ''}
                      onChange={(e) => set(f.key, e.target.value)}
                      className="mt-1 h-9 text-sm"
                    />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Pratinjau A4 */}
          <div ref={previewBoxRef} className="overflow-y-auto bg-slate-100 p-2 flex justify-center">
            {data && (
              <div style={{ width: A4_W * scale, height: previewHeight, flexShrink: 0 }}>
                <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
                  <SuratMutasiDocument jenis={jenis} data={data} />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex-shrink-0 flex flex-wrap items-center justify-end gap-2 px-5 py-3 border-t border-slate-100 bg-white">
          <Button variant="outline" onClick={onClose} disabled={saving}>Batal</Button>
          <Button onClick={handleSimpan} disabled={!data || saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <FileCheck2 className="w-4 h-4 mr-1.5" />}
            Setujui & Simpan PDF
          </Button>
        </div>

        {/* Salinan offscreen ukuran penuh untuk dijadikan PDF */}
        {data && (
          <div style={{ position: 'fixed', left: '-10000px', top: 0, pointerEvents: 'none' }} aria-hidden="true">
            <SuratMutasiDocument ref={captureRef} jenis={jenis} data={data} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}