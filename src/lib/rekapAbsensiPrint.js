// Cetak rekap kehadiran bulanan satu siswa (dari popup detail Riwayat Absensi)

const STYLES = `
  body { font-family: Arial, sans-serif; font-size: 11px; margin: 24px; color: #111827; }
  h2 { text-align: center; margin: 0 0 4px; letter-spacing: 1px; }
  .sub { text-align: center; margin: 0 0 12px; font-size: 11px; color: #374151; }
  .info { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .info td { padding: 2px 4px; vertical-align: top; }
  table.data { width: 100%; border-collapse: collapse; }
  table.data th, table.data td { border: 1px solid #475569; padding: 4px 6px; text-align: center; }
  table.data th { background: #e2e8f0; font-size: 10px; text-transform: uppercase; }
  table.data td.left, table.data th.left { text-align: left; }
  table.data tfoot td { font-weight: bold; background: #f1f5f9; }
  .foot { margin-top: 24px; text-align: right; font-size: 10px; color: #6b7280; }
`;

export function printRekapAbsensiSiswa({ siswa, nomor, kelasLabel, periodeLabel, rows = [], total = {} }) {
  if (!siswa) return;
  const w = window.open('', '', 'width=900,height=650');
  if (!w) return;
  const baris = rows.map((r) => `
    <tr>
      <td class="left">${r.label}</td>
      <td>${r.hariEfektif}</td>
      <td>${r.hadir}</td>
      <td>${r.izin}</td>
      <td>${r.sakit}</td>
      <td>${r.alfa}</td>
      <td>${r.persen}%</td>
    </tr>`).join('');

  const body = `
    <h2>REKAP KEHADIRAN SISWA</h2>
    <p class="sub">${periodeLabel || ''}</p>
    <table class="info">
      <tr>
        <td width="70">No</td><td>: ${nomor || '-'}</td>
        <td width="70">NIS</td><td>: ${siswa.nis || '-'}</td>
      </tr>
      <tr>
        <td>Nama</td><td>: <b>${siswa.nama || '-'}</b></td>
        <td>JK</td><td>: ${siswa.jenis_kelamin || '-'}</td>
      </tr>
      <tr>
        <td>Kelas</td><td>: ${kelasLabel || siswa.nama_kelas || '-'}</td>
        <td>Tanggal Efektif</td><td>: Senin s.d. Jumat (tanpa Sabtu &amp; Minggu)</td>
      </tr>
    </table>
    <table class="data">
      <thead>
        <tr>
          <th class="left">Bulan</th>
          <th>Tanggal Efektif</th>
          <th>Hadir</th>
          <th>Izin</th>
          <th>Sakit</th>
          <th>Alfa</th>
          <th>% Hadir</th>
        </tr>
      </thead>
      <tbody>${baris || '<tr><td colspan="7">Tidak ada data</td></tr>'}</tbody>
      <tfoot>
        <tr>
          <td class="left">TOTAL</td>
          <td>${total.hariEfektif || 0}</td>
          <td>${total.hadir || 0}</td>
          <td>${total.izin || 0}</td>
          <td>${total.sakit || 0}</td>
          <td>${total.alfa || 0}</td>
          <td>${total.persen || 0}%</td>
        </tr>
      </tfoot>
    </table>
    <p class="foot">Dicetak: ${new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })}</p>`;

  w.document.write(`<!DOCTYPE html><html><head><title>Rekap Kehadiran ${siswa.nama || ''}</title><style>${STYLES}</style></head><body>${body}</body></html>`);
  w.document.close();
  setTimeout(() => { w.print(); w.close(); }, 250);
}