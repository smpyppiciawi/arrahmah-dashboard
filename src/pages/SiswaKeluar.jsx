import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LogOut, Search, LogIn } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import KembaliMasukDialog from "@/components/siswa/KembaliMasukDialog";
import SiswaKeluarEditDialog from "@/components/siswa/SiswaKeluarEditDialog";
import SiswaMasukTab from "@/components/siswa/SiswaMasukTab";
import SiswaKeluarCard from "@/components/siswa/SiswaKeluarCard";
import ArsipSiswaDetailDialog from "@/components/siswa/ArsipSiswaDetailDialog";
import DetailRiwayatSiswa from "@/components/lulusan/DetailRiwayatSiswa";
import PaginationBar from "@/components/appui/PaginationBar";

export default function SiswaKeluar() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKategori, setFilterKategori] = useState('all');
  const [kembaliMasukSiswa, setKembaliMasukSiswa] = useState(null);
  const [editSiswa, setEditSiswa] = useState(null);
  const [selectedSiswa, setSelectedSiswa] = useState(null);
  const [riwayatSiswa, setRiwayatSiswa] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  useEffect(() => {
    const fetchUser = async () => {
      try { const u = await base44.auth.me(); setCurrentUser(u); } catch {}
    };
    fetchUser();
  }, []);

  const userRole = currentUser?.role || 'guru';
  const canEdit = ['admin', 'tu'].includes(userRole);

  const { data: siswaKeluarList = [], isLoading } = useQuery({
    queryKey: ['siswaKeluar'],
    queryFn: () => base44.entities.SiswaKeluar.list('-tanggal_keluar'),
  });

  const { data: kelasList = [] } = useQuery({
    queryKey: ['kelas'],
    queryFn: () => base44.entities.Kelas.list('nama_kelas'),
  });

  // Data siswa asli untuk foto & biodata lengkap (relasi lewat siswa_id, fallback NIS)
  const { data: siswaAll = [] } = useQuery({
    queryKey: ['siswa-arsip-map'],
    queryFn: () => base44.entities.Siswa.list('nama', 2000),
  });

  const siswaById = useMemo(() => {
    const m = new Map();
    siswaAll.forEach((s) => m.set(s.id, s));
    return m;
  }, [siswaAll]);

  const siswaByNis = useMemo(() => {
    const m = new Map();
    siswaAll.forEach((s) => { if (s.nis) m.set(s.nis, s); });
    return m;
  }, [siswaAll]);

  const enrichedList = useMemo(() => siswaKeluarList.map((k) => {
    const s = (k.siswa_id && siswaById.get(k.siswa_id)) || siswaByNis.get(k.nis);
    return {
      ...(s || {}),
      ...k,
      id: s?.id || k.id,
      siswa_id: k.siswa_id || s?.id || '',
      _mutasi: k,
    };
  }), [siswaKeluarList, siswaById, siswaByNis]);

  const filteredList = enrichedList.filter(s => {
    const q = searchQuery.toLowerCase();
    const matchSearch = !searchQuery ||
      s.nama?.toLowerCase().includes(q) ||
      s.nis?.includes(searchQuery);
    const matchKategori = filterKategori === 'all' || s.kategori === filterKategori;
    return matchSearch && matchKategori;
  });

  const totalPages = Math.max(1, Math.ceil(filteredList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedList = filteredList.slice((safePage - 1) * pageSize, safePage * pageSize);

  const stats = {
    total: siswaKeluarList.length,
    pindah: siswaKeluarList.filter(s => s.kategori === 'Pindah').length,
    meninggal: siswaKeluarList.filter(s => s.kategori === 'Meninggal Dunia').length,
    undur: siswaKeluarList.filter(s => s.kategori === 'Mengundurkan Diri').length,
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2.5 bg-orange-100 rounded-xl">
            <LogOut className="w-7 h-7 text-orange-600" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-800">Siswa Mutasi</h1>
            <p className="text-slate-500 mt-0.5 text-sm">Kelola data siswa mutasi keluar dan mutasi masuk</p>
          </div>
        </div>

        <Tabs defaultValue="keluar">
          <TabsList className="mb-4">
            <TabsTrigger value="keluar" className="gap-1.5"><LogOut className="w-4 h-4" /> Siswa Keluar</TabsTrigger>
            <TabsTrigger value="masuk" className="gap-1.5"><LogIn className="w-4 h-4" /> Siswa Masuk</TabsTrigger>
          </TabsList>
          <TabsContent value="keluar" className="mt-0">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              <Card className="border-0 shadow-sm">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-slate-700">{stats.total}</p>
                  <p className="text-xs text-slate-500 mt-1">Total Keluar</p>
                </CardContent>
              </Card>
              <Card className="border-0 shadow-sm">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-blue-600">{stats.pindah}</p>
                  <p className="text-xs text-slate-500 mt-1">Pindah</p>
                </CardContent>
              </Card>
              <Card className="border-0 shadow-sm">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-slate-600">{stats.meninggal}</p>
                  <p className="text-xs text-slate-500 mt-1">Meninggal</p>
                </CardContent>
              </Card>
              <Card className="border-0 shadow-sm">
                <CardContent className="p-4 text-center">
                  <p className="text-2xl font-bold text-amber-600">{stats.undur}</p>
                  <p className="text-xs text-slate-500 mt-1">Undur Diri</p>
                </CardContent>
              </Card>
            </div>

            <Card className="border-0 shadow-sm mb-4">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      className="pl-9"
                      placeholder="Cari nama atau NIS siswa..."
                      value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                    />
                  </div>
                  <Select value={filterKategori} onValueChange={(v) => { setFilterKategori(v); setPage(1); }}>
                    <SelectTrigger className="w-full sm:w-48"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Kategori</SelectItem>
                      <SelectItem value="Pindah">Pindah</SelectItem>
                      <SelectItem value="Meninggal Dunia">Meninggal Dunia</SelectItem>
                      <SelectItem value="Mengundurkan Diri">Mengundurkan Diri</SelectItem>
                      <SelectItem value="Lainnya">Lainnya</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">Daftar Siswa Keluar ({filteredList.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="text-center py-10 text-slate-400">Memuat data...</div>
                ) : filteredList.length === 0 ? (
                  <div className="text-center py-10">
                    <LogOut className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-400">Belum ada data siswa keluar</p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                      {pagedList.map((s) => (
                        <SiswaKeluarCard key={s._mutasi?.id || s.id} siswa={s} onClick={setSelectedSiswa} kompak />
                      ))}
                    </div>
                    <div className="flex justify-end pt-3">
                      <PaginationBar
                        page={safePage}
                        setPage={setPage}
                        pageSize={pageSize}
                        setPageSize={setPageSize}
                        total={filteredList.length}
                        pageSizes={[6, 12, 24]}
                      />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="masuk" className="mt-0">
            <SiswaMasukTab />
          </TabsContent>
        </Tabs>
      </div>

      {selectedSiswa && (
        <ArsipSiswaDetailDialog
          siswa={selectedSiswa}
          siswaKeluar={selectedSiswa._mutasi}
          canEdit={canEdit}
          onClose={() => setSelectedSiswa(null)}
          onEdit={(s) => { setSelectedSiswa(null); setEditSiswa(s._mutasi); }}
          onKembali={(s) => { setSelectedSiswa(null); setKembaliMasukSiswa(s._mutasi); }}
          onDetailRiwayat={(s) => { setSelectedSiswa(null); setRiwayatSiswa(s); }}
        />
      )}

      {riwayatSiswa && (
        <DetailRiwayatSiswa
          siswa={riwayatSiswa}
          open={!!riwayatSiswa}
          onOpenChange={(open) => !open && setRiwayatSiswa(null)}
        />
      )}

      {kembaliMasukSiswa && (
        <KembaliMasukDialog
          siswaKeluar={kembaliMasukSiswa}
          kelasList={kelasList}
          onClose={() => setKembaliMasukSiswa(null)}
        />
      )}
      {editSiswa && (
        <SiswaKeluarEditDialog siswaKeluar={editSiswa} onClose={() => setEditSiswa(null)} />
      )}
    </div>
  );
}