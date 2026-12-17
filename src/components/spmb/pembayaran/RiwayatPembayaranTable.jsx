import React from 'react';
import { Button } from '@/components/ui/button';
import { Loader2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { fmtRp } from '@/lib/spmbUtils';

function tanggalRingkas(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return format(d, 'd MMM yyyy', { locale: idLocale });
}

export default function RiwayatPembayaranTable({ pembayaran, canHapus, busyId, onHapus }) {
  const rows = [...(pembayaran || [])].sort((a, b) => String(a.tanggal || '').localeCompare(String(b.tanggal || '')));

  if (rows.length === 0) {
    return (
      <div className="border border-dashed border-slate-200 rounded-xl px-4 py-6 text-center text-sm text-slate-400">
        Belum ada pembayaran.
      </div>
    );
  }

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-slate-500 uppercase tracking-wider bg-slate-50 border-b border-slate-200">
            <th className="px-4 py-2.5 font-semibold w-12">No</th>
            <th className="px-4 py-2.5 font-semibold">Tanggal</th>
            <th className="px-4 py-2.5 font-semibold text-right">Nominal</th>
            <th className="px-4 py-2.5 font-semibold">Catatan</th>
            {canHapus && <th className="px-4 py-2.5 w-10" />}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.payment_id || r.id || i} className="border-b border-slate-100 last:border-0">
              <td className="px-4 py-2.5 text-slate-600">{i + 1}</td>
              <td className="px-4 py-2.5 text-slate-700">{tanggalRingkas(r.tanggal)}</td>
              <td className="px-4 py-2.5 text-right font-semibold text-emerald-600">{fmtRp(r.nominal)}</td>
              <td className="px-4 py-2.5 text-slate-600">{r.catatan || '-'}</td>
              {canHapus && (
                <td className="px-4 py-2 text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0 text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                    disabled={busyId === r.payment_id}
                    onClick={() => onHapus(r)}
                    title="Hapus pembayaran"
                  >
                    {busyId === r.payment_id
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Trash2 className="w-3.5 h-3.5" />}
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}