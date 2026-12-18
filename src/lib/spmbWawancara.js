// Kuesioner wawancara SPMB — pertanyaan, kelompok, dan pemetaan ke interview_answers.
// Disimpan sebagai array interview_answers: [{ no: 'q1', jawaban: '...' }]

const ORANG_TUA = ['Orang Tua Kandung', 'Orang Tua Sambung', 'Kakek/Nenek/Kerabat Dekat', 'Orang Tua Asuh/Angkat'];
const YA_TIDAK_KADANG = ['Ya', 'Tidak', 'Kadang-kadang'];

export const WAWANCARA_QUESTIONS = {
  q_alamat: {
    label: 'Alamat siswa sesuai formulir pendaftaran?',
    type: 'choice',
    options: ['Sesuai', 'Tidak Sesuai'],
    info: 'alamat',
  },
  q_alamat_real: {
    label: 'Alamat domisili sebenarnya',
    type: 'textarea',
    placeholder: 'Tulis alamat domisili/real siswa...',
    showIf: { no: 'q_alamat', value: 'Tidak Sesuai' },
  },
  q25: { label: 'Tinggal dengan siapa?', type: 'choice', options: ORANG_TUA },
  q26: { label: 'Pengasuh utama siswa?', type: 'choice', options: ORANG_TUA },
  q_pekerjaan_ayah: { label: 'Pekerjaan Ayah', type: 'text', placeholder: 'Sesuaikan dengan keadaan sebenarnya...', info: 'form:father_job' },
  q_pekerjaan_ibu: { label: 'Pekerjaan Ibu', type: 'text', placeholder: 'Sesuaikan dengan keadaan sebenarnya...', info: 'form:mother_job' },
  q_penghasilan_ayah: { label: 'Penghasilan Ayah', type: 'text', placeholder: 'Sesuaikan dengan keadaan sebenarnya...', info: 'form:father_income' },
  q_penghasilan_ibu: { label: 'Penghasilan Ibu', type: 'text', placeholder: 'Sesuaikan dengan keadaan sebenarnya...', info: 'form:mother_income' },
  q1: { label: 'Melalui siapa dan dari mana orangtua/wali mengetahui sekolah kami?', type: 'textarea', placeholder: 'Contoh: Dari tetangga, brosur, media sosial...' },
  q2: { label: 'Apa alasan utama memilih sekolah ini?', type: 'textarea', placeholder: 'Jelaskan alasan memilih sekolah ini...' },
  q10: { label: 'Apakah siswa memiliki prestasi akademik/non akademik?', type: 'textarea', placeholder: 'Contoh: Juara kelas, lomba sains, dsb...' },
  q3: { label: 'Apakah Bapak/Ibu dapat membaca Al-Quran?', type: 'choice', options: YA_TIDAK_KADANG },
  q6: { label: 'Apakah siswa mengaji di rumah?', type: 'choice', options: YA_TIDAK_KADANG },
  q7: { label: 'Bagaimana kebiasaan siswa dalam belajar di rumah?', type: 'textarea', placeholder: 'Contoh: Belajar rutin, perlu diingatkan, dsb...' },
  q8: { label: 'Mata pelajaran yang disukai siswa', type: 'text', placeholder: 'Contoh: Matematika, IPA...' },
  q9: { label: 'Mata pelajaran yang tidak disukai siswa', type: 'text', placeholder: 'Contoh: Bahasa Inggris...' },
  q27: { label: 'Riwayat penyakit siswa?', type: 'choice', options: ['Tidak', 'Ada'] },
  q27_detail: { label: 'Sebutkan riwayat penyakit siswa', type: 'text', placeholder: 'Contoh: Asma, maag...', showIf: { no: 'q27', value: 'Ada' } },
  q11: { label: 'Apakah siswa memiliki alergi?', type: 'choice', options: ['Tidak ada', 'Ada'] },
  q11_detail: { label: 'Sebutkan alergi siswa', type: 'text', placeholder: 'Contoh: Seafood, debu...', showIf: { no: 'q11', value: 'Ada' } },
  q12: { label: 'Keinginan siswa apakah selalu dipenuhi?', type: 'choice', options: ['Selalu dipenuhi', 'Kadang dipenuhi', 'Jarang dipenuhi', 'Tidak dipenuhi'] },
  q13: { label: 'Reaksi anak jika tidak dituruti keinginannya?', type: 'textarea', placeholder: 'Contoh: Diam, menangis, marah, menerima...' },
  q14: { label: 'Tingkat kemandirian siswa dalam aktivitas harian?', type: 'textarea', placeholder: 'Contoh: Mandiri, perlu bantuan, dsb...' },
  q15: { label: 'Sikap siswa bertemu orang/lingkungan baru?', type: 'textarea', placeholder: 'Contoh: Mudah bergaul, pemalu, dsb...' },
  q16: { label: 'Uang saku/jajan siswa dalam sehari?', type: 'text', placeholder: 'Contoh: Rp 10.000 / Rp 20.000...' },
  q17: { label: 'Apakah siswa memiliki HP pribadi?', type: 'choice', options: ['Ya', 'Tidak'] },
  q18: { label: 'Seberapa sering HP siswa diperiksa orangtua?', type: 'choice', options: ['Setiap hari', 'Seminggu sekali', 'Jarang', 'Tidak pernah'] },
  q19: { label: 'Orangtua memantau pergaulan siswa di rumah & luar sekolah?', type: 'choice', options: YA_TIDAK_KADANG },
  q20: { label: 'Orangtua memiliki batasan waktu bermain?', type: 'choice', options: YA_TIDAK_KADANG },
  q4: { label: 'Apakah Bapak/Ibu merokok?', type: 'choice', options: ['Ya', 'Tidak'] },
  q5: { label: 'Apakah siswa merokok/vape diketahui orangtua?', type: 'choice', options: ['Ya', 'Tidak'] },
  q21: { label: 'Orangtua mengizinkan siswa ikuti kegiatan keagamaan (Duha, Tahajud, Bukber, Sahur, Giat Sosial)?', type: 'bool' },
  q22: { label: 'Orangtua bersedia siswa mengikuti tata tertib sekolah?', type: 'bool' },
  q23: { label: 'Orangtua bersedia memenuhi panggilan sekolah jika ada masalah?', type: 'bool' },
  q24: { label: 'Orangtua menerima jika siswa mendapat improvement/point perbaikan sikap?', type: 'bool' },
};

