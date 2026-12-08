import { createClientFromRequest } from "npm:@base44/sdk@0.8.44";

// Pemulihan Label Nilai Harian per rombel.
// Sumber kebenaran = record Nilai Harian yang SUDAH BERISI ANGKA pada tiap rombel.
// - Tidak menghapus dan tidak mengubah satu pun record Nilai (nilai sebelum maupun sesudah publikasi tetap utuh).
// - Tidak menggabungkan label berbeda ejaan antar rombel: ejaan tiap rombel dipertahankan apa adanya.
// - Hanya membuat record LabelNilaiHarian ber-kelas_id untuk label yang benar-benar punya nilai di rombel itu.
// terapkan=false (default) = hanya audit & pratinjau; terapkan=true = eksekusi (idempoten).

const JENIS_HARIAN = ["Harian", "Ulangan Harian", "Tugas", "Praktik"];
const HALAMAN = 1000;

async function ambilSemua(svc: any): Promise<any[]> {
  const hasil: any[] = [];
  let skip = 0;
  for (let i = 0; i < 200; i += 1) {
    const batch = await svc.list("id", HALAMAN, skip);
    if (!batch || batch.length === 0) break;
    hasil.push(...batch);
    if (batch.length < HALAMAN) break;
    skip += HALAMAN;
  }
  return hasil;
}

