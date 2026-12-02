import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Field } from './formBits';
import { Loader2, Plus } from 'lucide-react';
import { ambilWilayah, endpointWilayah, LEVEL } from '@/lib/wilayah';

const ROOT = 'ROOT';

// Gabungan data resmi (API) + wilayah tambahan yang disimpan pengguna
function useDaftarWilayah(parentKode, path, aktif) {
  const api = useQuery({
    queryKey: ['wilayah-api', path],
    queryFn: () => ambilWilayah(path),
    enabled: aktif && !!path,
    staleTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });
  const manual = useQuery({
    queryKey: ['wilayah-manual', parentKode],
    queryFn: () => base44.entities.Wilayah.filter({ parent_kode: parentKode }),
    enabled: aktif,
    staleTime: 5 * 60 * 1000,
  });
  const list = useMemo(() => {
    const tambahan = (manual.data || []).map((r) => ({ id: r.kode, name: r.nama, postal_code: r.kodepos || '' }));
    const ids = new Set(tambahan.map((x) => x.id));
    const resmi = (api.data || []).filter((x) => !ids.has(x.id));
    return [...tambahan, ...resmi].sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [api.data, manual.data]);
  return { list, loading: api.isLoading || manual.isLoading };
}

function BarisWilayah({ label, value, onPick, onTambah, list, loading, disabled, placeholder }) {
  return (
    <Field label={label} required>
      <div className="flex items-center gap-1.5">
        <Select value={value || ''} onValueChange={onPick} disabled={disabled}>
          <SelectTrigger className="flex-1 bg-white">
            <SelectValue placeholder={loading ? 'Memuat...' : placeholder} />
          </SelectTrigger>
          <SelectContent>
            {list.map((w) => (
              <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-9 w-9 shrink-0 bg-white"
          title={`Tambah ${label} baru`}
          onClick={onTambah}
          disabled={disabled}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </Field>
  );
}

export default function WilayahFields({ value, onChange }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const prov = useDaftarWilayah(ROOT, endpointWilayah.provinsi, true);
  // Wilayah tambahan manual tidak punya data anak di API — cukup pakai data tersimpan
  const pathUntuk = (kode, fn) => (kode && !kode.startsWith('M-') ? fn(kode) : '');
  const kab = useDaftarWilayah(value.province_code || '-', pathUntuk(value.province_code, endpointWilayah.kabupaten), !!value.province_code);
  const kec = useDaftarWilayah(value.city_code || '-', pathUntuk(value.city_code, endpointWilayah.kecamatan), !!value.city_code);
  const kel = useDaftarWilayah(value.district_code || '-', pathUntuk(value.district_code, endpointWilayah.kelurahan), !!value.district_code);

  const [tambah, setTambah] = useState(null);
  const [nama, setNama] = useState('');
  const [kodepos, setKodepos] = useState('');
  const [busy, setBusy] = useState(false);

  const bukaTambah = (level, parentKode, onDone) => {
    setTambah({ level, parentKode, onDone });
    setNama('');
    setKodepos('');
  };

  const pilihProvinsi = (id) => {
    const w = prov.list.find((x) => x.id === id);
    onChange({
      province_code: id, province: w?.name || '',
      city_code: '', city: '', district_code: '', district: '',
      village_code: '', village: '', postal_code: '',
    });
  };
  const pilihKabupaten = (id) => {
    const w = kab.list.find((x) => x.id === id);
    onChange({ city_code: id, city: w?.name || '', district_code: '', district: '', village_code: '', village: '', postal_code: '' });
  };
  const pilihKecamatan = (id) => {
    const w = kec.list.find((x) => x.id === id);
    onChange({ district_code: id, district: w?.name || '', village_code: '', village: '', postal_code: '' });
  };
  const pilihKelurahan = (id) => {
    const w = kel.list.find((x) => x.id === id);
    onChange({ village_code: id, village: w?.name || '', postal_code: w?.postal_code || '' });
  };

  const simpanWilayah = async () => {
    if (!nama.trim()) {
      toast({ title: 'Nama wilayah wajib diisi', variant: 'destructive' });
      return;
    }
    setBusy(true);
    try {
      const kode = `M-${Date.now()}`;
      const item = { id: kode, name: nama.trim(), postal_code: kodepos.trim() };
      await base44.entities.Wilayah.create({
        level: tambah.level,
        kode,
        nama: item.name,
        parent_kode: tambah.parentKode,
        kodepos: item.postal_code,
        sumber: 'Manual',
      });
      await qc.invalidateQueries({ queryKey: ['wilayah-manual', tambah.parentKode] });
      tambah.onDone?.(item);
      toast({ title: 'Wilayah ditambahkan', description: item.name });
      setTambah(null);
    } catch (e) {
      toast({ title: 'Gagal menambah wilayah', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <BarisWilayah
          label="Provinsi" value={value.province_code} list={prov.list} loading={prov.loading}
          onPick={pilihProvinsi} placeholder="Pilih provinsi"
          onTambah={() => bukaTambah(LEVEL.provinsi, ROOT, (item) => onChange({
            province_code: item.id, province: item.name,
            city_code: '', city: '', district_code: '', district: '',
            village_code: '', village: '', postal_code: '',
          }))}
        />
        <BarisWilayah
          label="Kota/Kabupaten" value={value.city_code} list={kab.list} loading={kab.loading}
          disabled={!value.province_code} placeholder="Pilih kota/kabupaten"
          onPick={pilihKabupaten}
          onTambah={() => bukaTambah(LEVEL.kabupaten, value.province_code, (item) => onChange({
            city_code: item.id, city: item.name, district_code: '', district: '', village_code: '', village: '', postal_code: '',
          }))}
        />
        <BarisWilayah
          label="Kecamatan" value={value.district_code} list={kec.list} loading={kec.loading}
          disabled={!value.city_code} placeholder="Pilih kecamatan"
          onPick={pilihKecamatan}
          onTambah={() => bukaTambah(LEVEL.kecamatan, value.city_code, (item) => onChange({
            district_code: item.id, district: item.name, village_code: '', village: '', postal_code: '',
          }))}
        />
        <BarisWilayah
          label="Kelurahan/Desa" value={value.village_code} list={kel.list} loading={kel.loading}
          disabled={!value.district_code} placeholder="Pilih kelurahan/desa"
          onPick={pilihKelurahan}
          onTambah={() => bukaTambah(LEVEL.kelurahan, value.district_code, (item) => onChange({
            village_code: item.id, village: item.name, postal_code: item.postal_code || '',
          }))}
        />
        <Field label="Kode Pos" hint="Terisi otomatis mengikuti kelurahan/desa">
          <Input
            inputMode="numeric"
            maxLength={5}
            value={value.postal_code || ''}
            onChange={(e) => onChange({ postal_code: e.target.value.replace(/\D/g, '') })}
            placeholder="5 digit kode pos"
            className="bg-white"
          />
        </Field>
      </div>

      <Dialog open={!!tambah} onOpenChange={(o) => !o && setTambah(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Tambah {tambah?.level || 'Wilayah'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Field label={`Nama ${tambah?.level || 'wilayah'}`} required>
              <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama wilayah" className="bg-white" autoFocus />
            </Field>
            {tambah?.level === LEVEL.kelurahan && (
              <Field label="Kode Pos">
                <Input
                  inputMode="numeric"
                  maxLength={5}
                  value={kodepos}
                  onChange={(e) => setKodepos(e.target.value.replace(/\D/g, ''))}
                  placeholder="5 digit kode pos"
                  className="bg-white"
                />
              </Field>
            )}
            <p className="text-[11px] text-slate-400">Wilayah baru tersimpan dan langsung muncul pada isian berikutnya.</p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setTambah(null)}>Batal</Button>
            <Button onClick={simpanWilayah} disabled={busy} className="gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}