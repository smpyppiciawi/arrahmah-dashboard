import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { createPageUrl } from '@/utils';
import SpmbGuard from '@/components/spmb/SpmbGuard';
import WawancaraKartu from '@/components/spmb/wawancara/WawancaraKartu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { buatDrafHomeVisit } from '@/lib/spmbUtils';
import { bolehAksesSpmb } from '@/lib/spmbAkses';
import { sesiAktif, wawancaraSelesai } from '@/hooks/useWawancaraSession';

function WawancaraPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const canManage = bolehAksesSpmb(user?.role);

  const { data, isLoading } = useQuery({
    queryKey: ['SiswaSPMB'],
    queryFn: () => base44.entities.SiswaSPMB.list('-created_date', 200),
  });
  const pengaturanQ = useQuery({ queryKey: ['PengaturanAplikasi'], queryFn: () => base44.entities.PengaturanAplikasi.list() });

  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const list = data || [];
  const taAktif = (pengaturanQ.data || [])[0]?.tahun_ajaran_aktif || '';

  // Indikator proses/selesai harus ikut berubah tanpa memuat ulang halaman
  useEffect(() => {
    const unsub = base44.entities.SiswaSPMB.subscribe(() => {
      qc.invalidateQueries({ queryKey: ['SiswaSPMB'] });
    });
    return () => { if (typeof unsub === 'function') unsub(); };
  }, [qc]);

  const filtered = list.filter((d) => {
    if (filter === 'selesai') return wawancaraSelesai(d);
    if (filter === 'proses') return sesiAktif(d);
    if (filter === 'belum') return !wawancaraSelesai(d) && !sesiAktif(d);
    return true;
  });

  const stats = useMemo(() => ({
    total: list.length,
    selesai: list.filter((d) => wawancaraSelesai(d)).length,
    proses: list.filter((d) => sesiAktif(d)).length,
    draf: list.filter((d) => d.homevisit_id).length,
  }), [list]);

  const buka = (d) => {
    navigate(`${createPageUrl('WawancaraSPMBDetail')}?id=${d.id}`);
  };

  const handleDraft = async (d) => {
    setBusyId(d.id);
    try {
      await buatDrafHomeVisit(d, null, taAktif);
      await qc.invalidateQueries({ queryKey: ['SiswaSPMB'] });
      toast({ title: 'Draf Home Visit dibuat', description: `${d.nama} — terisi dari hasil wawancara SPMB.` });
    } catch (e) {
      toast({ title: 'Gagal membuat draf', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-4 lg:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Wawancara SPMB</h1>
          <p className="text-sm text-slate-500">Isi hasil wawancara orang tua/wali untuk setiap pendaftar</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <span className="bg-white border border-slate-200 rounded-full px-3 py-1">Total: <b>{stats.total}</b></span>
        <span className="bg-white border border-slate-200 rounded-full px-3 py-1">Selesai: <b className="text-emerald-600">{stats.selesai}</b></span>
        <span className="bg-white border border-slate-200 rounded-full px-3 py-1">Sedang proses: <b className="text-amber-600">{stats.proses}</b></span>
        <span className="bg-white border border-slate-200 rounded-full px-3 py-1">Draf Home Visit: <b className="text-violet-600">{stats.draf}</b></span>
      </div>

      <Select value={filter} onValueChange={setFilter}>
        <SelectTrigger className="w-52 bg-white"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua Pendaftar</SelectItem>
          <SelectItem value="belum">Belum Wawancara</SelectItem>
          <SelectItem value="proses">Sedang Diproses</SelectItem>
          <SelectItem value="selesai">Selesai Wawancara</SelectItem>
        </SelectContent>
      </Select>

      {isLoading ? (
        <div className="p-10 text-center text-slate-400 text-sm">Memuat data...</div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center text-slate-400 text-sm bg-white rounded-2xl border border-slate-200">Belum ada data wawancara.</div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((d) => (
            <WawancaraKartu
              key={d.id}
              d={d}
              userId={user?.id}
              onBuka={buka}
              onMakeDraft={handleDraft}
              busyId={busyId}
              canManage={canManage}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function WawancaraSPMB() {
  return <SpmbGuard><WawancaraPage /></SpmbGuard>;
}