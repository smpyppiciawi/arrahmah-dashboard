import React from 'react';
import { DOC_FIELDS } from '@/lib/spmbDaftar';
import { tanggalIndonesia } from '@/lib/spmbPrint';

const rowStyle = { display: 'flex', gap: '4px', fontSize: '11px', lineHeight: '1.7' };
const labelStyle = { width: '42%', color: '#374151' };
const valueStyle = { flex: 1, fontWeight: 600 };

function Row({ label, value }) {
  return (
    <div style={rowStyle}>
      <span style={labelStyle}>{label}</span>
      <span style={{ width: '8px' }}>:</span>
      <span style={valueStyle}>{value || '-'}</span>
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <div
      style={{
        background: '#eceff3',
        borderLeft: '3px solid #1e3a5f',
        padding: '4px 8px',
        fontSize: '11px',
        fontWeight: 700,
        letterSpacing: '0.4px',
        margin: '14px 0 8px',
      }}
    >
      {children}
    </div>
  );
}

export default function FormulirPendaftaranPrint({ d }) {
  if (!d) return null;
  const alamat = [d.address, d.rt && `RT ${d.rt}`, d.rw && `RW ${d.rw}`].filter(Boolean).join(' ');
  const wilayah = [d.village, d.district, d.city, d.province, d.postal_code].filter(Boolean).join(', ');
  const berkas = DOC_FIELDS.filter((b) => d[b.key]).length;

  return (
    <div className="spmb-print-page" style={{ fontFamily: "'Segoe UI', Arial, sans-serif" }}>
      <div style={{ textAlign: 'center', borderBottom: '2px solid #1e3a5f', paddingBottom: '10px' }}>
        <p style={{ margin: 0, fontSize: '10px', letterSpacing: '2px', color: '#6b7280' }}>SMP YPPI ARRAHMAH</p>
        <h1 style={{ margin: '2px 0', fontSize: '16px', letterSpacing: '0.6px' }}>FORMULIR PENDAFTARAN SISWA BARU</h1>
        <p style={{ margin: 0, fontSize: '10px' }}>Tahun Pelajaran {d.tahun_ajaran || '-'}</p>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '10px',
          fontFamily: 'monospace',
          background: '#f6f7f9',
          padding: '6px 8px',
          marginTop: '10px',
        }}
      >
        <span><b>No. Pendaftaran:</b> {d.reg_number || '-'}</span>
        <span><b>Gelombang:</b> {d.wave || '-'}</span>
        <span><b>Tanggal Daftar:</b> {tanggalIndonesia(d.registration_date)}</span>
      </div>

      <SectionTitle>A. DATA PRIBADI SISWA</SectionTitle>
      <Row label="Nama Lengkap" value={d.nama} />
      <Row label="Nama Panggilan" value={d.nickname} />
      <Row label="Jenis Kelamin" value={d.gender} />
      <Row label="NISN" value={d.nisn} />
      <Row label="NIK" value={d.nik} />
      <Row label="Tempat, Tanggal Lahir" value={[d.birth_place, tanggalIndonesia(d.birth_date)].filter(Boolean).join(', ')} />
      <Row label="Agama" value={d.religion} />
      <Row label="Alamat Lengkap" value={alamat} />
      <Row label="Kelurahan / Kecamatan" value={wilayah} />

      <SectionTitle>B. DATA ORANG TUA / WALI</SectionTitle>
      <div style={{ display: 'flex', gap: '12px' }}>
        {[
          { judul: 'AYAH', p: 'father' },
          { judul: 'IBU', p: 'mother' },
          { judul: 'WALI', p: 'guardian' },
        ].map((o) => (
          <div key={o.p} style={{ flex: 1 }}>
            <p style={{ margin: '0 0 2px', fontSize: '10px', fontWeight: 700 }}>{o.judul}</p>
            <Row label="Nama" value={d[`${o.p}_name`]} />
            <Row label="NIK" value={d[`${o.p}_nik`]} />
            <Row
              label="Ttl"
              value={[d[`${o.p}_birth_place`], tanggalIndonesia(d[`${o.p}_birth_date`])].filter(Boolean).join(', ')}
            />
            <Row label="Pendidikan" value={d[`${o.p}_education`]} />
            <Row label="Pekerjaan" value={d[`${o.p}_job`]} />
            <Row label="Penghasilan" value={d[`${o.p}_income`]} />
            <Row label="No. HP" value={d[`${o.p}_phone`]} />
          </div>
        ))}
      </div>

      <SectionTitle>C. RIWAYAT PENDIDIKAN</SectionTitle>
      <Row label="Nama Sekolah Asal" value={d.previous_school} />
      <Row label="Jenis Sekolah" value={d.previous_school_type} />
      <Row label="Alamat Sekolah" value={d.previous_school_address} />
      <Row label="NPSN" value={d.previous_school_npsn} />
      <Row label="Tahun Lulus" value={d.previous_school_year} />
      <Row label="Petugas Pendaftaran" value={d.registration_officer} />

      <SectionTitle>D. KELENGKAPAN BERKAS</SectionTitle>
      <p style={{ margin: '0 0 4px', fontSize: '10px', color: '#4b5563' }}>
        {berkas} dari {DOC_FIELDS.length} berkas diterima
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
        {DOC_FIELDS.map((b) => (
          <div key={b.key} style={{ fontSize: '11px', lineHeight: '1.8' }}>
            <span style={{ display: 'inline-block', width: '14px' }}>{d[b.key] ? '\u2713' : '\u2013'}</span>
            {b.label}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '34px', fontSize: '11px' }}>
        <div>
          <p style={{ margin: 0 }}>Orang Tua / Wali,</p>
          <div style={{ height: '48px' }} />
          <p style={{ margin: 0, borderTop: '1px solid #111827', paddingTop: '3px', minWidth: '160px' }}>
            {d.father_name || d.mother_name || d.guardian_name || '.................'}
          </p>
        </div>
        <div>
          <p style={{ margin: 0 }}>Petugas Pendaftaran,</p>
          <div style={{ height: '48px' }} />
          <p style={{ margin: 0, borderTop: '1px solid #111827', paddingTop: '3px', minWidth: '160px' }}>
            {d.registration_officer || '.................'}
          </p>
        </div>
      </div>
    </div>
  );
}