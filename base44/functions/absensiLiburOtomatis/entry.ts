import { createClientFromRequest } from "npm:@base44/sdk@0.8.44";

const LIBUR_KATEGORI = ["Hari Libur Nasional", "Libur Sekolah"];

// Tanggal hari ini dalam zona Asia/Jakarta (UTC+7) -> "YYYY-MM-DD"
function jakartaTodayStr(): string {
  const now = new Date();
  const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return jakarta.toISOString().slice(0, 10);
}

function dayOfWeek(dateStr: string): number {
  return new Date(dateStr + "T00:00:00Z").getUTCDay(); // 0=Minggu .. 6=Sabtu
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function asArray(res: any): any[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.items)) return res.items;
  return [];
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// Bila judul libur menyebut tingkat tertentu (contoh: "Libur Kelas 7 dan 9"),
// hanya siswa pada tingkat itu yang dicatat Libur. Selain itu berlaku seluruh sekolah.
function targetTingkat(judul: any): string[] | null {
  if (!judul) return null;
  const teks = String(judul);
  if (!/kelas/i.test(teks)) return null;
  // Ambil semua angka tingkat pada judul: "Libur Kelas 7 dan 9" -> ["7", "9"]
  const angka = teks.match(/\d+/g) || [];
  const tingkat = [...new Set(angka.filter((n) => n.length === 1 && Number(n) >= 1 && Number(n) <= 12))];
  return tingkat.length > 0 ? tingkat : null;
}

function cocokSiswa(siswa: any, tingkat: string[] | null): boolean {
  if (!tingkat) return true;
  const namaKelas = String(siswa.nama_kelas || "").trim();
  return tingkat.some((t) => namaKelas.startsWith(t));
}

// Rentang tahun ajaran aktif (contoh: "2026/2027" -> 2026-07-01 s.d. 2027-06-30)
function rentangTahunAjaran(tahunAjaran: any): { mulai: string; selesai: string } | null {
  const m = String(tahunAjaran || "").match(/(\d{4})\s*\/\s*(\d{4})/);
  if (!m) return null;
  return { mulai: `${m[1]}-07-01`, selesai: `${m[2]}-06-30` };
}

// Ekspansi record Kalender Akademik menjadi peta tanggal (hari efektif saja) -> info libur
function petaLibur(kalender: any[], mulai: string, selesai: string): Map<string, { judul: string; tingkat: string[] | null }> {
  const peta = new Map<string, { judul: string; tingkat: string[] | null }>();
  for (const k of kalender) {
    if (!LIBUR_KATEGORI.includes(k.kategori) || !k.tanggal_mulai) continue;
    const akhir = k.tanggal_selesai || k.tanggal_mulai;
    const tingkat = targetTingkat(k.judul);
    const judul = k.judul || "Hari Libur";
    let d = k.tanggal_mulai < mulai ? mulai : k.tanggal_mulai;
    const batas = akhir > selesai ? selesai : akhir;
    while (d <= batas) {
      const dow = dayOfWeek(d);
      if (dow !== 0 && dow !== 6) {
        const ada = peta.get(d);
        if (!ada) peta.set(d, { judul, tingkat });
        else if (ada.tingkat && !tingkat) peta.set(d, { judul: ada.judul, tingkat: null });
      }
      d = addDays(d, 1);
    }
  }
  return peta;
}

