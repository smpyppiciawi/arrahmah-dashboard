import React from 'react';
import { Button } from '@/components/ui/button';
import StatusBadge from '@/components/spmb/StatusBadge';
import { sesiAktif, wawancaraSelesai } from '@/hooks/useWawancaraSession';
import { CalendarDays, UserRound, Home, Loader2, ArrowRight, Lock, CheckCircle2, Pencil } from 'lucide-react';

export default function WawancaraKartu({ d, userId, onBuka, onMakeDraft, busyId, canManage }) {
  const proses = sesiAktif(d);
  const selesai = wawancaraSelesai(d);
  const milikSaya = proses && d.interview_lock_by_id === userId;
  const jumlahJawaban = (d.interview_answers || []).length;

  const badge = selesai
    ? { teks: 'Selesai Wawancara', kelas: 'bg-emerald-100 text-emerald-700', Ikon: CheckCircle2 }
    : proses
      ? { teks: `Sedang diwawancara: ${d.interview_lock_nama || 'Pewawancara'}`, kelas: 'bg-amber-100 text-amber-700', Ikon: Lock }
      : { teks: 'Belum Wawancara', kelas: 'bg-slate-100 text-slate-500', Ikon: Pencil };
  const Ikon = badge.Ikon;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 truncate">{d.nama}</p>
          <p className="font-mono text-xs text-slate-500">{d.reg_number}</p>
          {d.previous_school && <p className="text-[11px] text-slate-400 truncate">{d.previous_school}</p>}
        </div>
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          <StatusBadge status={d.status} />
          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${badge.kelas}`}>
            <Ikon className="w-3 h-3" /> {badge.teks}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-slate-500">
        {d.interview_date && (
          <span className="inline-flex items-center gap-1"><CalendarDays className="w-3.5 h-3.5" />{d.interview_date}</span>
        )}
        {d.interview_officer && (
          <span className="inline-flex items-center gap-1"><UserRound className="w-3.5 h-3.5" />{d.interview_officer}</span>
        )}
        {jumlahJawaban > 0 && <span>{jumlahJawaban} jawaban tersimpan</span>}
      </div>

      {d.interview_notes && (
        <p className="text-sm text-slate-700 bg-slate-50 rounded-lg p-3 line-clamp-3">{d.interview_notes}</p>
      )}

      <div className="pt-1 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        {canManage ? (
          <Button
            size="sm"
            variant={selesai ? 'outline' : 'default'}
            className="gap-1.5 h-8"
            disabled={proses && !milikSaya}
            onClick={() => onBuka(d)}
          >
            {selesai ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            {selesai ? 'Lihat Hasil' : milikSaya ? 'Lanjutkan' : proses ? 'Sedang Diproses' : 'Mulai Wawancara'}
          </Button>
        ) : <span className="text-[11px] text-slate-400">Hanya lihat</span>}

        {d.finalized && !d.homevisit_id && (jumlahJawaban > 0 || d.interview_notes) && (
          <Button size="sm" variant="outline" className="gap-1.5 h-8" disabled={busyId === d.id} onClick={() => onMakeDraft(d)}>
            {busyId === d.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Home className="w-3.5 h-3.5" />}
            Draf Home Visit
          </Button>
        )}
      </div>
    </div>
  );
}