const teks = (v: any) => String(v ?? "").trim();
const angka = (v: any) => (typeof v === "number" && !Number.isNaN(v) ? v : null);
const nilaiDari = (r: any) => angka(r.nilai_asli) ?? angka(r.nilai);
const normalLabel = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    let user: any = null;
    try { user = await base44.auth.me(); } catch { user = null; }
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const terapkan = body?.terapkan === true;

    const svcNilai = base44.asServiceRole.entities.Nilai;
    const svcLabel = base44.asServiceRole.entities.LabelNilaiHarian;
    const svcKelas = base44.asServiceRole.entities.Kelas;

    const [nilaiMentah, labelAll, kelasAll] = await Promise.all([
      ambilSemua(svcNilai),
      ambilSemua(svcLabel),
      ambilSemua(svcKelas),
    ]);
    const nilaiAll = nilaiMentah.filter((r: any) =>
      JENIS_HARIAN.includes(teks(r.jenis_penilaian)) || teks(r.kategori) === "Nilai Harian");

    const kelasMap = new Map<string, any>();
    kelasAll.forEach((k: any) => kelasMap.set(k.id, k));
    const tingkatKelas = (kelasId: string) => {
      const k = kelasMap.get(kelasId);
      const dariField = teks(k?.tingkat);
      if (dariField) return dariField;
      return teks(k?.nama_kelas).replace(/[^0-9]/g, "");
    };

    // Label yang sudah tercatat per rombel (hanya yang punya kelas_id)
    const labelAda = new Set<string>();
    let labelLamaTanpaRombel = 0;
    labelAll.forEach((l: any) => {
      const kelasId = teks(l.kelas_id);
      if (!kelasId) { labelLamaTanpaRombel += 1; return; }
      labelAda.add([kelasId, teks(l.mapel), teks(l.semester), teks(l.tahun_ajaran), teks(l.label)].join("|"));
    });

    // Kelompokkan nilai berangka per rombel + mapel + semester + tahun ajaran
    const grup = new Map<string, {
      kelas_id: string; mapel: string; semester: string; tahun_ajaran: string;
      nilai: number; label: Map<string, number>;
    }>();
    const konflik = new Map<string, { jenis: string; jumlah: number; contoh: string[] }>();
    const catatKonflik = (jenis: string, contoh: string) => {
      const ada = konflik.get(jenis) || { jenis, jumlah: 0, contoh: [] };
      ada.jumlah += 1;
      if (ada.contoh.length < 3) ada.contoh.push(contoh);
      konflik.set(jenis, ada);
    };

    let nilaiDipertahankan = 0;

    for (const r of nilaiAll) {
      const skor = nilaiDari(r);
      if (skor === null) continue;
      nilaiDipertahankan += 1;

      const kelasId = teks(r.kelas_id);
      const mapel = teks(r.mapel);
      const semester = teks(r.semester);
      const tahun = teks(r.tahun_ajaran);
      const label = teks(r.kompetensi_bab || r.label);

      if (!kelasId) { catatKonflik("Nilai tanpa kelas", `${teks(r.nama_siswa) || r.id} • ${mapel || "mapel kosong"}`); continue; }
      if (!mapel || !semester || !tahun) { catatKonflik("Nilai tanpa mapel/semester/tahun ajaran", `${teks(r.nama_siswa) || r.id} • ${mapel || "-"}`); continue; }
      if (!label) { catatKonflik("Nilai tanpa teks label", `${teks(r.nama_siswa) || r.id} • ${mapel}`); continue; }

      const kunci = [kelasId, mapel, semester, tahun].join("|");
      let g = grup.get(kunci);
      if (!g) {
        g = { kelas_id: kelasId, mapel, semester, tahun_ajaran: tahun, nilai: 0, label: new Map() };
        grup.set(kunci, g);
      }
      g.nilai += 1;
      const waktu = new Date(r.created_date || 0).getTime();
      const lama = g.label.get(label);
      g.label.set(label, lama === undefined ? waktu : Math.min(lama, waktu));
    }

    // Deteksi label serupa dalam satu rombel (dibiarkan terpisah, hanya dilaporkan)
    const serupa = new Map<string, Set<string>>();
    grup.forEach((g) => {
      const kunciGrup = [g.kelas_id, g.mapel, g.semester, g.tahun_ajaran].join("|");
      g.label.forEach((_w, teksLabel) => {
        const k = `${kunciGrup}|${normalLabel(teksLabel)}`;
        const set = serupa.get(k) || new Set<string>();
        set.add(teksLabel);
        serupa.set(k, set);
      });
    });
    let serupaJumlah = 0;
    const serupaContoh: string[] = [];
    serupa.forEach((set, k) => {
      if (set.size < 2) return;
      serupaJumlah += 1;
      if (serupaContoh.length < 3) {
        const nama = kelasMap.get(k.split("|")[0])?.nama_kelas || k.split("|")[0];
        serupaContoh.push(`${nama}: ${[...set].join(" / ")}`);
      }
    });
    if (serupaJumlah > 0) {
      konflik.set("Label serupa (dibiarkan terpisah)", {
        jenis: "Label serupa (dibiarkan terpisah)", jumlah: serupaJumlah, contoh: serupaContoh,
      });
    }

    // Susun rencana: satu label per rombel, urut sesuai nilai terlama
    const rencana: any[] = [];
    const perKombinasi: any[] = [];
    let labelSudahAda = 0;

    [...grup.entries()]
      .sort((a, b) => {
        const na = teks(kelasMap.get(a[1].kelas_id)?.nama_kelas);
        const nb = teks(kelasMap.get(b[1].kelas_id)?.nama_kelas);
        if (na !== nb) return na.localeCompare(nb);
        return a[1].mapel.localeCompare(b[1].mapel);
      })
      .forEach(([_kunci, g]) => {
        const daftar = [...g.label.entries()].sort((a, b) => (a[1] - b[1]) || a[0].localeCompare(b[0]));
        const namaKelas = teks(kelasMap.get(g.kelas_id)?.nama_kelas) || g.kelas_id;
        const tingkat = tingkatKelas(g.kelas_id);
        const baru: string[] = [];
        daftar.forEach(([teksLabel], i) => {
          const kunciLabel = [g.kelas_id, g.mapel, g.semester, g.tahun_ajaran, teksLabel].join("|");
          if (labelAda.has(kunciLabel)) { labelSudahAda += 1; return; }
          baru.push(teksLabel);
          rencana.push({
            tingkat,
            kelas_id: g.kelas_id,
            nama_kelas: namaKelas,
            mapel: g.mapel,
            semester: g.semester,
            tahun_ajaran: g.tahun_ajaran,
            label: teksLabel,
            urutan: i + 1,
            dibuat_oleh: `Pemulihan label (${teks(user.full_name) || "admin"})`,
          });
        });
        perKombinasi.push({
          kelas: namaKelas,
          mapel: g.mapel,
          semester: g.semester,
          tahun_ajaran: g.tahun_ajaran,
          jumlah_nilai: g.nilai,
          jumlah_label: daftar.length,
          label_baru: baru.length,
          label: daftar.map((d) => d[0]),
        });
      });

    let labelDibuat = 0;
    if (terapkan && rencana.length > 0) {
      for (let i = 0; i < rencana.length; i += 200) {
        const potongan = rencana.slice(i, i + 200);
        await svcLabel.bulkCreate(potongan);
        labelDibuat += potongan.length;
      }
    }

    const ringkasKonflik = [...konflik.values()].map((k) => ({
      jenis: k.jenis, jumlah: k.jumlah, contoh: k.contoh.join(" • "),
    }));
    const rombelTerdampak = new Set([...grup.values()].map((g) => g.kelas_id)).size;

    if (terapkan) {
      await base44.asServiceRole.entities.LogPemulihanLabel.create({
        dijalankan_at: new Date().toISOString(),
        dijalankan_oleh: teks(user.full_name) || teks(user.email) || "admin",
        total_nilai: nilaiDipertahankan,
        label_dibuat: labelDibuat,
        rombel_terdampak: rombelTerdampak,
        kombinasi: perKombinasi.length,
        ringkasan: perKombinasi,
        konflik: ringkasKonflik,
      });
    }

    return Response.json({
      mode: terapkan ? "terapkan" : "pratinjau",
      dijalankan_at: new Date().toISOString(),
      total_nilai_harian: nilaiAll.length,
      nilai_dipertahankan: nilaiDipertahankan,
      rombel_terdampak: rombelTerdampak,
      kombinasi: perKombinasi.length,
      label_sudah_ada: labelSudahAda,
      label_akan_dibuat: rencana.length,
      label_dibuat: labelDibuat,
      label_lama_tanpa_rombel: labelLamaTanpaRombel,
      konflik: ringkasKonflik,
      per_kombinasi: perKombinasi.slice(0, 40),
    });
  } catch (error: any) {
    return Response.json({ error: error?.message || "Gagal memulihkan label" }, { status: 500 });
  }
}