// Catat Libur untuk satu tanggal — hanya siswa aktif yang belum punya record Kehadiran tanggal itu
async function prosesTanggal(svc: any, tanggal: string, info: { judul: string; tingkat: string[] | null }, siswaList: any[]) {
  const existing = asArray(await svc.entities.Absensi.filter({ tanggal }, undefined, 5000));
  const sudahAda = new Set(
    existing
      .filter((a: any) => a.jenis_absensi !== "Jumat")
      .map((a: any) => a.siswa_id)
  );

  const target = siswaList.filter((s: any) => s.id && !sudahAda.has(s.id) && cocokSiswa(s, info.tingkat));
  const toCreate = target.map((s: any) => ({
    tanggal,
    siswa_id: s.id,
    nis: s.nis || "",
    nama_siswa: s.nama || "",
    kelas_id: s.kelas_id || "",
    nama_kelas: s.nama_kelas || "",
    status: "Libur",
    jenis_absensi: "Kehadiran",
    metode: "Manual",
    keterangan: info.judul,
  }));

  let dibuat = 0;
  for (const batch of chunk(toCreate, 200)) {
    await svc.entities.Absensi.bulkCreate(batch);
    dibuat += batch.length;
  }

  return { tanggal, libur: info.judul, target: target.length, sudah_tercatat: siswaList.length - target.length, dibuat };
}

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    // Pemanggilan dari workflow terjadwal tidak membawa sesi pengguna (service context).
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (user && user.role !== "admin") {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const mode: string = body?.mode || "harian";
    const todayStr: string = body?.tanggal || jakartaTodayStr();

    const svc = base44.asServiceRole;
    const kalender = asArray(await svc.entities.KalenderAkademik.list("-tanggal_mulai", 2000));
    const siswaList = asArray(await svc.entities.Siswa.filter({ status: "Aktif" }, undefined, 5000));
    if (siswaList.length === 0) {
      return Response.json({ status: "no_students", tanggal: todayStr });
    }

    // ===== Mode harian: hanya tanggal hari ini =====
    if (mode !== "historis") {
      const dow = dayOfWeek(todayStr);
      if (dow === 0 || dow === 6) {
        return Response.json({ status: "skipped", reason: "Akhir pekan", tanggal: todayStr });
      }
      const peta = petaLibur(kalender, todayStr, todayStr);
      const info = peta.get(todayStr);
      if (!info) {
        return Response.json({ status: "skipped", reason: "Bukan hari libur", tanggal: todayStr });
      }
      try {
        const hasil = await prosesTanggal(svc, todayStr, info, siswaList);
        return Response.json({
          status: "ok",
          tanggal: todayStr,
          libur: info.judul,
          total_siswa: siswaList.length,
          sudah_tercatat: hasil.sudah_tercatat,
          dibuat: hasil.dibuat,
        });
      } catch (e: any) {
        return Response.json({
          status: "partial",
          tanggal: todayStr,
          libur: info.judul,
          error: e?.message || "Gagal menyimpan absensi",
        }, { status: 500 });
      }
    }

    // ===== Mode historis: seluruh tanggal libur yang sudah lewat pada tahun ajaran aktif =====
    const pengaturan = asArray(await svc.entities.PengaturanAplikasi.list());
    const rentang = rentangTahunAjaran(pengaturan?.[0]?.tahun_ajaran_aktif)
      || { mulai: addDays(todayStr, -365), selesai: todayStr };
    const kemarin = addDays(todayStr, -1);
    const batasAkhir = kemarin < rentang.selesai ? kemarin : rentang.selesai;

    const peta = petaLibur(kalender, rentang.mulai, batasAkhir);
    const tanggalList = [...peta.keys()].filter((t) => t <= batasAkhir).sort();

    if (tanggalList.length === 0) {
      return Response.json({ status: "skipped", reason: "Tidak ada tanggal libur lampau", tahun_ajaran: pengaturan?.[0]?.tahun_ajaran_aktif || null });
    }

    const rincian: any[] = [];
    let totalDibuat = 0;
    for (const tanggal of tanggalList) {
      try {
        const hasil = await prosesTanggal(svc, tanggal, peta.get(tanggal)!, siswaList);
        rincian.push(hasil);
        totalDibuat += hasil.dibuat;
      } catch (e: any) {
        rincian.push({ tanggal, error: e?.message || "Gagal menyimpan" });
      }
    }

    return Response.json({
      status: "ok",
      mode: "historis",
      tahun_ajaran: pengaturan?.[0]?.tahun_ajaran_aktif || null,
      rentang: { mulai: rentang.mulai, selesai: batasAkhir },
      jumlah_tanggal: tanggalList.length,
      total_dibuat: totalDibuat,
      rincian,
    });
  } catch (error: any) {
    return Response.json({ error: error?.message || "Terjadi kesalahan" }, { status: 500 });
  }
}