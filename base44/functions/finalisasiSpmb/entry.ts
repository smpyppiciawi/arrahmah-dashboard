import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { str } from '../../shared/rekonsiliasiCore.ts';
import { snapIdentitas } from '../../shared/riwayatIdentitas.ts';
import { bacaGerbangFinalisasi, cekKelayakanFinalisasi, pastikanTagihanSpmb, statusTagihanSpmb } from '../../shared/spmbIntegrasi.ts';

const ROLES = ['admin', 'tu', 'kepsek', 'bendahara'];
const asArray = (res) => (Array.isArray(res) ? res : (res?.items || []));

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!ROLES.includes(user.role)) {
      return Response.json(
        { error: 'Akses ditolak. Finalisasi SPMB hanya untuk Admin, Tata Usaha, Kepala Sekolah, atau Bendahara.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const pendaftarId = str(body.pendaftar_id);
    const kelasId = str(body.kelas_id);
    if (!pendaftarId || !kelasId) {
      return Response.json({ error: 'Pendaftar dan kelas tujuan wajib dipilih.' }, { status: 400 });
    }

    const svc = base44.asServiceRole;

    const pendaftar = await svc.entities.SiswaSPMB
      .get(pendaftarId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!pendaftar) return Response.json({ error: 'Pendaftar tidak ditemukan.' }, { status: 404 });

    // --- Gerbang tahun ajaran (divalidasi di server, bukan hanya di layar) ---
    const gerbang = await bacaGerbangFinalisasi(svc);
    const kelayakan = cekKelayakanFinalisasi(pendaftar, gerbang);
    if (!kelayakan.boleh) {
      return Response.json({ error: kelayakan.alasan, kode: kelayakan.kode, gerbang }, { status: 400 });
    }
    const taTujuan = str(pendaftar.tahun_ajaran);

    const kelas = await svc.entities.Kelas
      .get(kelasId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!kelas) return Response.json({ error: 'Kelas tujuan tidak ditemukan.' }, { status: 404 });
    if (str(kelas.tahun_ajaran) && str(kelas.tahun_ajaran) !== taTujuan) {
      return Response.json(
        { error: `Kelas ${str(kelas.nama_kelas)} bukan untuk tahun ajaran ${taTujuan}.`, kode: 'KELAS_TIDAK_COCOK' },
        { status: 400 }
      );
    }

    // --- Idempoten: pendaftar sudah finalisasi ---
    if (pendaftar.finalized && str(pendaftar.siswa_id)) {
      const siswaAda = await svc.entities.Siswa
        .get(str(pendaftar.siswa_id))
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (siswaAda) {
        const { tagihan, alasan } = await pastikanTagihanSpmb(svc, pendaftar, siswaAda, taTujuan);
        if (tagihan && !str(pendaftar.tagihan_biaya_khusus_id)) {
          await svc.entities.SiswaSPMB.update(pendaftar.id, { tagihan_biaya_khusus_id: tagihan.id });
        }
        return Response.json({
          success: true,
          sudah_finalisasi: true,
          siswa_id: siswaAda.id,
          tagihan_id: tagihan ? tagihan.id : '',
          status_bayar: statusTagihanSpmb(tagihan),
          peringatan: alasan,
        });
      }
    }

    const uid = str(pendaftar.uid) || crypto.randomUUID();
    const now = new Date().toISOString();

    // --- Idempoten: siswa dengan UID sama sudah ada (update SiswaSPMB sebelumnya gagal) ---
    let siswa = null;
    if (str(pendaftar.uid)) {
      const cocok = asArray(await svc.entities.Siswa.filter({ uid: str(pendaftar.uid) }, undefined, 1));
      siswa = cocok[0] || null;
    }

    let siswaBaruDibuat = false;
    if (siswa) {
      await svc.entities.Siswa.update(siswa.id, {
        kelas_id: kelas.id,
        nama_kelas: str(kelas.nama_kelas),
        status: 'Aktif',
        registrasi: 'Siswa Baru',
      });
      siswa = { ...siswa, kelas_id: kelas.id, nama_kelas: str(kelas.nama_kelas), status: 'Aktif' };
    } else {
      const kontak = [];
      if (pendaftar.father_phone) kontak.push({ no_telp: str(pendaftar.father_phone), hubungan: 'Ayah' });
      if (pendaftar.mother_phone) kontak.push({ no_telp: str(pendaftar.mother_phone), hubungan: 'Ibu' });
      if (pendaftar.guardian_phone) kontak.push({ no_telp: str(pendaftar.guardian_phone), hubungan: 'Wali' });

      siswa = await svc.entities.Siswa.create({
        uid,
        nis: '',
        nama: str(pendaftar.nama),
        nisn: str(pendaftar.nisn),
        nik: str(pendaftar.nik),
        jenis_kelamin: str(pendaftar.gender) || undefined,
        tempat_lahir: str(pendaftar.birth_place),
        tanggal_lahir: str(pendaftar.birth_date),
        agama: str(pendaftar.religion) || 'Islam',
        alamat: str(pendaftar.address),
        rt: str(pendaftar.rt),
        rw: str(pendaftar.rw),
        kelurahan: str(pendaftar.village),
        kecamatan: str(pendaftar.district),
        kelas_id: kelas.id,
        nama_kelas: str(kelas.nama_kelas),
        registrasi: 'Siswa Baru',
        status: 'Aktif',
        nama_ayah_kandung: str(pendaftar.father_name),
        nama_ibu_kandung: str(pendaftar.mother_name),
        nama_wali: str(pendaftar.guardian_name),
        kontak_list: kontak,
      });
      siswaBaruDibuat = true;

      await svc.entities.RiwayatIdentitas.create({
        ...snapIdentitas('Siswa', siswa),
        event: 'Masuk',
        tanggal_event: now.slice(0, 10),
        tahun_ajaran: taTujuan,
        detail: `Finalisasi pendaftar SPMB ${str(pendaftar.reg_number)} menjadi siswa aktif`,
        snapshot: { nama_kelas: str(kelas.nama_kelas), status: 'Aktif', reg_number: str(pendaftar.reg_number) },
        sumber: 'Finalisasi SPMB',
      });
    }

    // --- Tautkan transaksi SPMB terdahulu ke siswa (idempoten) ---
    const pids = (pendaftar.pembayaran || []).map((p) => str(p.payment_id)).filter(Boolean);
    if (pids.length > 0) {
      const keu = asArray(await svc.entities.Keuangan.filter({ ref_payment_id: { $in: pids } }, undefined, 500));
      for (const k of keu) {
        if (str(k.siswa_id)) continue;
        await svc.entities.Keuangan.update(k.id, {
          siswa_id: siswa.id,
          siswa_uid: uid,
          nis: str(siswa.nis),
          nama_siswa: str(siswa.nama),
          kelas: str(kelas.nama_kelas),
          spmb_uid: uid,
          spmb_reg_number: str(pendaftar.reg_number),
          spmb_tahun_ajaran: taTujuan,
        });
      }
    }

    // --- Kewajiban (tagihan) PPDB siswa aktif dari snapshot tarif ---
    const { tagihan, alasan } = await pastikanTagihanSpmb(svc, { ...pendaftar, uid }, siswa, taTujuan);

    await svc.entities.SiswaSPMB.update(pendaftar.id, {
      uid,
      siswa_id: siswa.id,
      tagihan_biaya_khusus_id: tagihan ? tagihan.id : '',
      finalized: true,
      finalized_at: now,
      spmb_updated_at: now,
    });

    return Response.json({
      success: true,
      sudah_finalisasi: false,
      siswa_id: siswa.id,
      siswa_baru: siswaBaruDibuat,
      tagihan_id: tagihan ? tagihan.id : '',
      status_bayar: statusTagihanSpmb(tagihan),
      tahun_ajaran: taTujuan,
      tahun_kas: gerbang.tahun_ajaran_aktif,
      peringatan: alasan,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}