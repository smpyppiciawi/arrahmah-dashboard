import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { JENIS_HARIAN, teks, nilaiDari, norm, mirip, tingkatDariNama, ambilFilter, ambilSemua } from "../../shared/nilaiHarian.ts";

// Sinkronisasi kolom Nilai Harian antar rombel setingkat.
// Acuan = rombel awal (mis. 7A / 8A / 9A). Bila body.kelas_acuan_id dikirim (sinkron
// otomatis dari rombel tempat guru mengisi), rombel itulah acuannya, cakupan dipersempit
// ke tingkat + mapelnya, dan mode bawaannya "lengkap".
// Mode per tingkat:
//   "tambah"  (kelas 7) = hanya menambah kolom yang belum ada, nama & urutan lama dibiarkan.
//   "lengkap" (kelas 8) = menambah kolom yang belum ada, menyamakan nama & urutan dengan acuan.
//   "urutan"  (kelas 9) = hanya menyusun urutan agar sama dengan acuan, nama dibiarkan.
// Tidak pernah menghapus record Nilai maupun LabelNilaiHarian, dan tidak pernah
// mengubah angka nilai (nilai, nilai_asli, nilai_konversi tetap apa adanya).
// Label yang hanya "mirip" (ejaan beda) tidak digabung maupun diganti namanya:
// dibiarkan dan dilaporkan sebagai bahan tinjauan.
// terapkan=false (default) = pratinjau; terapkan=true = eksekusi.

const MODE_BAWAAN: Record<string, string> = { "7": "tambah", "8": "lengkap", "9": "urutan" };

