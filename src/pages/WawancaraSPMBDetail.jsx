import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { createPageUrl } from '@/utils';
import { useAuth } from '@/lib/AuthContext';
import SpmbGuard from '@/components/spmb/SpmbGuard';
import { WAWANCARA_SECTIONS, hitungKelengkapan } from '@/lib/spmbWawancara';
import useWawancaraSession from '@/hooks/useWawancaraSession';
import WawancaraHeader from '@/components/spmb/wawancara/WawancaraHeader';
import WawancaraProgress from '@/components/spmb/wawancara/WawancaraProgress';
import WawancaraSection from '@/components/spmb/wawancara/WawancaraSection';
import WawancaraSelesaiDialog from '@/components/spmb/wawancara/WawancaraSelesaiDialog';
import { ChevronLeft, ChevronRight, CheckCircle2, Lock, RotateCcw, Loader2 } from 'lucide-react';

function WawancaraDetailPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [id] = useState(() => new URLSearchParams(window.location.search).get('id') || '');
  const [step, setStep] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [busy, setBusy] = useState(false);

  const sesi = useWawancaraSession({ id, user, pewawancara: user?.full_name || '' });
  const { loading, mode, record, holder, answers, tanggal, menyimpan, tersimpanAt } = sesi;

  const kelengkapan = useMemo(() => hitungKelengkapan(answers), [answers]);
  const section = WAWANCARA_SECTIONS[step];
  const readOnly = mode !== 'edit';
  const pewawancaraTampil = mode === 'selesai' ? (record?.interview_officer || user?.full_name || '') : (user?.full_name || '');

  useEffect(() => {
    setCatatan(record?.interview_notes || '');
  }, [record?.id]);

  const kembali = async () => {
    await sesi.simpanSekarang();
    navigate(createPageUrl('WawancaraSPMB'));
  };

  const pindah = async (i) => {
    await sesi.simpanSekarang();
    setStep(i);
  };

  const simpanSelesai = async () => {
    setBusy(true);
    try {
      const ok = await sesi.selesaikan(catatan);
      if (ok) {
        setDialogOpen(false);
        navigate(createPageUrl('WawancaraSPMB'));
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center">
        <Loader2 className="w-5 h-5 animate-spin mx-auto text-slate-400" />
      </div>
    );
  }

  if (mode === 'notfound') {
    return (
      <div className="p-10 text-center space-y-3">
        <p className="text-sm text-slate-500">Data pendaftar tidak ditemukan.</p>
        <Button variant="outline" onClick={() => navigate(createPageUrl('WawancaraSPMB'))}>Kembali</Button>
      </div>
    );
  }

  if (mode === 'locked') {
    return (
      <div className="min-h-screen bg-slate-100">
        <WawancaraHeader
          pendaftar={record}
          pewawancara={pewawancaraTampil}
          tanggal={tanggal}
          onTanggal={() => {}}
          onBack={kembali}
          readOnly
        />
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-4 pb-10">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2">
            <p className="flex items-center gap-2 font-semibold text-amber-800">
              <Lock className="w-4 h-4" /> Sedang diwawancarai
            </p>
            <p className="text-sm text-amber-700">
              {record?.nama} sedang dalam proses wawancara oleh <b>{holder}</b>. Isian tidak dibuka agar jawaban tidak tertimpa.
            </p>
            <p className="text-xs text-amber-600">
              Halaman ini terbuka kembali bila pewawancara tersebut berhenti mengisi.
            </p>
            <Button variant="outline" onClick={kembali} className="mt-2">Kembali</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <WawancaraHeader
        pendaftar={record}
        pewawancara={pewawancaraTampil}
        tanggal={tanggal}
        onTanggal={sesi.setTanggal}
        onBack={kembali}
        readOnly={readOnly}
      />

      <div className="max-w-4xl mx-auto px-3 sm:px-4 py-4 pb-10 space-y-4">
        {mode === 'selesai' && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" /> Wawancara sudah selesai
            </p>
            <Button size="sm" variant="outline" onClick={sesi.bukaUlang} className="gap-1.5">
              <RotateCcw className="w-3.5 h-3.5" /> Buka Ulang
            </Button>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-5">
          <p className="text-sm font-bold text-slate-800">Detail Pertanyaan Wawancara</p>

          <WawancaraProgress step={step} onStep={pindah} kelengkapan={kelengkapan} />

          <WawancaraSection
            section={section}
            step={step}
            answers={answers}
            onChange={sesi.setJawaban}
            disabled={readOnly}
            pendaftar={record}
          />

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            {step > 0 ? (
              <Button variant="outline" onClick={() => pindah(step - 1)} className="gap-1.5">
                <ChevronLeft className="w-4 h-4" /> Kembali
              </Button>
            ) : <span />}

            {step < WAWANCARA_SECTIONS.length - 1 ? (
              <Button onClick={() => pindah(step + 1)} className="gap-1.5">
                Lanjut <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button onClick={() => setDialogOpen(true)} disabled={readOnly} className="gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Selesai
              </Button>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-400 text-center">
          {menyimpan ? 'Menyimpan…' : tersimpanAt ? 'Tersimpan otomatis' : 'Isian tersimpan otomatis setiap diisi'}
        </p>
      </div>

      <WawancaraSelesaiDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        catatan={catatan}
        onCatatan={setCatatan}
        onSimpan={simpanSelesai}
        busy={busy}
      />
    </div>
  );
}

export default function WawancaraSPMBDetail() {
  return <SpmbGuard><WawancaraDetailPage /></SpmbGuard>;
}