import React from 'react';
import { Wallet } from 'lucide-react';
import { Blok, Baris } from './detailBits';
import { fmtRp } from '@/lib/spmbUtils';

export default function DetailTabPembayaran({ row }) {
  const riwayat = row.pembayaran || [];
  const sisa = Math.max((Number(row.biaya_tertagih) || 0) - (Number(row.total_dibayar) || 0), 0);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Biaya Tertagih</p>
          <p className="text-sm font-semibold text-slate-800">{fmtRp(row.biaya_tertagih)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Dibayar</p>
          <p className="text-sm font-semibold text-emerald-600">{fmtRp(row.total_dibayar)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Sisa</p>
          <p className="text-sm font-semibold text-rose-600">{fmtRp(sisa)}</p>
        </div>
      </div>

      <Blok icon={Wallet} title={`Riwayat Pembayaran (${riwayat.length})`}>
        {riwayat.length === 0 ? (
          <p className="text-[13px] text-slate-400">Belum ada pembayaran tercatat.</p>
        ) : (
          <div className="space-y-1">
            {riwayat.map((p, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-[13px]">
                <span className="text-slate-600">
                  {p.tanggal} {p.jenis ? `— ${p.jenis}` : ''}{p.catatan ? ` · ${p.catatan}` : ''}
                </span>
                <span className="font-semibold text-slate-800">{fmtRp(p.nominal)}</span>
              </div>
            ))}
          </div>
        )}
        <p className="pt-1 text-[11px] text-slate-400">
          Riwayat pembayaran hanya dapat dilihat. Pencatatan pembayaran dilakukan melalui menu Pembayaran SPMB.
        </p>
      </Blok>

      <Blok icon={Wallet} title="Informasi Pendaftaran">
        <Baris label="Gelombang" value={row.wave} />
        <Baris label="Tahun Ajaran" value={row.tahun_ajaran} />
        <Baris label="Status Bayar" value={row.payment_status} />
      </Blok>
    </div>
  );
}