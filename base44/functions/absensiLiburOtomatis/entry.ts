import { createClientFromRequest } from "npm:@base44/sdk@0.8.44";

const LIBUR_KATEGORI = ["Hari Libur Nasional", "Libur Sekolah"];

// Tanggal hari ini dalam zona Asia/Jakarta (UTC+7) -> "YYYY-MM-DD"
function jakartaTodayStr() {
  const now = new Date();
  const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return jakarta.toISOString().slice(0, 10);
}

function dayOfWeek(dateStr: string) {
  return new Date(dateStr + "T00:00:00Z").getUTCDay(); // 0=Minggu .. 6=Sabtu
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

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const todayStr: string = body?.tanggal || jakartaTodayStr();
    const dow = dayOfWeek(todayStr);

    // Sabtu & Minggu bukan hari sekolah — tidak diproses (konsisten dengan layar Absensi)
    if (dow === 0 || dow === 6) {
      return Response.json({ status: "skipped", reason: "Akhir pekan", tanggal: todayStr });
    }

    const svc = base44.asServiceRole;

    // Cari libur yang berlaku hari ini
    const kalender = asArray(await svc.entities.KalenderAkademik.list("-tanggal_mulai", 2000));
    const libur = kalender.find((k: any) => {
      if (!LIBUR_KATEGORI.includes(k.kategori)) return false;
      if (!k.tanggal_mulai) return false;
      const selesai = k.tanggal_selesai || k.tanggal_mulai;
      return todayStr >= k.tanggal_mulai && todayStr <= selesai;
    });

    if (!libur) {
      return Response.json({ status: "skipped", reason: "Bukan hari libur", tanggal: todayStr });
    }

    const keteranganLibur = libur.judul || "Hari Libur";

    // Siswa aktif seluruh kelas
    const siswaList = asArray(await svc.entities.Siswa.filter({ status: "Aktif" }, undefined, 5000));
    if (siswaList.length === 0) {
      return Response.json({ status: "no_students", tanggal: todayStr, libur: keteranganLibur });
    }

    // Absensi yang sudah ada pada tanggal ini (jenis Kehadiran) — jangan ditimpa/digandakan
    const existing = asArray(await svc.entities.Absensi.filter({ tanggal: todayStr }, undefined, 5000));
    const sudahAda = new Set(
      existing
        .filter((a: any) => a.jenis_absensi !== "Jumat")
        .map((a: any) => a.siswa_id)
    );

    const toCreate = siswaList
      .filter((s: any) => s.id && !sudahAda.has(s.id))
      .map((s: any) => ({
        tanggal: todayStr,
        siswa_id: s.id,
        nis: s.nis || "",
        nama_siswa: s.nama || "",
        kelas_id: s.kelas_id || "",
        nama_kelas: s.nama_kelas || "",
        status: "Libur",
        jenis_absensi: "Kehadiran",
        metode: "Manual",
        keterangan: keteranganLibur,
      }));

    let dibuat = 0;
    for (const batch of chunk(toCreate, 200)) {
      try {
        await svc.entities.Absensi.bulkCreate(batch);
        dibuat += batch.length;
      } catch (e: any) {
        // hentikan bila gagal — sisa akan diproses ulang pada pengecekan berikutnya (idempoten)
        return Response.json({
          status: "partial",
          tanggal: todayStr,
          libur: keteranganLibur,
          total_siswa: siswaList.length,
          sudah_tercatat: sudahAda.size,
          dibuat,
          error: e?.message || "Gagal menyimpan sebagian absensi",
        }, { status: 500 });
      }
    }

    return Response.json({
      status: "ok",
      tanggal: todayStr,
      libur: keteranganLibur,
      total_siswa: siswaList.length,
      sudah_tercatat: sudahAda.size,
      dibuat,
    });
  } catch (error: any) {
    return Response.json({ error: error?.message || "Terjadi kesalahan" }, { status: 500 });
  }
}