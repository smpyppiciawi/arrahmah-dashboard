import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import SpmbGuard from '@/components/spmb/SpmbGuard';
import PendaftarForm from '@/components/spmb/pendaftar/PendaftarForm';
import PendaftarKartu from '@/components/spmb/pendaftar/PendaftarKartu';
import PendaftarDetailDialog from '@/components/spmb/pendaftar/PendaftarDetailDialog';
import PendaftarCetakDialog from '@/components/spmb/pendaftar/PendaftarCetakDialog';
import KuotaCard from '@/components/spmb/pendaftar/KuotaCard';
import KuotaDialog from '@/components/spmb/pendaftar/KuotaDialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ConfirmDialog } from '@/components/ui/alert-dialog-confirm';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/lib/AuthContext';
import { Search, Users, UserCheck, Clock, XCircle, BadgeCheck, Plus } from 'lucide-react';
import { bolehAksesSpmb, bolehKelolaPenuhSpmb } from '@/lib/spmbAkses';
import { daftarPendaftar, hapusPendaftar, KUNCI_SPMB } from '@/lib/spmbRepo';
import { usulKategori } from '@/lib/biayaSpmb';

const STATUS_OPTIONS = [
  { v: 'all', l: 'Semua Status' },
  { v: 'pending', l: 'Pending' },
  { v: 'verified', l: 'Terverifikasi' },
  { v: 'accepted', l: 'Diterima' },
  { v: 'tarik_berkas', l: 'Tarik Berkas' },
  { v: 'undur_diri', l: 'Undur Diri' },
];

