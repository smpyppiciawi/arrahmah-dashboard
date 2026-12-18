import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Save, Check, Sparkles, ShieldCheck } from 'lucide-react';
import { fmtRp } from '@/lib/spmbUtils';
import { KATEGORI_BIAYA, hitungBiaya, ringkasSaldo, susunBiaya, usulKategori } from '@/lib/biayaSpmb';

const WARNA_KATEGORI = {
  Reguler: 'bg-slate-100 text-slate-700 border-slate-200',
  Yatim: 'bg-blue-50 text-blue-700 border-blue-200',
  'Yatim Piatu': 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

// Penetapan biaya akhir pendaftar: kategori Yatim / Yatim Piatu yang
// terverifikasi dan keringanan beasiswa per item rincian.
export default function BiayaKeringananCard({ pendaftar, gelombangList, canEdit, onSaved }) {
  const { toast } = useToast();
  const [kategori, setKategori] = useState('Reguler');
  const [terverifikasi, setTerverifikasi] = useState(false);
  const [beasiswaAktif, setBeasiswaAktif] = useState(false);
  const [itemIds, setItemIds] = useState([]);
  const [keterangan, setKeterangan] = useState('');
  const [busy, setBusy] = useState(false);

  const kunci = `${pendaftar?.id}-${pendaftar?.biaya_ditetapkan_at || ''}-${pendaftar?.father_status || ''}-${pendaftar?.mother_status || ''}-${pendaftar?.kategori_biaya_terverifikasi ? 'v' : 'u'}`;

  useEffect(() => {
    if (!pendaftar) return;
    const terdeteksi = usulKategori(pendaftar);
    setKategori(pendaftar.kategori_biaya_terverifikasi ? (pendaftar.kategori_biaya || 'Reguler') : terdeteksi);
    setTerverifikasi(!!pendaftar.kategori_biaya_terverifikasi);
    setBeasiswaAktif(!!pendaftar.beasiswa_aktif);
    setItemIds(Array.isArray(pendaftar.beasiswa_item_ids) ? pendaftar.beasiswa_item_ids : []);
    setKeterangan(pendaftar.beasiswa_keterangan || '');
  }, [kunci]);

  if (!pendaftar) return null;

  const gelombang = (gelombangList || []).find((g) => g.id === pendaftar.gelombang_id) || null;
  // Tanpa gelombang, acuan memakai tarif yang sudah tercatat pada pendaftar.
  const acuanGelombang = gelombang || {
    biaya: Number(pendaftar.tarif_dasar) || Number(pendaftar.biaya_tertagih) || 0,
    rincian_biaya: Array.isArray(pendaftar.rincian_biaya) ? pendaftar.rincian_biaya : [],
    biaya_khusus_aktif: false,
  };
  const kategoriBerlaku = terverifikasi ? kategori : 'Reguler';
  const acuan = susunBiaya(acuanGelombang, kategoriBerlaku);
  const hitung = hitungBiaya({
    rincian: acuan.rincian,
    beasiswa_aktif: beasiswaAktif,
    beasiswa_item_ids: itemIds,
  });
  const saldo = ringkasSaldo(hitung.akhir, pendaftar.total_dibayar);
  const terdeteksi = usulKategori(pendaftar);

  const toggleItem = (id) => {
    setItemIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const simpan = async () => {
    setBusy(true);
    try {
      const res = await base44.functions.invoke('terapkanBiayaSpmb', {
        pendaftar_id: pendaftar.id,
        kategori_biaya: kategori,
        terverifikasi,
        beasiswa_aktif: beasiswaAktif,
        beasiswa_item_ids: itemIds,
        keterangan: keterangan.trim(),
      });
      if (res?.data?.error) throw new Error(res.data.error);
      toast({
        title: 'Biaya & keringanan disimpan',
        description: `Kewajiban akhir ${fmtRp(res?.data?.biaya_akhir ?? hitung.akhir)}`,
      });
      onSaved?.();
    } catch (e) {
      toast({ title: 'Gagal menyimpan', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-800">Biaya & Keringanan</h3>
          <p className="text-[11px] text-slate-500">Tarif dasar gelombang, biaya khusus, dan beasiswa pendaftar ini.</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${WARNA_KATEGORI[kategori] || WARNA_KATEGORI.Reguler}`}>
            {kategori}
          </span>
          {kategori !== 'Reguler' && (
            <span className={`text-[10px] font-medium ${terverifikasi ? 'text-emerald-600' : 'text-amber-600'}`}>
              {terverifikasi ? 'Terverifikasi' : 'Belum diverifikasi'}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1.5 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Tarif dasar gelombang</span>
          <span className="font-semibold text-slate-800">{fmtRp(acuan.tarif_dasar)}</span>
        </div>
        {acuan.khusus && (
          <p className="rounded-lg bg-purple-50 px-3 py-1.5 text-[11px] text-purple-700">
            Memakai biaya khusus {kategoriBerlaku} dari gelombang {gelombang?.nama || '-'}.
          </p>
        )}
        {!gelombang && (
          <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] text-amber-700">
            Pendaftar belum terhubung ke gelombang. Biaya mengikuti tarif yang tercatat pada pendaftar.
          </p>
        )}
      </div>

      {/* Kategori biaya */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {KATEGORI_BIAYA.map((k) => (
            <button
              key={k}
              type="button"
              disabled={!canEdit}
              onClick={() => { setKategori(k); if (k === 'Reguler') setTerverifikasi(false); }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
                kategori === k ? 'border-slate-800 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={!canEdit || kategori === 'Reguler'}
            onClick={() => setTerverifikasi((v) => !v)}
            className="flex items-center gap-2 text-left disabled:opacity-50"
          >
            <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${terverifikasi ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300'}`}>
              {terverifikasi && <Check className="w-3 h-3 text-white" />}
            </span>
            <span className="text-xs text-slate-600">Kategori sudah diverifikasi</span>
          </button>
          {terdeteksi !== 'Reguler' && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5" /> Terdeteksi dari status orang tua: {terdeteksi}
            </span>
          )}
        </div>
        {!terverifikasi && kategori !== 'Reguler' && (
          <p className="text-[11px] text-amber-600">Tanpa verifikasi, biaya memakai tarif dasar (Reguler).</p>
        )}
      </div>

      {/* Rincian + beasiswa */}
      <div className="space-y-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => setBeasiswaAktif((v) => !v)}
          className="flex items-center gap-2 text-left disabled:opacity-60"
        >
          <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border ${beasiswaAktif ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300'}`}>
            {beasiswaAktif && <Check className="w-3 h-3 text-white" />}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-800">
            <Sparkles className="w-4 h-4 text-amber-500" /> Beasiswa (bebaskan item)
          </span>
        </button>

        <div className="space-y-1">
          {acuan.rincian.map((it) => {
            const bebas = hitung.item_bebas.includes(it.id);
            return (
              <div key={it.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-1.5">
                <span className="min-w-0 flex-1 truncate text-xs text-slate-700">{it.nama}</span>
                <span className={`text-xs font-semibold ${bebas ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                  {fmtRp(it.nominal)}
                </span>
                {beasiswaAktif && (
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => toggleItem(it.id)}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      bebas ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    {bebas ? 'Dibebaskan' : 'Bebaskan'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {beasiswaAktif && (
          <Input
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            disabled={!canEdit}
            placeholder="Dasar / alasan keringanan"
            className="h-9 bg-white text-xs"
          />
        )}
      </div>

      {/* Ringkasan */}
      <div className="space-y-1.5 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
        {hitung.potongan > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Potongan beasiswa</span>
            <span className="font-semibold text-amber-600">- {fmtRp(hitung.potongan)}</span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="text-slate-600 font-medium">Kewajiban akhir</span>
          <span className="font-bold text-slate-900">{fmtRp(hitung.akhir)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Sudah dibayar</span>
          <span className="font-semibold text-emerald-600">{fmtRp(saldo.dibayar)}</span>
        </div>
        {saldo.kelebihan > 0 ? (
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Kelebihan bayar</span>
            <span className="font-semibold text-amber-600">{fmtRp(saldo.kelebihan)}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Sisa</span>
            <span className={`font-semibold ${saldo.sisa > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{fmtRp(saldo.sisa)}</span>
          </div>
        )}
      </div>

      {pendaftar.finalized && (
        <p className="text-[11px] text-slate-500">
          Pendaftar sudah finalisasi — kewajiban PPDB siswa aktif ikut diperbarui tanpa mengubah transaksi kas.
        </p>
      )}

      {canEdit && (
        <Button onClick={simpan} disabled={busy} className="w-full gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Simpan Biaya & Keringanan
        </Button>
      )}
    </div>
  );
}