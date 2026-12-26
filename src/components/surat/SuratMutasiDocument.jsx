import React, { forwardRef } from 'react';
import kopSurat from '@/assets/kop-surat.png';
import { NAMA_SEKOLAH } from '@/lib/suratMutasi';

const FONT = "'Daytona', 'Times New Roman', Times, serif";

const Row = ({ label, value, children }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', lineHeight: '1.55' }}>
    <span style={{ width: '36%', flexShrink: 0 }}>{label}</span>
    <span style={{ width: '14px', flexShrink: 0 }}>:</span>
    <span style={{ flex: 1, whiteSpace: 'pre-wrap' }}>{children ?? (value || '-')}</span>
  </div>
);

const Paragraf = ({ children, style }) => (
  <p style={{ margin: '0 0 8px', textAlign: 'justify', lineHeight: '1.55', ...style }}>{children}</p>
);

const SuratMutasiDocument = forwardRef(function SuratMutasiDocument({ jenis, data }, ref) {
  const d = data || {};
  const isKeluar = jenis === 'keluar';

  const rows = [
    { label: 'Nama Siswa', value: d.nama },
    { label: 'NISN/NIK', value: [d.nisn, d.nik].filter(Boolean).join('/') },
    { label: 'Tempat, Tanggal Lahir', value: [d.tempat_lahir, d.tanggal_lahir].filter(Boolean).join(', ') },
    { label: 'Jenis Kelamin', value: d.jenis_kelamin },
    { label: 'Agama', value: d.agama },
  ];

  return (
    <div
      ref={ref}
      style={{
        width: '794px',
        height: '1123px',
        position: 'relative',
        background: '#ffffff',
        overflow: 'hidden',
        color: '#000000',
        fontFamily: FONT,
        fontSize: '13.3px',
        boxSizing: 'border-box',
      }}
    >
      <img
        src={kopSurat}
        alt=""
        crossOrigin="anonymous"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'fill' }}
      />

      <div
        style={{
          position: 'absolute',
          top: '113px',
          left: '94px',
          right: '76px',
          bottom: '113px',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div style={{ textAlign: 'center', fontWeight: 700, letterSpacing: '0.4px', fontSize: '14px' }}>
          SURAT KETERANGAN SISWA MUTASI {isKeluar ? 'KELUAR' : 'MASUK'}
        </div>
        <div style={{ textAlign: 'center' }}>Nomor : {d.nomor_surat || '-'}</div>
        <div style={{ textAlign: 'center', marginTop: '10px', marginBottom: '12px' }}>
          Berkat Rahmat Allah S.W.T.
        </div>

        <Paragraf>
          Yang bertandatangan di bawah ini Kepala {NAMA_SEKOLAH}, dengan ini menerangkan dengan sebenarnya bahwa :
        </Paragraf>

        <div style={{ marginTop: '2px' }}>
          {rows.map((r) => (
            <Row key={r.label} label={r.label} value={r.value} />
          ))}
          <Row label="Nama Orang Tua/Wali">
            <div>Ayah : {d.ayah || '-'}</div>
            <div>Ibu&nbsp;&nbsp;: {d.ibu || '-'}</div>
          </Row>
          <Row label="Alamat" value={d.alamat} />
          {isKeluar ? (
            <>
              <Row label="Sekolah Tujuan" value={d.sekolah_tujuan} />
              <Row label="Kelas Asal" value={d.kelas_asal} />
              <Row label="NPSN Sekolah Tujuan" value={d.npsn_tujuan} />
            </>
          ) : (
            <>
              <Row label="Asal Sekolah" value={d.sekolah_asal} />
              <Row label="Kelas Asal" value={d.kelas_asal} />
              <Row label="NPSN Sekolah Asal" value={d.npsn_asal} />
            </>
          )}
        </div>

        <div style={{ height: '14px' }} />

        {isKeluar ? (
          <Paragraf>
            Orang tua yang bersangkutan tersebut diatas pada hari ini {d.hari || '-'}, {d.tanggal_pindah || '-'} menyatakan pindah sekolah.
          </Paragraf>
        ) : (
          <Paragraf>
            Nama tersebut diatas telah didaftarkan oleh orang tuanya untuk pindah mutasi masuk ke {NAMA_SEKOLAH} dan telah kami terima sejak tanggal {d.tanggal_mutasi || '-'} di kelas {d.kelas_tujuan || '-'} untuk Tahun Pelajaran {d.tahun_ajaran || '-'}.
          </Paragraf>
        )}

        <Paragraf>
          Demikian Surat Keterangan ini dibuat dengan sebenarnya dan untuk dapat dipergunakan sebagaimana mestinya.
        </Paragraf>

        <div style={{ alignSelf: 'flex-end', width: '280px', marginTop: '18px' }}>
          <div>{d.tempat_surat || 'Bogor'}, {d.tanggal_surat || '-'}</div>
          <div>Kepala Sekolah,</div>
          <div style={{ height: '66px' }} />
          <div style={{ fontWeight: 700, textDecoration: 'underline' }}>{d.nama_kepala || '-'}</div>
          <div>{d.nrks || '-'}</div>
        </div>

        <div style={{ marginTop: 'auto', fontSize: '12px' }}>
          <div style={{ fontStyle: 'italic', textDecoration: 'underline' }}>Tembusan Kepada Yth.:</div>
          <div style={{ fontStyle: 'italic' }}>1. Ketua Yayasan Pendidikan Pemuda Islam (YPPI) Ciawi-Bogor</div>
          <div style={{ fontStyle: 'italic' }}>2. Arsip</div>
        </div>
      </div>
    </div>
  );
});

export default SuratMutasiDocument;