export const WAWANCARA_SECTIONS = [
  {
    key: 'latar',
    title: 'Latar Belakang',
    icon: 'clipboard',
    fields: [
      'q_alamat', 'q_alamat_real', 'q25', 'q26',
      'q_pekerjaan_ayah', 'q_pekerjaan_ibu', 'q_penghasilan_ayah', 'q_penghasilan_ibu',
      'q1', 'q2', 'q10',
    ],
  },
  { key: 'kebiasaan', title: 'Kebiasaan & Agama', icon: 'users', fields: ['q3', 'q6', 'q7', 'q8', 'q9', 'q27', 'q27_detail', 'q11', 'q11_detail'] },
  { key: 'perilaku', title: 'Perilaku & Gawai', icon: 'smartphone', fields: ['q12', 'q13', 'q14', 'q15', 'q16', 'q17', 'q18', 'q19', 'q20'] },
  { key: 'komitmen', title: 'Komitmen', icon: 'heart', fields: ['q4', 'q5', 'q21', 'q22', 'q23', 'q24'] },
];

export const WAWANCARA_BOOL = ['q21', 'q22', 'q23', 'q24'];

// Semua kode pertanyaan berurutan (untuk ekspor/detail)
export const WAWANCARA_ORDER = WAWANCARA_SECTIONS.flatMap((s) => s.fields);

// Catatan khusus per segmen — berdiri sendiri di setiap tab pertanyaan
export const noteKey = (sectionKey) => `note_${sectionKey}`;
export const WAWANCARA_NOTES = WAWANCARA_SECTIONS.map((s) => noteKey(s.key));

export function isVisible(no, map) {
  const q = WAWANCARA_QUESTIONS[no];
  if (!q || !q.showIf) return true;
  return String(map?.[q.showIf.no] ?? '') === q.showIf.value;
}

// Kelengkapan dihitung dari pertanyaan yang benar-benar tampil
export function hitungKelengkapan(map) {
  const daftar = WAWANCARA_ORDER.filter((no) => isVisible(no, map));
  const terisi = daftar.filter((no) => String(map?.[no] ?? '').trim() !== '');
  return {
    isi: terisi.length,
    total: daftar.length,
    persen: daftar.length ? Math.round((terisi.length / daftar.length) * 100) : 0,
  };
}

// Alamat pendaftar sesuai formulir — pembanding pada pertanyaan wawancara
export function alamatPendaftar(d) {
  if (!d) return '-';
  const bagian = [
    d.address,
    d.rt && `RT ${d.rt}`,
    d.rw && `RW ${d.rw}`,
    d.village,
    d.district,
    d.city,
    d.province,
    d.postal_code,
  ].filter((v) => v && String(v).trim() !== '');
  return bagian.length ? bagian.join(', ') : '-';
}

// Isi awal pekerjaan & penghasilan dari data formulir (pewawancara tetap bisa mengubah)
export function seedJawaban(map, pendaftar) {
  const next = { ...map };
  const isi = (no, nilai) => {
    if (!String(next[no] ?? '').trim() && String(nilai ?? '').trim()) next[no] = String(nilai);
  };
  isi('q_pekerjaan_ayah', pendaftar?.father_job);
  isi('q_pekerjaan_ibu', pendaftar?.mother_job);
  isi('q_penghasilan_ayah', pendaftar?.father_income);
  isi('q_penghasilan_ibu', pendaftar?.mother_income);
  return next;
}

export function answersToMap(list) {
  const map = {};
  (list || []).forEach((a) => { if (a && a.no) map[a.no] = a.jawaban ?? ''; });
  return map;
}

export function mapToAnswers(map) {
  return [...WAWANCARA_ORDER, ...WAWANCARA_NOTES]
    .filter((no) => map[no] !== undefined && map[no] !== null && String(map[no]).trim() !== '')
    .map((no) => ({ no, jawaban: String(map[no]) }));
}