const KATEGORI_OPTIONS = [
  { v: 'all', l: 'Semua Keterangan' },
  { v: 'Reguler', l: 'Reguler' },
  { v: 'Yatim', l: 'Yatim' },
  { v: 'Yatim Piatu', l: 'Yatim Piatu' },
];

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold leading-none text-slate-900">{value}</p>
        <p className="mt-1 text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function PendaftarPage() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();
  const canManage = bolehAksesSpmb(user?.role);
  const canHapus = bolehKelolaPenuhSpmb(user?.role);

  const { data, isLoading } = useQuery({
    queryKey: KUNCI_SPMB,
    queryFn: () => daftarPendaftar(200),
  });
  const gelombangQ = useQuery({ queryKey: ['GelombangSPMB'], queryFn: () => base44.entities.GelombangSPMB.list('nama') });
  const pengaturanQ = useQuery({ queryKey: ['PengaturanAplikasi'], queryFn: () => base44.entities.PengaturanAplikasi.list() });
  const spmbSetQ = useQuery({ queryKey: ['PengaturanSPMB'], queryFn: () => base44.entities.PengaturanSPMB.list() });

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [wave, setWave] = useState('all');
  const [kategori, setKategori] = useState('all');
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('list');
  const [editing, setEditing] = useState(null);
  const [hapus, setHapus] = useState(null);
  const [cetak, setCetak] = useState(null);
  const [kuotaOpen, setKuotaOpen] = useState(false);

  const list = data || [];
  const gelombangList = gelombangQ.data || [];
  const taAktif = (pengaturanQ.data || [])[0]?.tahun_ajaran_aktif || '';
  const pengaturanSpmb = (spmbSetQ.data || [])[0] || null;

  const stats = useMemo(() => ({
    total: list.length,
    diterima: list.filter((d) => d.status === 'accepted').length,
    menunggu: list.filter((d) => ['pending', 'verified'].includes(d.status)).length,
    tidakLanjut: list.filter((d) => ['tarik_berkas', 'undur_diri'].includes(d.status)).length,
    finalisasi: list.filter((d) => d.finalized).length,
  }), [list]);

  const terpakaiKuota = stats.total - stats.tidakLanjut;

  const filtered = list.filter((d) => {
    const q = search.toLowerCase();
    const matchQ = !q || (d.nama || '').toLowerCase().includes(q) || (d.reg_number || '').toLowerCase().includes(q);
    const matchS = status === 'all' || d.status === status;
    const matchW = wave === 'all' || d.wave === wave;
    const matchK = kategori === 'all' || usulKategori(d) === kategori;
    return matchQ && matchS && matchW && matchK;
  });

  const waves = [...new Set(list.map((d) => d.wave).filter(Boolean))];

  const bukaTambah = () => { setEditing(null); setView('form'); };
  const bukaEdit = (d) => { setSelected(null); setEditing(d); setView('form'); };
  const tutupForm = () => { setEditing(null); setView('list'); };

  // Tahun Pelajaran cetak mengikuti gelombang pendaftar, lalu tahun tersimpan, lalu tahun aktif
  const bukaCetak = (row, jenis) => {
    const g = gelombangList.find((x) => x.id === row?.gelombang_id);
    const tahun = g?.tahun_ajaran || row?.tahun_ajaran || taAktif || '';
    setCetak({ data: { ...row, tahun_ajaran: tahun }, jenis });
  };

  const hapusPendaftar = async () => {
    if (!hapus) return;
    try {
      await hapusPendaftar(hapus.id);
      await qc.invalidateQueries({ queryKey: KUNCI_SPMB });
      toast({ title: 'Pendaftar dihapus', description: hapus.nama });
      setHapus(null);
    } catch (e) {
      toast({ title: 'Gagal menghapus', description: String(e?.message || e), variant: 'destructive' });
    }
  };

  if (view === 'form') {
    return (
      <div className="p-4 lg:p-8">
        <PendaftarForm
          initial={editing}
          gelombangList={gelombangList}
          pendaftarList={list}
          tahunAjaran={taAktif}
          onSaved={() => qc.invalidateQueries({ queryKey: ['SiswaSPMB'] })}
          onClose={tutupForm}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 p-4 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Pendaftar SPMB</h1>
          <p className="text-sm text-slate-500">Data pendaftar baru — dikelola langsung di dalam aplikasi</p>
        </div>
        {canManage && (
          <Button onClick={bukaTambah} className="gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
            <Plus className="h-4 w-4" /> Pendaftar Baru
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard icon={Users} label="Total Pendaftar" value={stats.total} color="bg-[#1e3a5f]" />
        <StatCard icon={UserCheck} label="Diterima" value={stats.diterima} color="bg-emerald-500" />
        <StatCard icon={Clock} label="Dalam Proses" value={stats.menunggu} color="bg-[#c4a339]" />
        <StatCard icon={XCircle} label="Tidak Lanjut" value={stats.tidakLanjut} color="bg-rose-500" />
        <StatCard icon={BadgeCheck} label="Sudah Finalisasi" value={stats.finalisasi} color="bg-violet-500" />
      </div>

      {!spmbSetQ.isError && (
        <KuotaCard
          kuota={pengaturanSpmb?.kuota || 0}
          terpakai={terpakaiKuota}
          tahunAjaran={pengaturanSpmb?.tahun_ajaran || taAktif}
          canManage={canManage}
          onAtur={() => setKuotaOpen(true)}
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Cari nama / no. pendaftaran..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-white pl-9"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-44 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>{STATUS_OPTIONS.map((o) => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={wave} onValueChange={setWave}>
          <SelectTrigger className="w-40 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Gelombang</SelectItem>
            {waves.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={kategori} onValueChange={setKategori}>
          <SelectTrigger className="w-44 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>{KATEGORI_OPTIONS.map((o) => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}</SelectContent>
        </Select>
        <span className="ml-auto text-xs text-slate-500">{filtered.length} pendaftar</span>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Memuat data...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
          Belum ada pendaftar. {canManage && 'Tekan "Pendaftar Baru" untuk menambahkan.'}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((d) => (
            <PendaftarKartu
              key={d.id}
              d={d}
              canManage={canManage}
              canHapus={canHapus}
              onOpen={setSelected}
              onEdit={bukaEdit}
              onHapus={setHapus}
              onCetak={bukaCetak}
            />
          ))}
        </div>
      )}

      <PendaftarDetailDialog
        data={selected}
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
        canManage={canManage}
        onEdit={bukaEdit}
        onCetak={bukaCetak}
        onSaved={() => qc.invalidateQueries({ queryKey: ['SiswaSPMB'] })}
      />

      <KuotaDialog
        open={kuotaOpen}
        onOpenChange={setKuotaOpen}
        pengaturan={pengaturanSpmb}
        tahunAjaran={taAktif}
        onSaved={() => qc.invalidateQueries({ queryKey: ['PengaturanSPMB'] })}
      />

      <PendaftarCetakDialog
        open={!!cetak}
        onOpenChange={(o) => !o && setCetak(null)}
        data={cetak?.data}
        jenis={cetak?.jenis || 'formulir'}
      />

      <ConfirmDialog
        open={!!hapus}
        onOpenChange={(o) => !o && setHapus(null)}
        onConfirm={hapusPendaftar}
        title="Hapus Pendaftar"
        description={`Data pendaftar "${hapus?.nama}" akan dihapus permanen. Lanjutkan?`}
      />
    </div>
  );
}

export default function PendaftarSPMB() {
  return <SpmbGuard><PendaftarPage /></SpmbGuard>;
}