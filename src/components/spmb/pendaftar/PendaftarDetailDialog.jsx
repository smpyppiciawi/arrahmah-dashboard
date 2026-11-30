import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import StatusBadge from '@/components/spmb/StatusBadge';
import { DOC_FIELDS } from '@/lib/spmbDaftar';
import { fmtRp } from '@/lib/spmbUtils';
import { tanggalIndonesia } from '@/lib/spmbPrint';
import { Pencil, FileText, Receipt, User, Users, School, CheckSquare, Wallet, MessageSquare } from 'lucide-react';

function Blok({ icon: Icon, title, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200">
      <header className="flex items-center gap-2 bg-[#1e3a5f] px-3 py-2 text-white">
        <Icon className="h-3.5 w-3.5" />
        <h4 className="text-[11px] font-bold uppercase tracking-wider">{title}</h4>
      </header>
      <div className="space-y-1.5 bg-white p-3">{children}</div>
    </section>
  );
}

function Baris({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex gap-2 text-[13px]">
      <span className="w-36 shrink-0 text-slate-500">{label}</span>
      <span className="font-medium text-slate-800">{value}</span>
    </div>
  );
}

export default function PendaftarDetailDialog({ data, open, onOpenChange, canManage, onEdit, onCetak }) {
  if (!data) return null;

  const alamat = [data.address, data.rt && `RT ${data.rt}`, data.rw && `RW ${data.rw}`].filter(Boolean).join(' ');
  const wilayah = [data.village, data.district, data.city, data.province, data.postal_code].filter(Boolean).join(', ');
  const berkas = DOC_FIELDS.filter((b) => data[b.key]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-3">
            <span>{data.nama}</span>
            <StatusBadge status={data.status} />
            <span className="font-mono text-xs font-normal text-slate-500">{data.reg_number}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Gelombang</p>
              <p className="text-sm font-semibold text-slate-800">{data.wave || '-'}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Biaya Tertagih</p>
              <p className="text-sm font-semibold text-slate-800">{fmtRp(data.biaya_tertagih)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Dibayar</p>
              <p className="text-sm font-semibold text-emerald-600">{fmtRp(data.total_dibayar)}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Berkas</p>
              <p className="text-sm font-semibold text-slate-800">{berkas.length}/{DOC_FIELDS.length}</p>
            </div>
          </div>

          <Blok icon={User} title="Data Pribadi">
            <Baris label="Nama Panggilan" value={data.nickname} />
            <Baris label="Jenis Kelamin" value={data.gender} />
            <Baris label="NISN" value={data.nisn} />
            <Baris label="NIK" value={data.nik} />
            <Baris label="Tempat Lahir" value={data.birth_place} />
            <Baris label="Tanggal Lahir" value={data.birth_date ? tanggalIndonesia(data.birth_date) : ''} />
            <Baris label="Agama" value={data.religion} />
            <Baris label="Alamat" value={alamat} />
            <Baris label="Wilayah" value={wilayah} />
          </Blok>

          <Blok icon={Users} title="Orang Tua / Wali">
            <Baris label="Ayah" value={[data.father_name, data.father_job, data.father_phone].filter(Boolean).join(' · ')} />
            <Baris label="Ibu" value={[data.mother_name, data.mother_job, data.mother_phone].filter(Boolean).join(' · ')} />
            <Baris label="Wali" value={[data.guardian_name, data.guardian_job, data.guardian_phone].filter(Boolean).join(' · ')} />
          </Blok>

          <Blok icon={School} title="Riwayat Pendidikan">
            <Baris label="Sekolah Asal" value={[data.previous_school, data.previous_school_type].filter(Boolean).join(' · ')} />
            <Baris label="Alamat Sekolah" value={data.previous_school_address} />
            <Baris label="NPSN" value={data.previous_school_npsn} />
            <Baris label="Tahun Lulus" value={data.previous_school_year} />
          </Blok>

          <Blok icon={School} title="Pendaftaran">
            <Baris label="Petugas" value={data.registration_officer} />
            <Baris label="Tanggal Daftar" value={data.registration_date ? tanggalIndonesia(data.registration_date) : ''} />
            <Baris label="Tahun Ajaran" value={data.tahun_ajaran} />
            <Baris label="Finalisasi" value={data.finalized ? 'Sudah Finalisasi' : 'Belum'} />
          </Blok>

          <Blok icon={CheckSquare} title={`Kelengkapan Berkas (${berkas.length}/${DOC_FIELDS.length})`}>
            {berkas.length === 0 ? (
              <p className="text-[13px] text-slate-400">Belum ada berkas diceklis.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {berkas.map((b) => (
                  <span key={b.key} className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    {b.label}
                  </span>
                ))}
              </div>
            )}
          </Blok>

          <Blok icon={MessageSquare} title="Wawancara">
            <Baris label="Status" value={data.interview_status || 'belum'} />
            <Baris label="Tanggal" value={data.interview_date} />
            <Baris label="Penguji" value={data.interview_officer} />
            <Baris label="Catatan" value={data.interview_notes} />
          </Blok>

          <Blok icon={Wallet} title="Pembayaran SPMB">
            {(data.pembayaran || []).length === 0 ? (
              <p className="text-[13px] text-slate-400">Belum ada pembayaran.</p>
            ) : (
              <div className="space-y-1">
                {data.pembayaran.map((p, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-[13px]">
                    <span className="text-slate-600">
                      {p.tanggal} {p.jenis ? `— ${p.jenis}` : ''}{p.catatan ? ` · ${p.catatan}` : ''}
                    </span>
                    <span className="font-semibold text-slate-800">{fmtRp(p.nominal)}</span>
                  </div>
                ))}
              </div>
            )}
          </Blok>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onCetak(data, 'formulir')} className="gap-2">
            <FileText className="h-4 w-4" /> Cetak Formulir
          </Button>
          <Button variant="outline" onClick={() => onCetak(data, 'bukti')} className="gap-2">
            <Receipt className="h-4 w-4" /> Cetak Bukti &amp; Kwitansi
          </Button>
          {canManage && (
            <Button onClick={() => onEdit(data)} className="gap-2 bg-[#1e3a5f] hover:bg-[#2d5a8a]">
              <Pencil className="h-4 w-4" /> Ubah
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}