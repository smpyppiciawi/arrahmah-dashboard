// Mencetak isi sebuah node (dokumen SPMB) tanpa mengganggu aplikasi.
// Node dikloning ke root khusus agar CSS @media print hanya menampilkan dokumen.
export function cetakElemen(node) {
  if (!node) return;
  const root = document.createElement('div');
  root.id = 'spmb-print-root';
  root.innerHTML = node.innerHTML;
  document.body.appendChild(root);

  const cleanup = () => {
    if (root.parentNode) root.remove();
  };

  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 1000);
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