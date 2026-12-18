import React, { useState } from 'react';
import { User, Users, School, CheckSquare, MessageSquare, ClipboardList, Check, Loader2 } from 'lucide-react';
import { Blok, Baris, gabung } from './detailBits';
import { DOC_FIELDS } from '@/lib/spmbDaftar';
import { tanggalIndonesia } from '@/lib/spmbPrint';

function OrtuBlok({ judul, p, row }) {
  const ttl = gabung(row[`${p}_birth_place`], row[`${p}_birth_date`] ? tanggalIndonesia(row[`${p}_birth_date`]) : '');
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
      <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#1e3a5f]">{judul}</p>
      <Baris label="Nama" value={row[`${p}_name`]} />
      <Baris label="Status" value={row[`${p}_status`] || 'Hidup'} />
      <Baris label="NIK" value={row[`${p}_nik`]} />
      <Baris label="Tempat / Tgl Lahir" value={ttl} />
      <Baris label="Pendidikan" value={row[`${p}_education`]} />
      <Baris label="Pekerjaan" value={row[`${p}_job`]} />
      <Baris label="Penghasilan" value={row[`${p}_income`]} />
      <Baris label="No. HP" value={row[`${p}_phone`]} />
    </div>
  );
}

export default function DetailTabData({ row, canManage, onSave }) {
  const [busy, setBusy] = useState('');

  const alamat = gabung(row.address, row.rt && `RT ${row.rt}`, row.rw && `RW ${row.rw}`);
  const wilayah = gabung(row.village, row.district, row.city, row.province, row.postal_code);
  const berkas = DOC_FIELDS.filter((b) => row[b.key]);

  const toggleBerkas = async (key) => {
    setBusy(key);
    try {
      await onSave({ [key]: !row[key] });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-3">
      <Blok icon={User} title="Data Pribadi">
        <Baris label="Nama Lengkap" value={row.nama} />
        <Baris label="Nama Panggilan" value={row.nickname} />
        <Baris label="Jenis Kelamin" value={row.gender} />
        <Baris label="NISN" value={row.nisn} />
        <Baris label="NIK" value={row.nik} />
        <Baris label="Tempat Lahir" value={row.birth_place} />
        <Baris label="Tanggal Lahir" value={row.birth_date ? tanggalIndonesia(row.birth_date) : ''} />
        <Baris label="Agama" value={row.religion} />
        <Baris label="Kewarganegaraan" value={row.kewarganegaraan} />
        <Baris label="Anak Ke-" value={row.anak_ke} />
        <Baris label="Jumlah Saudara" value={row.jumlah_saudara} />
        <Baris label="KIP / KPS / PKH" value={row.memiliki_kip_kps_pkh} />
        <Baris label="Alamat" value={alamat} />
        <Baris label="Wilayah" value={wilayah} />
      </Blok>

      <Blok icon={Users} title="Data Orang Tua / Wali">
        <div className="grid gap-2 sm:grid-cols-2">
          <OrtuBlok judul="Ayah" p="father" row={row} />
          <OrtuBlok judul="Ibu" p="mother" row={row} />
        </div>
        {(row.guardian_name || row.guardian_phone) && (
          <div className="grid gap-2 sm:grid-cols-2">
            <OrtuBlok judul="Wali" p="guardian" row={row} />
          </div>
        )}
      </Blok>

      <Blok icon={School} title="Riwayat Pendidikan">
        <Baris label="Sekolah Asal" value={row.previous_school} />
        <Baris label="Jenis Sekolah" value={row.previous_school_type} />
        <Baris label="Alamat Sekolah" value={row.previous_school_address} />
        <Baris label="NPSN" value={row.previous_school_npsn} />
        <Baris label="Tahun Lulus" value={row.previous_school_year} />
      </Blok>

      <Blok icon={ClipboardList} title="Pendaftaran">
        <Baris label="No. Pendaftaran" value={row.reg_number} />
        <Baris label="Gelombang" value={row.wave} />
        <Baris label="Petugas" value={row.registration_officer} />
        <Baris label="Tanggal Daftar" value={row.registration_date ? tanggalIndonesia(row.registration_date) : ''} />
        <Baris label="Tahun Ajaran" value={row.tahun_ajaran} />
        <Baris label="Finalisasi" value={row.finalized ? 'Sudah Finalisasi' : 'Belum'} />
      </Blok>

      <Blok icon={MessageSquare} title="Wawancara">
        <Baris label="Status" value={row.interview_status || 'belum'} />
        <Baris label="Tanggal" value={row.interview_date} />
        <Baris label="Penguji" value={row.interview_officer} />
        <Baris label="Catatan" value={row.interview_notes} />
      </Blok>

      <Blok icon={CheckSquare} title={`Kelengkapan Berkas (${berkas.length}/${DOC_FIELDS.length})`}>
        <p className="text-[11px] text-slate-500">
          {canManage ? 'Klik berkas untuk menandai sudah diterima.' : 'Hanya pengelola SPMB yang dapat mengubah ceklis berkas.'}
        </p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {DOC_FIELDS.map((b) => {
            const on = !!row[b.key];
            return (
              <button
                key={b.key}
                type="button"
                disabled={!canManage || !!busy}
                onClick={() => toggleBerkas(b.key)}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[12px] transition-colors disabled:opacity-60 ${
                  on ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${on ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300'}`}>
                  {busy === b.key ? (
                    <Loader2 className="h-2.5 w-2.5 animate-spin text-white" />
                  ) : on ? (
                    <Check className="h-2.5 w-2.5 text-white" />
                  ) : null}
                </span>
                <span className="flex-1">{b.label}</span>
              </button>
            );
          })}
        </div>
      </Blok>
    </div>
  );
}