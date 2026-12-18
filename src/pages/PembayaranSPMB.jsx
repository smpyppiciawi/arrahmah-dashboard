import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import SpmbGuard from '@/components/spmb/SpmbGuard';
import StatusBadge from '@/components/spmb/StatusBadge';
import PembayaranSpmbDialog from '@/components/spmb/PembayaranSpmbDialog';
import GelombangManager from '@/components/spmb/GelombangManager';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import { Search, Wallet, CheckCircle2, Circle, Plus, Receipt, Trash2, Loader2 } from 'lucide-react';
import { fmtRp } from '@/lib/spmbUtils';
import { bolehAksesSpmb, bolehKelolaPenuhSpmb } from '@/lib/spmbAkses';
import { daftarPendaftar, KUNCI_SPMB } from '@/lib/spmbRepo';
import { useToast } from '@/components/ui/use-toast';

const TABS = [
  { id: 'pendaftar', label: 'Pendaftar' },
  { id: 'riwayat', label: 'Riwayat Transaksi' },
  { id: 'gelombang', label: 'Gelombang' },
];

function PembayaranPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const bolehGelombang = bolehKelolaPenuhSpmb(user?.role);
  const canInput = bolehAksesSpmb(user?.role);
  const canHapus = bolehKelolaPenuhSpmb(user?.role);

  const { data, isLoading } = useQuery({
    queryKey: KUNCI_SPMB,
    queryFn: () => daftarPendaftar(200),
  });
  const gelombangQ = useQuery({ queryKey: ['GelombangSPMB'], queryFn: () => base44.entities.GelombangSPMB.list('nama') });
  const pengaturanQ = useQuery({ queryKey: ['PengaturanAplikasi'], queryFn: () => base44.entities.PengaturanAplikasi.list() });

  const [tab, setTab] = useState('pendaftar');
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [targetId, setTargetId] = useState(null);

  const list = data || [];
  const gelombangList = gelombangQ.data || [];
  const taAktif = (pengaturanQ.data || [])[0]?.tahun_ajaran_aktif || '';

  const q = search.toLowerCase();
  const filteredPendaftar = list.filter((d) => !q || (d.nama || '').toLowerCase().includes(q) || (d.reg_number || '').toLowerCase().includes(q));

  const rows = useMemo(() => {
    const out = [];
    for (const d of list) {
      for (const p of d.pembayaran || []) {
        out.push({ ...p, reg_number: d.reg_number, nama: d.nama, tahun_ajaran_tujuan: p.tahun_ajaran_tujuan || d.tahun_ajaran || '' });
      }
    }
    return out.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  }, [list]);

  const filteredRows = rows.filter((r) => !q || (r.nama || '').toLowerCase().includes(q) || (r.reg_number || '').toLowerCase().includes(q));

  const total = rows.reduce((a, r) => a + (Number(r.nominal) || 0), 0);
  const tercatat = rows.filter((r) => r.keuangan_id).length;

  const jumlahYatim = list.filter((d) => d.kategori_biaya_terverifikasi && d.kategori_biaya === 'Yatim').length;
  const jumlahYatimPiatu = list.filter((d) => d.kategori_biaya_terverifikasi && d.kategori_biaya === 'Yatim Piatu').length;
  const jumlahBeasiswa = list.filter((d) => d.beasiswa_aktif).length;

  const bukaInput = (d) => { setTargetId(d?.id || null); setFormOpen(true); };
  // Pendaftar diambil dari data terbaru agar ringkasan & riwayat selalu ikut tersegarkan
  const target = targetId ? list.find((p) => p.id === targetId) || null : null;

  const [busyHapus, setBusyHapus] = useState('');
  const hapusPembayaran = async (r) => {
    const yakin = window.confirm(
      `Hapus pembayaran ${fmtRp(r.nominal)} tanggal ${r.tanggal} milik ${r.nama}?\n\n` +
      'Transaksi buku kas yang tertaut ikut dihapus, lalu total & status pembayaran dihitung ulang.'
    );
    if (!yakin) return;
    setBusyHapus(r.payment_id);
    try {
      const res = await base44.functions.invoke('hapusPembayaranSpmb', {
        pendaftar_id: r.pendaftar_id,
        payment_id: r.payment_id,
      });
      if (res?.data?.error) throw new Error(res.data.error);
      qc.invalidateQueries({ queryKey: KUNCI_SPMB });
      qc.invalidateQueries({ queryKey: ['Keuangan'] });
      qc.invalidateQueries({ queryKey: ['keuangan'] });
      toast({ title: 'Pembayaran dihapus', description: `${r.nama} — ${fmtRp(r.nominal)}` });
    } catch (e) {
      toast({ title: 'Gagal menghapus', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusyHapus('');
    }
  };

  const tabs = bolehGelombang ? TABS : TABS.filter((t) => t.id !== 'gelombang');

  return (
    <div className="p-4 lg:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pembayaran SPMB</h1>
          <p className="text-sm text-slate-500">Pembayaran pendaftar — otomatis tercatat di buku kas Bendahara</p>
        </div>
        {canInput && (
          <Button onClick={() => bukaInput(null)} className="gap-2"><Plus className="w-4 h-4" /> Input Pembayaran</Button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-900 leading-none">{fmtRp(total)}</p>
            <p className="text-xs text-slate-500 mt-1">Total Pembayaran</p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xl font-bold text-slate-900 leading-none">{rows.length}</p>
          <p className="text-xs text-slate-500 mt-1">Transaksi</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xl font-bold text-emerald-600 leading-none">{tercatat}</p>
          <p className="text-xs text-slate-500 mt-1">Masuk Buku Kas</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xl font-bold text-blue-600 leading-none">{jumlahYatim}</p>
          <p className="text-xs text-slate-500 mt-1">Pendaftar Biaya Yatim</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xl font-bold text-emerald-600 leading-none">{jumlahYatimPiatu}</p>
          <p className="text-xs text-slate-500 mt-1">Pendaftar Biaya Yatim Piatu</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xl font-bold text-amber-600 leading-none">{jumlahBeasiswa}</p>
          <p className="text-xs text-slate-500 mt-1">Pendaftar Beasiswa</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 bg-slate-100 rounded-full p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab !== 'gelombang' && (
          <div className="relative max-w-xs flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input placeholder="Cari nama / no. pendaftaran..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-white" />
          </div>
        )}
      </div>

      {tab === 'gelombang' ? (
        <GelombangManager
          gelombangList={gelombangList}
          tahunAjaran={taAktif}
          onChanged={() => {
            qc.invalidateQueries({ queryKey: ['GelombangSPMB'] });
            // biaya pendaftar ikut berubah saat tarif gelombang disimpan/disinkronkan
            qc.invalidateQueries({ queryKey: KUNCI_SPMB });
          }}
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {isLoading ? (
            <div className="p-10 text-center text-slate-400 text-sm">Memuat data...</div>
          ) : tab === 'pendaftar' ? (
            filteredPendaftar.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-sm">Belum ada pendaftar.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 uppercase tracking-wider border-b border-slate-200 bg-slate-50">
                      <th className="px-4 py-3 font-semibold">No. Pendaftaran</th>
                      <th className="px-4 py-3 font-semibold">Nama</th>
                      <th className="px-4 py-3 font-semibold">Gelombang</th>
                      <th className="px-4 py-3 font-semibold">TA Tujuan</th>
                      <th className="px-4 py-3 font-semibold text-right">Biaya</th>
                      <th className="px-4 py-3 font-semibold text-right">Dibayar</th>
                      <th className="px-4 py-3 font-semibold text-right">Sisa</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      {canInput && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPendaftar.map((d) => {
                      const biaya = Number(d.biaya_tertagih) || 0;
                      const sisa = biaya - (Number(d.total_dibayar) || 0);
                      return (
                        <tr key={d.id} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{d.reg_number}</td>
                          <td className="px-4 py-2.5 font-medium text-slate-800">{d.nama}</td>
                          <td className="px-4 py-2.5 text-slate-600">{d.wave || '-'}</td>
                          <td className="px-4 py-2.5 text-slate-600">{d.tahun_ajaran || '-'}</td>
                          <td className="px-4 py-2.5 text-right text-slate-600">
                            {biaya ? fmtRp(biaya) : '-'}
                            {Number(d.tarif_dasar) > 0 && Number(d.tarif_dasar) !== biaya && (
                              <span className="block text-[10px] font-normal text-slate-400">dasar {fmtRp(d.tarif_dasar)}</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-slate-800">{fmtRp(d.total_dibayar)}</td>
                          <td className={`px-4 py-2.5 text-right font-semibold ${sisa > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{biaya ? fmtRp(sisa) : '-'}</td>
                          <td className="px-4 py-2.5"><StatusBadge status={d.status} /></td>
                          {canInput && (
                            <td className="px-4 py-2.5 text-right">
                              <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => bukaInput(d)}>
                                <Receipt className="w-3.5 h-3.5" /> Bayar
                              </Button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredRows.length === 0 ? (
            <div className="p-10 text-center text-slate-400 text-sm">Belum ada pembayaran SPMB.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 uppercase tracking-wider border-b border-slate-200 bg-slate-50">
                    <th className="px-4 py-3 font-semibold">Tanggal</th>
                    <th className="px-4 py-3 font-semibold">No. Pendaftaran</th>
                    <th className="px-4 py-3 font-semibold">Nama</th>
                    <th className="px-4 py-3 font-semibold">Catatan</th>
                    <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                    <th className="px-4 py-3 font-semibold">Tahun Kas</th>
                    <th className="px-4 py-3 font-semibold">TA Tujuan</th>
                    <th className="px-4 py-3 font-semibold">Buku Kas</th>
                    {canHapus && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((r, i) => (
                    <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-600">{r.tanggal}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-600">{r.reg_number}</td>
                      <td className="px-4 py-2.5 font-medium text-slate-800">{r.nama}</td>
                      <td className="px-4 py-2.5 text-slate-600">{r.catatan || '-'}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-800">{fmtRp(r.nominal)}</td>
                      <td className="px-4 py-2.5 text-slate-600">{r.tahun_ajaran_kas || '-'}</td>
                      <td className="px-4 py-2.5 text-slate-600">{r.tahun_ajaran_tujuan || '-'}</td>
                      <td className="px-4 py-2.5">
                        {r.keuangan_id ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Tercatat
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-600">
                            <Circle className="w-3.5 h-3.5" /> Belum tertaut
                          </span>
                        )}
                      </td>
                      {canHapus && (
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                            disabled={busyHapus === r.payment_id}
                            onClick={() => hapusPembayaran(r)}
                            title="Hapus pembayaran"
                          >
                            {busyHapus === r.payment_id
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
          )}
        </div>
      )}

      <p className="text-xs text-slate-400">
        Setiap pembayaran dibuatkan satu transaksi Pemasukan (berlabel "SPMB" + nomor pendaftaran). Tahun kas mengikuti tahun ajaran aktif saat uang diterima, TA tujuan mengikuti tahun ajaran pendaftar — keduanya dipisah pada laporan Bendahara.
      </p>

      <PembayaranSpmbDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        pendaftar={target}
        pendaftarList={list}
        gelombangList={gelombangList}
        canInput={canInput}
        canHapus={canHapus}
        canBiaya={bolehGelombang}
        onChanged={() => {
          qc.invalidateQueries({ queryKey: KUNCI_SPMB });
          qc.invalidateQueries({ queryKey: ['Keuangan'] });
          qc.invalidateQueries({ queryKey: ['keuangan'] });
        }}
      />
    </div>
  );
}

export default function PembayaranSPMB() {
  return <SpmbGuard><PembayaranPage /></SpmbGuard>;
}