// Cetak Legger Nilai per Kelas (Mode Lihat Nilai)
// Format A4 landscape: kop sekolah, seluruh nilai yang sudah diinput,
// rerata Nilai Harian & Ujian, Nilai Akhir Rapor, dan kolom tanda tangan.

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = (v) => (typeof v === 'number' && !Number.isNaN(v) ? String(Math.round(v * 100) / 100) : '');
const tanggal = () => new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

const GAYA = `
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10px; color: #111827; margin: 0; }
  .kop { display: flex; align-items: center; gap: 12px; border-bottom: 2px solid #111827; padding-bottom: 6px; }
  .kop img { height: 58px; width: auto; }
  .kop .t { flex: 1; text-align: center; line-height: 1.35; }
  .kop .yayasan { font-size: 11px; font-weight: 700; letter-spacing: .5px; }
  .kop .sekolah { font-size: 15px; font-weight: 700; letter-spacing: .5px; }
  .kop .kecil { font-size: 9px; }
  h2 { text-align: center; font-size: 12px; margin: 10px 0 2px; letter-spacing: .5px; }
  .info { display: flex; justify-content: space-between; font-size: 9.5px; margin: 6px 0 8px; }
  .info table { border: none; }
  .info td { border: none; padding: 1px 4px; }
  table.data { width: 100%; border-collapse: collapse; }
  table.data th, table.data td { border: 1px solid #334155; padding: 3px 4px; vertical-align: middle; }
  table.data th { background: #e2e8f0; font-size: 9px; text-transform: uppercase; text-align: center; }
  table.data td { font-size: 9.5px; }
  table.data td.c { text-align: center; }
  table.data td.nama { min-width: 150px; }
  table.data tfoot td { font-weight: 700; background: #f1f5f9; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  .catatan { font-size: 8.5px; color: #475569; margin-top: 6px; font-style: italic; }
  .ttd { display: flex; justify-content: space-between; margin-top: 26px; page-break-inside: avoid; }
  .ttd .kolom { width: 42%; text-align: center; font-size: 10px; line-height: 1.5; }
  .ttd .ruang { height: 52px; }
  .ttd .nama { font-weight: 700; text-decoration: underline; }
`;

