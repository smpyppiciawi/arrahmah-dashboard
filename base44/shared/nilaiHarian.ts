// Helper bersama untuk pekerjaan label & nilai harian (dipakai beberapa backend function).

export const JENIS_HARIAN = ["Harian", "Ulangan Harian", "Tugas", "Praktik"];
export const HALAMAN_NILAI = 500;

export const teks = (v: any) => String(v ?? "").trim();
export const angka = (v: any) => (typeof v === "number" && !Number.isNaN(v) ? v : null);
export const nilaiDari = (r: any) => angka(r?.nilai_asli) ?? angka(r?.nilai);
export const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const tingkatDariNama = (nama: string) => teks(nama).replace(/[^0-9]/g, "");

/** Perkiraan materi sama: irisan kata >= 45% dari gabungan kata. */
export function mirip(a: string, b: string): boolean {
  const ta = new Set(a.split(" ").filter(Boolean));
  const tb = new Set(b.split(" ").filter(Boolean));
  if (!ta.size || !tb.size) return false;
  let sama = 0;
  ta.forEach((t) => { if (tb.has(t)) sama += 1; });
  return sama / (ta.size + tb.size - sama) >= 0.45;
}

/** Ambil seluruh baris lewat filter + cursor. */
export async function ambilFilter(svc: any, query: any): Promise<any[]> {
  const hasil: any[] = [];
  let cursor: any = null;
  for (let i = 0; i < 80; i += 1) {
    const page = await svc.filter(query, { limit: HALAMAN_NILAI, cursor });
    hasil.push(...(page?.items || []));
    if (!page?.has_more) break;
    cursor = page.next_cursor;
  }
  return hasil;
}

/** Ambil seluruh baris lewat list + skip. */
export async function ambilSemua(svc: any): Promise<any[]> {
  const hasil: any[] = [];
  let skip = 0;
  for (let i = 0; i < 200; i += 1) {
    const batch = await svc.list("id", HALAMAN_NILAI, skip);
    if (!batch || batch.length === 0) break;
    hasil.push(...batch);
    if (batch.length < HALAMAN_NILAI) break;
    skip += HALAMAN_NILAI;
  }
  return hasil;
}