export default async function (req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!["admin", "guru"].includes(teks(user.role))) return Response.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const terapkan = body?.terapkan === true;
    const semester = teks(body?.semester) || "Ganjil";
    const tahunAjaran = teks(body?.tahun_ajaran) || "2026/2027";
    let tingkatDiminta: string[] = Array.isArray(body?.tingkat) && body.tingkat.length
      ? body.tingkat.map((t: any) => teks(t))
      : ["7", "8", "9"];
    let mapelDiminta: string[] = Array.isArray(body?.mapel) && body.mapel.length
      ? body.mapel.map((m: any) => teks(m))
      : [];
    const modeOverride = body?.mode && typeof body.mode === "object" ? body.mode : {};
    const kelasAcuanId = teks(body?.kelas_acuan_id);
    const gantiNama = body?.ganti_nama && teks(body.ganti_nama.dari) && teks(body.ganti_nama.ke)
      ? { dari: teks(body.ganti_nama.dari), ke: teks(body.ganti_nama.ke) }
      : null;

    const svcNilai = base44.asServiceRole.entities.Nilai;
    const svcLabel = base44.asServiceRole.entities.LabelNilaiHarian;
    const svcKelas = base44.asServiceRole.entities.Kelas;

    const kelasAll = await ambilSemua(svcKelas);
    const kelasAcuan = kelasAcuanId ? kelasAll.find((k: any) => teks(k.id) === kelasAcuanId) : null;
    if (kelasAcuan) {
      const tingkatAcuan = teks(kelasAcuan.tingkat) || tingkatDariNama(teks(kelasAcuan.nama_kelas));
      if (tingkatAcuan) tingkatDiminta = [tingkatAcuan];
      if (mapelDiminta.length > 1) mapelDiminta = [mapelDiminta[0]];
    }
    const filterMapel = mapelDiminta.length === 1 ? { mapel: mapelDiminta[0] } : {};

    // Ganti nama label: rombel lain yang memakai ejaan lama PERSIS sama ikut diganti,
    // termasuk label pada nilai tersimpannya. Ejaan yang hanya mirip tidak disentuh.
    if (terapkan && gantiNama && gantiNama.dari !== gantiNama.ke) {
      const labelLama = await ambilFilter(svcLabel, {
        semester, tahun_ajaran: tahunAjaran, ...filterMapel, label: gantiNama.dari,
      });
      for (const l of labelLama) {
        const kelasLabel = teks(l.kelas_id);
        if (kelasAcuanId && kelasLabel === kelasAcuanId) continue;
        const sudahAda = await ambilFilter(svcLabel, {
          kelas_id: kelasLabel, mapel: teks(l.mapel), semester,
          tahun_ajaran: tahunAjaran, label: gantiNama.ke,
        });
        if (sudahAda.length) continue;
        await svcLabel.update(l.id, { label: gantiNama.ke });
        const dasar = {
          kelas_id: kelasLabel, mapel: teks(l.mapel),
          semester, tahun_ajaran: tahunAjaran,
        };
        await svcNilai.updateMany({ ...dasar, kompetensi_bab: gantiNama.dari }, { $set: { kompetensi_bab: gantiNama.ke, label: gantiNama.ke } });
        await svcNilai.updateMany({ ...dasar, label: gantiNama.dari }, { $set: { kompetensi_bab: gantiNama.ke, label: gantiNama.ke } });
      }
    }

    const [labelAll, nilaiAll] = await Promise.all([
      ambilFilter(svcLabel, { semester, tahun_ajaran: tahunAjaran, ...filterMapel }),
      ambilFilter(svcNilai, { semester, tahun_ajaran: tahunAjaran, ...filterMapel }),
    ]);

    const kelasMap = new Map<string, any>();
    kelasAll.forEach((k: any) => kelasMap.set(k.id, k));

    const nilaiHarian = nilaiAll.filter((r: any) =>
      JENIS_HARIAN.includes(teks(r.jenis_penilaian)) || teks(r.kategori) === "Nilai Harian");
    const nilaiBerangka = nilaiHarian.filter((r: any) => nilaiDari(r) !== null);

    const grup = new Map<string, {
      tingkat: string; mapel: string;
      rombel: Map<string, { kelas_id: string; nama_kelas: string; labels: any[]; labelNilai: Map<string, number> }>;
    }>();

    const pastikanRombel = (kelasId: string, mapel: string) => {
      const k = kelasMap.get(kelasId);
      const nama = teks(k?.nama_kelas) || teks(kelasId);
      const tingkat = teks(k?.tingkat) || tingkatDariNama(nama);
      if (!tingkatDiminta.includes(tingkat)) return null;
      if (mapelDiminta.length && !mapelDiminta.includes(mapel)) return null;
      const kunci = `${tingkat}|${mapel}`;
      let g = grup.get(kunci);
      if (!g) {
        g = { tingkat, mapel, rombel: new Map() };
        grup.set(kunci, g);
      }
      let r = g.rombel.get(kelasId);
      if (!r) {
        r = { kelas_id: kelasId, nama_kelas: nama, labels: [], labelNilai: new Map() };
        g.rombel.set(kelasId, r);
      }
      return r;
    };

    labelAll.forEach((l: any) => {
      const r = pastikanRombel(teks(l.kelas_id), teks(l.mapel));
      if (!r) return;
      r.labels.push(l);
    });

    nilaiBerangka.forEach((n: any) => {
      const r = pastikanRombel(teks(n.kelas_id), teks(n.mapel));
      if (!r) return;
      const label = teks(n.kompetensi_bab || n.label);
      if (!label) return;
      const waktu = new Date(n.created_date || 0).getTime();
      const lama = r.labelNilai.get(label);
      r.labelNilai.set(label, lama === undefined ? waktu : Math.min(lama, waktu));
    });

    // Rombel yang belum punya label maupun nilai sama sekali (mis. 7E–7F) tetap ikut
    // disinkronkan: setiap rombel pada tingkat yang sama dimasukkan ke semua kombinasi
    // tingkat + mapel yang ada, berapa pun jumlah rombel setingkatnya.
    const mapelPerTingkat = new Map<string, string[]>();
    grup.forEach((g) => {
      const daftar = mapelPerTingkat.get(g.tingkat) || [];
      if (!daftar.includes(g.mapel)) daftar.push(g.mapel);
      mapelPerTingkat.set(g.tingkat, daftar);
    });
    kelasAll.forEach((k: any) => {
      const nama = teks(k?.nama_kelas);
      const tingkat = teks(k?.tingkat) || tingkatDariNama(nama);
      const ta = teks(k?.tahun_ajaran);
      if (ta && ta !== tahunAjaran) return;
      const daftarMapel = mapelPerTingkat.get(tingkat);
      if (!daftarMapel) return;
      daftarMapel.forEach((m) => pastikanRombel(teks(k.id), m));
    });

    const rencanaBuat: any[] = [];
    const rencanaUrutan: any[] = [];
    const rencanaGantiNama: any[] = [];
    const tinjauan: any[] = [];
    const perKombinasi: any[] = [];

    const urut = (rows: any[]) => [...rows].sort((a, b) =>
      (Number(a.urutan) || 0) - (Number(b.urutan) || 0) || teks(a.label).localeCompare(teks(b.label)));

    [...grup.values()]
      .sort((a, b) => a.tingkat.localeCompare(b.tingkat) || a.mapel.localeCompare(b.mapel))
      .forEach((g) => {
        const mode = teks(modeOverride[g.tingkat])
          || (kelasAcuanId ? "lengkap" : MODE_BAWAAN[g.tingkat] || "tambah");
        const daftar = [...g.rombel.values()].sort((a, b) => a.nama_kelas.localeCompare(b.nama_kelas));
        if (daftar.length < 2) return;

        // Acuan: rombel tempat guru mengisi (bila sudah punya kolom), lalu rombel A,
        // lalu rombel pertama yang sudah punya kolom. Rombel yang belum punya kolom
        // ikut menerima struktur acuan sebagai kolom kosong.
        const acuan = daftar.find((r) => r.kelas_id === kelasAcuanId && r.labels.length > 0)
          || daftar.find((r) => r.nama_kelas === `${g.tingkat}A` && r.labels.length > 0)
          || daftar.find((r) => r.nama_kelas === `${g.tingkat}A`)
          || daftar.find((r) => r.labels.length > 0)
          || daftar[0];

        // Daftar acuan: label record (urut) + label dari nilai acuan yang belum punya record
        const acuanLabels = urut(acuan.labels).map((l: any) => ({ text: teks(l.label), urutan: Number(l.urutan) || 0 }));
        const teksAcuan = new Set(acuanLabels.map((l) => norm(l.text)));
        let urutanAkhir = acuanLabels.reduce((m, l) => Math.max(m, l.urutan), 0);
        const nilaiTanpaLabel: string[] = [];
        [...acuan.labelNilai.entries()]
          .sort((a, b) => a[1] - b[1])
          .forEach(([label]) => {
            if (teksAcuan.has(norm(label))) return;
            urutanAkhir += 1;
            acuanLabels.push({ text: label, urutan: urutanAkhir });
            teksAcuan.add(norm(label));
            nilaiTanpaLabel.push(label);
          });

        if (!acuanLabels.length) {
          tinjauan.push({
            tingkat: g.tingkat, mapel: g.mapel, rombel: acuan.nama_kelas,
            jenis: "Acuan belum punya kolom", contoh: "Tidak ada label untuk disalin.",
          });
          return;
        }
        if (nilaiTanpaLabel.length) {
          tinjauan.push({
            tingkat: g.tingkat, mapel: g.mapel, rombel: acuan.nama_kelas,
            jenis: "Acuan punya nilai tanpa record label",
            contoh: `${nilaiTanpaLabel.join(" / ")} — record label dibuat, diletakkan di urutan akhir.`,
          });
        }

        const ringkasRombel: any[] = [];
        let adaPerubahan = false;

        daftar.forEach((r) => {
          const labelAda = urut(r.labels);
          const adaByNorm = new Map<string, any>();
          labelAda.forEach((l: any) => {
            const k = norm(teks(l.label));
            if (!adaByNorm.has(k)) adaByNorm.set(k, l);
          });

          const dipakai = new Set<string>();
          const pasangan = new Map<number, any>();
          const fuzzy = new Set<number>();

          // Pass 1: cocok persis lebih dulu (aman untuk penggantian nama)
          acuanLabels.forEach((ref, i) => {
            const tepat = adaByNorm.get(norm(ref.text));
            if (!tepat || dipakai.has(tepat.id)) return;
            dipakai.add(tepat.id);
            pasangan.set(i, tepat);
          });
          // Pass 2: cocok perkiraan untuk sisa label
          acuanLabels.forEach((ref, i) => {
            if (pasangan.has(i)) return;
            const miripRec = labelAda.find((l: any) => !dipakai.has(l.id) && mirip(norm(teks(l.label)), norm(ref.text)));
            if (!miripRec) return;
            dipakai.add(miripRec.id);
            pasangan.set(i, miripRec);
            fuzzy.add(i);
          });

          const finalOrder: any[] = [];
          const dibuat: string[] = [];
          const diganti: string[] = [];
          const ambigu: string[] = [];

          acuanLabels.forEach((ref, i) => {
            const ada = pasangan.get(i);
            if (!ada) {
              // mode urutan tidak menambah kolom, kecuali rombel belum punya kolom sama sekali
              if (mode === "urutan" && labelAda.length > 0) return;
              finalOrder.push({ record: null, text: ref.text });
              dibuat.push(ref.text);
              return;
            }
            const teksLama = teks(ada.label);
            let teksBaru = teksLama;
            if (mode === "lengkap" && !fuzzy.has(i) && teksLama !== ref.text) {
              teksBaru = ref.text;
              diganti.push(`${teksLama} → ${ref.text}`);
              rencanaGantiNama.push({
                label_id: ada.id, kelas_id: r.kelas_id, nama_kelas: r.nama_kelas,
                mapel: g.mapel, semester, tahun_ajaran: tahunAjaran,
                dari: teksLama, ke: ref.text,
              });
            }
            if (fuzzy.has(i)) ambigu.push(`${teksLama} ≈ ${ref.text}`);
            finalOrder.push({ record: ada, text: teksBaru });
          });

          const semuaTepat = ambigu.length === 0;

          // Label rombel ini yang tidak punya pasangan di acuan: dipertahankan di urutan akhir
          labelAda.forEach((l: any) => {
            if (dipakai.has(l.id)) return;
            finalOrder.push({ record: l, text: teks(l.label) });
          });

          // Urutan 1..n hanya bila semua label rombel ini bisa dipasangkan dengan pasti
          const urutanSebelum = rencanaUrutan.length;
          if (mode !== "tambah" && semuaTepat) {
            finalOrder.forEach((item, i) => {
              const target = i + 1;
              if (item.record && (Number(item.record.urutan) || 0) !== target) {
                rencanaUrutan.push({ id: item.record.id, urutan: target });
              }
            });
          } else if (mode !== "tambah" && !semuaTepat) {
            tinjauan.push({
              tingkat: g.tingkat, mapel: g.mapel, rombel: r.nama_kelas,
              jenis: "Urutan tidak diubah (nama label beda ejaan)",
              contoh: ambigu.slice(0, 3).join(" • "),
            });
          }

          const urutanMulai = mode === "tambah"
            ? labelAda.reduce((m: number, l: any) => Math.max(m, Number(l.urutan) || 0), 0)
            : 0;
          finalOrder.forEach((item, i) => {
            if (item.record) return;
            const urutanBaru = mode === "tambah" ? urutanMulai + 1 + i : i + 1;
            rencanaBuat.push({
              tingkat: g.tingkat, kelas_id: r.kelas_id, nama_kelas: r.nama_kelas,
              mapel: g.mapel, semester, tahun_ajaran: tahunAjaran,
              label: item.text, urutan: urutanBaru,
              dibuat_oleh: `Sinkron label (${teks(user.full_name) || "admin"})`,
            });
          });

          const urutanDiubahRombel = rencanaUrutan.length - urutanSebelum;
          if (dibuat.length || diganti.length || urutanDiubahRombel) adaPerubahan = true;
          ringkasRombel.push({
            kelas: r.nama_kelas,
            jumlah_label: labelAda.length,
            label_baru: dibuat.length,
            label_diganti_nama: diganti.length,
            urutan_diubah: urutanDiubahRombel,
            contoh_baru: dibuat.slice(0, 4),
            contoh_ganti: diganti.slice(0, 4),
          });
        });

        perKombinasi.push({
          tingkat: g.tingkat, mapel: g.mapel, mode, acuan: acuan.nama_kelas,
          jumlah_kolom_acuan: acuanLabels.length,
          ada_perubahan: adaPerubahan,
          rombel: ringkasRombel,
        });
      });

    // ===== Eksekusi =====
    let dibuat = 0;
    let urutanDiubah = 0;
    let namaDiganti = 0;

    if (terapkan) {
      for (let i = 0; i < rencanaBuat.length; i += 200) {
        const potongan = rencanaBuat.slice(i, i + 200);
        await svcLabel.bulkCreate(potongan);
        dibuat += potongan.length;
      }
      for (let i = 0; i < rencanaUrutan.length; i += 400) {
        const potongan = rencanaUrutan.slice(i, i + 400).map((u: any) => ({ id: u.id, urutan: u.urutan }));
        await svcLabel.bulkUpdate(potongan);
        urutanDiubah += potongan.length;
      }
      for (const ganti of rencanaGantiNama) {
        await svcLabel.update(ganti.label_id, { label: ganti.ke });
        const dasar = {
          kelas_id: ganti.kelas_id, mapel: ganti.mapel,
          semester: ganti.semester, tahun_ajaran: ganti.tahun_ajaran,
        };
        await svcNilai.updateMany({ ...dasar, kompetensi_bab: ganti.dari }, { $set: { kompetensi_bab: ganti.ke, label: ganti.ke } });
        await svcNilai.updateMany({ ...dasar, label: ganti.dari }, { $set: { kompetensi_bab: ganti.ke, label: ganti.ke } });
        namaDiganti += 1;
      }
    }

    // ===== Verifikasi =====
    const [labelSesudah, nilaiSesudah] = terapkan
      ? await Promise.all([
        ambilFilter(svcLabel, { semester, tahun_ajaran: tahunAjaran, ...filterMapel }),
        ambilFilter(svcNilai, { semester, tahun_ajaran: tahunAjaran, ...filterMapel }),
      ])
      : [labelAll, nilaiAll];

    const nilaiBerangkaSesudah = nilaiSesudah.filter((r: any) =>
      (JENIS_HARIAN.includes(teks(r.jenis_penilaian)) || teks(r.kategori) === "Nilai Harian") && nilaiDari(r) !== null);

    return Response.json({
      mode: terapkan ? "terapkan" : "pratinjau",
      semester,
      tahun_ajaran: tahunAjaran,
      dijalankan_at: new Date().toISOString(),
      ringkasan: {
        kombinasi: perKombinasi.length,
        label_akan_dibuat: rencanaBuat.length,
        urutan_akan_diubah: rencanaUrutan.length,
        nama_akan_diganti: rencanaGantiNama.length,
        label_dibuat: dibuat,
        urutan_diubah: urutanDiubah,
        nama_diganti: namaDiganti,
      },
      verifikasi: {
        label_sebelum: labelAll.length,
        label_sesudah: labelSesudah.length,
        nilai_harian_berangka_sebelum: nilaiBerangka.length,
        nilai_harian_berangka_sesudah: nilaiBerangkaSesudah.length,
        nilai_utuh: nilaiBerangka.length === nilaiBerangkaSesudah.length,
      },
      per_kombinasi: body?.ringkas
        ? perKombinasi.map((k: any) => ({
          ...k,
          rombel: k.rombel.filter((r: any) => r.label_baru || r.label_diganti_nama || r.urutan_diubah),
        }))
        : perKombinasi,
      tinjauan,
    });
  } catch (error: any) {
    return Response.json({ error: error?.message || "Gagal menyinkronkan label" }, { status: 500 });
  }
}