export function cetakLeggerNilai({
  profil = {},
  kelasNama = '-',
  mapel = '-',
  semester = '-',
  tahunAjaran = '-',
  guru = '',
  kolomHarian = [],
  kolomUjian = [],
  rows = [],
  rerataHarian = null,
  rerataUjian = null,
  konversiAktif = false,
  kkm = 75,
  modeNilai = 'Nilai',
}) {
  // Mode Kriteria (pengaturan Mode Nilai) mencetak Tuntas / Belum Tuntas, bukan angka.
  const kriteria = modeNilai === 'Kriteria';
  const sel = (v) => {
    if (typeof v !== 'number' || Number.isNaN(v)) return '';
    if (!kriteria) return num(v);
    return v >= kkm ? 'Tuntas' : 'Belum Tuntas';
  };
  const kolomRerata = (ambil, kunci) => {
    const nilai = rows.map(r => ambil(r)?.[kunci]).filter(v => typeof v === 'number' && !Number.isNaN(v));
    return nilai.length ? nilai.reduce((a, b) => a + b, 0) / nilai.length : null;
  };
  const rataNilaiAkhir = (() => {
    const nilai = rows.map(r => r.nilaiAkhir).filter(v => typeof v === 'number');
    return nilai.length ? nilai.reduce((a, b) => a + b, 0) / nilai.length : null;
  })();

  const barisHeader = `
    <tr>
      <th rowspan="2" style="width:26px">No</th>
      <th rowspan="2" style="width:64px">NIS</th>
      <th rowspan="2">Nama Siswa</th>
      ${kolomHarian.length ? `<th colspan="${kolomHarian.length}">Nilai Harian</th>` : ''}
      ${kolomUjian.length ? `<th colspan="${kolomUjian.length}">Nilai Ujian</th>` : ''}
      <th rowspan="2" style="width:46px">Rerata<br>Harian</th>
      <th rowspan="2" style="width:46px">Rerata<br>Ujian</th>
      <th rowspan="2" style="width:46px">Nilai<br>Akhir</th>
    </tr>
    <tr>
      ${kolomHarian.map(k => `<th>${esc(k)}</th>`).join('')}
      ${kolomUjian.map(j => `<th>${esc(j)}</th>`).join('')}
    </tr>`;

  const barisData = rows.map((r, i) => `
    <tr>
      <td class="c">${i + 1}</td>
      <td class="c">${esc(r.nis || '')}</td>
      <td class="nama">${esc(r.nama || '')}</td>
      ${kolomHarian.map(k => `<td class="c">${sel(r.harian?.[k])}</td>`).join('')}
      ${kolomUjian.map(j => `<td class="c">${sel(r.ujian?.[j])}</td>`).join('')}
      <td class="c">${sel(r.rerataHarian)}</td>
      <td class="c">${sel(r.rerataUjian)}</td>
      <td class="c"><b>${sel(r.nilaiAkhir)}</b></td>
    </tr>`).join('');

  const barisRerata = `
    <tr>
      <td class="c" colspan="3">RERATA KELAS</td>
      ${kolomHarian.map(k => `<td class="c">${sel(kolomRerata(r => r.harian, k))}</td>`).join('')}
      ${kolomUjian.map(j => `<td class="c">${sel(kolomRerata(r => r.ujian, j))}</td>`).join('')}
      <td class="c">${sel(rerataHarian)}</td>
      <td class="c">${sel(rerataUjian)}</td>
      <td class="c">${sel(rataNilaiAkhir)}</td>
    </tr>`;

  const alamat = [profil.alamat_jalan, profil.desa_kelurahan, profil.kecamatan, profil.kab_kota, profil.kode_pos]
    .filter(Boolean).join(', ');
  const kontak = [profil.telepon ? `Telp. ${profil.telepon}` : null, profil.email].filter(Boolean).join('  |  ');

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Legger Nilai ${esc(kelasNama)} ${esc(mapel)}</title>
<style>${GAYA}</style></head>
<body>
  <div class="kop">
    ${profil.logo_url ? `<img src="${esc(profil.logo_url)}" alt="Logo" />` : ''}
    <div class="t">
      ${profil.nama_yayasan ? `<div class="yayasan">${esc(profil.nama_yayasan.toUpperCase())}</div>` : ''}
      <div class="sekolah">${esc((profil.nama_sekolah || 'SMP ISLAM TERPADU ARRAHMAH').toUpperCase())}</div>
      ${profil.npsn ? `<div class="kecil"><b>NPSN: ${esc(profil.npsn)}</b></div>` : ''}
      ${alamat ? `<div class="kecil">${esc(alamat)}</div>` : ''}
      ${kontak ? `<div class="kecil">${esc(kontak)}</div>` : ''}
    </div>
  </div>

  <h2>DAFTAR NILAI (LEGGER) KELAS ${esc(kelasNama)}</h2>

  <div class="info">
    <table>
      <tr><td>Mata Pelajaran</td><td>:</td><td><b>${esc(mapel)}</b></td></tr>
      <tr><td>Semester</td><td>:</td><td>${esc(semester)}</td></tr>
      <tr><td>Tahun Ajaran</td><td>:</td><td>${esc(tahunAjaran)}</td></tr>
    </table>
    <table>
      <tr><td>Guru Mata Pelajaran</td><td>:</td><td>${esc(guru || '-')}</td></tr>
      <tr><td>Jumlah Siswa</td><td>:</td><td>${rows.length}</td></tr>
      <tr><td>Nilai Ditampilkan</td><td>:</td><td>${konversiAktif ? 'Nilai Konversi' : 'Nilai Asli'}</td></tr>
      <tr><td>Mode Nilai</td><td>:</td><td>${kriteria ? 'Kriteria (Tuntas / Belum Tuntas)' : 'Nilai Angka'}</td></tr>
    </table>
  </div>

  <table class="data">
    <thead>${barisHeader}</thead>
    <tbody>${barisData}</tbody>
    <tfoot>${barisRerata}</tfoot>
  </table>

  <p class="catatan">Nilai Akhir Rapor dihitung dengan rumus yang sama seperti Pengelolaan Nilai.${konversiAktif ? ' Nilai yang tercantum adalah nilai konversi.' : ' Nilai yang tercantum adalah nilai asli guru.'}${kriteria ? ` Tuntas bila nilai ≥ KKM ${kkm}.` : ''}</p>

  <div class="ttd">
    <div class="kolom">
      <div>Mengetahui,</div>
      <div>Kepala Sekolah</div>
      <div class="ruang"></div>
      <div class="nama">${esc(profil.nama_kepala_sekolah || '................................')}</div>
      ${profil.nip_kepala_sekolah ? `<div>NIP. ${esc(profil.nip_kepala_sekolah)}</div>` : ''}
    </div>
    <div class="kolom">
      <div>${esc(profil.kab_kota || '')}${profil.kab_kota ? ', ' : ''}${tanggal()}</div>
      <div>Guru Mata Pelajaran</div>
      <div class="ruang"></div>
      <div class="nama">${esc(guru || '................................')}</div>
      <div>&nbsp;</div>
    </div>
  </div>
</body></html>`;

  const w = window.open('', '', 'width=1100,height=760');
  if (!w) return false;
  w.document.write(html);
  w.document.close();
  setTimeout(() => { w.focus(); w.print(); }, 300);
  return true;
}