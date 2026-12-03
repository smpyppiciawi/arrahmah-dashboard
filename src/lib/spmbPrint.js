// Gaya cetak khusus dokumen SPMB (dokumen memakai inline style + .spmb-print-page)
const GAYA_CETAK = `
  @page { size: A4 portrait; margin: 10mm; }
  html, body { margin: 0; padding: 0; background: #fff; color: #111827; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  * { box-sizing: border-box; }
  .spmb-print-page { width: auto; min-height: 0; padding: 0; margin: 0; }
  table { border-collapse: collapse; }
`;

// Mencetak isi sebuah node (dokumen SPMB) lewat iframe terpisah.
// Iframe dipakai agar pratinjau cetak tidak bergantung pada DOM aplikasi/dialog,
// dan baru dihapus setelah dialog cetak ditutup (bukan lewat timer pendek, yang
// membuat pratinjau Chrome kosong karena isinya terhapus lebih dulu).
export function cetakElemen(node) {
  if (!node) return;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  // Ukuran nyata agar tata letak dokumen benar, dipindah keluar layar agar tak terlihat
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '794px';
  iframe.style.height = '1123px';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(
    '<!doctype html><html><head><meta charset="utf-8"><title>Cetak SPMB</title>' +
    `<style>${GAYA_CETAK}</style></head><body>${node.innerHTML}</body></html>`
  );
  doc.close();

  const bersihkan = () => { if (iframe.parentNode) iframe.remove(); };
  iframe.contentWindow.addEventListener('afterprint', () => setTimeout(bersihkan, 500));
  setTimeout(bersihkan, 600000);

  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }, 300);
}

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

// Format tanggal Indonesia tanpa dependensi tambahan: 2026-11-30 -> 30 November 2026
export function tanggalIndonesia(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}