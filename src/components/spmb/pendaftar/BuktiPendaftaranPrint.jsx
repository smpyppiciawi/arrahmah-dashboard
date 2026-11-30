import React from 'react';
import { DOC_FIELDS } from '@/lib/spmbDaftar';
import { fmtRp } from '@/lib/spmbUtils';
import { tanggalIndonesia } from '@/lib/spmbPrint';

const cell = { padding: '4px 6px', borderBottom: '1px solid #e5e7eb', fontSize: '11px' };

function InfoRow({ label, value, strong }) {
  return (
    <tr>
      <td style={{ ...cell, width: '34%', fontWeight: 700 }}>{label}</td>
      <td style={{ ...cell, fontWeight: strong ? 700 : 400 }}>: {value || '-'}</td>
    </tr>
  );
}

export default function BuktiPendaftaranPrint({ d }) {
  if (!d) return null;

  const pembayaran = [...(d.pembayaran || [])].sort((a, b) => new Date(b.tanggal || 0) - new Date(a.tanggal || 0));
  const terakhir = pembayaran[0];
  const total = Number(d.total_dibayar || 0);
  const tagihan = Number(d.biaya_tertagih || 0);
  const sisa = Math.max(0, tagihan - total);
  const alamat = [d.address, d.city].filter(Boolean).join(', ');

  return (
    <div className="spmb-print-page" style={{ fontFamily: "'Segoe UI', Arial, sans-serif" }}>
      {/* Bukti Pendaftaran & Penerimaan Berkas */}
      <div style={{ borderBottom: '2px dashed #6b7280', paddingBottom: '10mm', marginBottom: '8mm' }}>
        <div style={{ textAlign: 'center', marginBottom: '6px' }}>
          <h1 style={{ margin: 0, fontSize: '14px', letterSpacing: '0.6px' }}>BUKTI PENDAFTARAN &amp; PENERIMAAN BERKAS</h1>
          <p style={{ margin: '2px 0 0', fontSize: '10px', fontWeight: 700 }}>SMP YPPI ARRAHMAH</p>
          <p style={{ margin: 0, fontSize: '10px' }}>Tahun Pelajaran {d.tahun_ajaran || '-'}</p>
        </div>

        <div style={{ textAlign: 'center', background: '#f3f4f6', padding: '6px', margin: '8px 0 12px' }}>
          <span style={{ fontFamily: 'monospace', fontSize: '12px', fontWeight: 700 }}>No. {d.reg_number || '-'}</span>
          <span style={{ fontSize: '10px', color: '#4b5563', marginLeft: '8px' }}>
            {d.wave || '-'} &nbsp;·&nbsp; {tanggalIndonesia(d.registration_date)}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8mm' }}>
          <div style={{ flex: 1.1 }}>
            <p style={{ fontSize: '10px', fontWeight: 700, borderBottom: '1px solid #111827', paddingBottom: '2px', marginBottom: '4px' }}>
              DATA SISWA
            </p>
            <div style={{ fontSize: '11px', lineHeight: '1.8' }}>
              <div><b>Nama Lengkap</b> : {d.nama || '-'}</div>
              <div><b>NISN</b> : {d.nisn || '-'}</div>
              <div><b>Tempat Lahir</b> : {d.birth_place || '-'}</div>
              <div><b>Tanggal Lahir</b> : {tanggalIndonesia(d.birth_date)}</div>
              <div><b>Jenis Kelamin</b> : {d.gender || '-'}</div>
              <div><b>Alamat</b> : {alamat || '-'}</div>
              <div><b>Nama Ibu</b> : {d.mother_name || '-'}</div>
              <div><b>HP Ibu</b> : {d.mother_phone || '-'}</div>
              <div><b>Asal Sekolah</b> : {d.previous_school || '-'}</div>
            </div>
          </div>
          <div style={{ flex: 0.9 }}>
            <p style={{ fontSize: '10px', fontWeight: 700, borderBottom: '1px solid #111827', paddingBottom: '2px', marginBottom: '4px' }}>
              KELENGKAPAN BERKAS
            </p>
            <div style={{ fontSize: '10.5px', lineHeight: '1.9' }}>
              {DOC_FIELDS.map((b) => (
                <div key={b.key}>
                  <span style={{ display: 'inline-block', width: '14px' }}>{d[b.key] ? '\u2713' : '\u2013'}</span>
                  {b.label}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '12px' }}>
          <div style={{ fontSize: '10px', lineHeight: 1.6 }}>
            <p style={{ margin: 0, fontWeight: 700 }}>Tanggal Daftar: {tanggalIndonesia(d.registration_date)}</p>
            <p style={{ margin: 0 }}>Simpan bukti ini untuk daftar ulang</p>
          </div>
          <div style={{ textAlign: 'center', fontSize: '10px' }}>
            <p style={{ margin: '0 0 26px' }}>Petugas,</p>
            <p style={{ margin: 0, borderTop: '1px solid #111827', paddingTop: '3px', minWidth: '130px' }}>
              {d.registration_officer || '.................'}
            </p>
          </div>
        </div>
      </div>

      {/* Kwitansi Pembayaran */}
      <div>
        <div style={{ textAlign: 'center', border: '2px solid #111827', background: '#f9fafb', padding: '6px', marginBottom: '10px' }}>
          <h2 style={{ margin: 0, fontSize: '12px', letterSpacing: '1px' }}>KWITANSI PEMBAYARAN</h2>
          <p style={{ margin: 0, fontSize: '9px' }}>SMP YPPI ARRAHMAH · {d.wave || '-'}</p>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            <InfoRow label="Diterima dari" value={`${d.mother_name || d.father_name || d.guardian_name || '-'} (Ortu/Wali)`} />
            <InfoRow label="Nama Siswa" value={d.nama} strong />
            <InfoRow label="No. Pendaftaran" value={d.reg_number} />
            <InfoRow label="Jenis Pembayaran" value={terakhir?.jenis || 'Biaya Pendaftaran'} />
            <InfoRow label="Jumlah" value={fmtRp(terakhir ? terakhir.nominal : total)} strong />
            <InfoRow label="Tanggal Bayar" value={tanggalIndonesia(terakhir?.tanggal || d.registration_date)} />
            <InfoRow label="Total Dibayar" value={fmtRp(total)} />
            <InfoRow label="Biaya Tertagih" value={fmtRp(tagihan)} />
            <InfoRow label="Sisa" value={fmtRp(sisa)} strong />
          </tbody>
        </table>

        {pembayaran.length > 1 && (
          <div style={{ marginTop: '10px' }}>
            <p style={{ fontSize: '10px', fontWeight: 700, margin: '0 0 4px' }}>RINCIAN PEMBAYARAN</p>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <tbody>
                {pembayaran.map((p, i) => (
                  <tr key={i}>
                    <td style={cell}>{tanggalIndonesia(p.tanggal)}</td>
                    <td style={cell}>{p.jenis || '-'}{p.catatan ? ` · ${p.catatan}` : ''}</td>
                    <td style={{ ...cell, textAlign: 'right', fontWeight: 600 }}>{fmtRp(p.nominal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
          <div style={{ textAlign: 'center', fontSize: '10px' }}>
            <p style={{ margin: '0 0 26px' }}>Bendahara,</p>
            <p style={{ margin: 0, borderTop: '1px solid #111827', paddingTop: '3px', minWidth: '130px' }}>.................</p>
          </div>
        </div>
      </div>
    </div>
  );
}