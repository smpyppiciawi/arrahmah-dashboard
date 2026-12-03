import { useCallback, useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { answersToMap, mapToAnswers, seedJawaban } from '@/lib/spmbWawancara';

// Sesi wawancara realtime: klaim sesi, heartbeat, simpan otomatis, dan penyelesaian.
const HEARTBEAT_MS = 25000;
const STALE_MS = 90000;
const AUTOSAVE_MS = 900;

export const hariIni = () => new Date().toISOString().slice(0, 10);

// Sesi dianggap masih hidup bila heartbeat pemegangnya belum kedaluwarsa
export const sesiAktif = (rec) =>
  rec?.interview_state === 'proses' &&
  !!rec?.interview_lock_by_id &&
  !!rec?.interview_lock_at &&
  Date.now() - new Date(rec.interview_lock_at).getTime() < STALE_MS;

// Selesai bila ditandai pada alur baru, atau sudah punya hasil final dari alur lama
export const wawancaraSelesai = (rec) =>
  rec?.interview_state === 'selesai' || ['lulus', 'tidak_lulus'].includes(rec?.interview_status);

export default function useWawancaraSession({ id, user, pewawancara }) {
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState('loading'); // loading | edit | locked | selesai | notfound
  const [record, setRecord] = useState(null);
  const [holder, setHolder] = useState('');
  const [answers, setAnswers] = useState({});
  const [tanggal, setTanggalState] = useState('');
  const [menyimpan, setMenyimpan] = useState(false);
  const [tersimpanAt, setTersimpanAt] = useState(null);

  const answersRef = useRef({});
  const tanggalRef = useRef('');
  const modeRef = useRef('loading');
  const debounceRef = useRef(null);

  const gantiMode = useCallback((m) => {
    modeRef.current = m;
    setMode(m);
  }, []);

  // Simpan draf (jawaban + identitas sesi). diam = tanpa indikator "menyimpan".
  const simpan = useCallback(async (diam = true) => {
    if (!id || !user?.id || modeRef.current !== 'edit') return false;
    if (!diam) setMenyimpan(true);
    try {
      const rec = await base44.entities.SiswaSPMB.get(id);
      if (rec.interview_state === 'selesai') { gantiMode('selesai'); return false; }
      if (rec.interview_lock_by_id && rec.interview_lock_by_id !== user.id && sesiAktif(rec)) {
        setHolder(rec.interview_lock_nama || 'Pewawancara lain');
        gantiMode('locked');
        return false;
      }
      await base44.entities.SiswaSPMB.update(id, {
        interview_answers: mapToAnswers(answersRef.current),
        interview_date: tanggalRef.current || hariIni(),
        interview_officer: pewawancara || user.full_name || '',
        interview_state: 'proses',
        interview_lock_by_id: user.id,
        interview_lock_nama: pewawancara || user.full_name || '',
        interview_lock_at: new Date().toISOString(),
      });
      setTersimpanAt(new Date().toISOString());
      return true;
    } finally {
      if (!diam) setMenyimpan(false);
    }
  }, [id, user?.id, user?.full_name, pewawancara, gantiMode]);

  // Muat data + klaim sesi
  useEffect(() => {
    let aktif = true;
    if (!id || !user?.id) return;
    (async () => {
      setLoading(true);
      let rec = null;
      try { rec = await base44.entities.SiswaSPMB.get(id); } catch { rec = null; }
      if (!aktif) return;
      if (!rec) { gantiMode('notfound'); setLoading(false); return; }

      setRecord(rec);
      // Pekerjaan & penghasilan orang tua diawali dari data formulir, lalu bisa diubah
      const map = seedJawaban(answersToMap(rec.interview_answers), rec);
      answersRef.current = map;
      setAnswers(map);
      tanggalRef.current = rec.interview_date || hariIni();
      setTanggalState(tanggalRef.current);

      if (rec.interview_state === 'selesai') { gantiMode('selesai'); setLoading(false); return; }

      if (rec.interview_lock_by_id && rec.interview_lock_by_id !== user.id && sesiAktif(rec)) {
        setHolder(rec.interview_lock_nama || 'Pewawancara lain');
        gantiMode('locked');
        setLoading(false);
        return;
      }

      const now = new Date().toISOString();
      await base44.entities.SiswaSPMB.update(id, {
        interview_state: 'proses',
        interview_lock_by_id: user.id,
        interview_lock_nama: pewawancara || user.full_name || '',
        interview_lock_at: now,
      });

      // Pastikan klaim tidak kalah balapan dengan pewawancara lain
      const cek = await base44.entities.SiswaSPMB.get(id);
      if (!aktif) return;
      if (cek.interview_lock_by_id && cek.interview_lock_by_id !== user.id) {
        setHolder(cek.interview_lock_nama || 'Pewawancara lain');
        gantiMode('locked');
      } else {
        setRecord(cek);
        gantiMode('edit');
      }
      setLoading(false);
    })();
    return () => { aktif = false; };
  }, [id, user?.id, user?.full_name, pewawancara, gantiMode]);

  // Heartbeat agar sesi tidak kedaluwarsa selama halaman dibuka
  useEffect(() => {
    if (mode !== 'edit') return;
    const t = setInterval(() => { simpan(true); }, HEARTBEAT_MS);
    return () => clearInterval(t);
  }, [mode, simpan]);

  // Realtime: hentikan pengisian bila sesi diambil alih pewawancara lain
  useEffect(() => {
    if (!id) return;
    const unsub = base44.entities.SiswaSPMB.subscribe((event) => {
      const rec = event?.data;
      if (!rec || rec.id !== id) return;
      if (modeRef.current !== 'edit') return;
      if (rec.interview_lock_by_id && rec.interview_lock_by_id !== user?.id && sesiAktif(rec)) {
        setHolder(rec.interview_lock_nama || 'Pewawancara lain');
        gantiMode('locked');
      }
    });
    return () => { if (typeof unsub === 'function') unsub(); };
  }, [id, user?.id, gantiMode]);

  const setJawaban = useCallback((no, nilai) => {
    const next = { ...answersRef.current, [no]: nilai };
    answersRef.current = next;
    setAnswers(next);
    if (modeRef.current !== 'edit') return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { simpan(false); }, AUTOSAVE_MS);
  }, [simpan]);

  const setTanggal = useCallback((v) => {
    tanggalRef.current = v;
    setTanggalState(v);
    if (modeRef.current !== 'edit') return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { simpan(false); }, AUTOSAVE_MS);
  }, [simpan]);

  const simpanSekarang = useCallback(async () => {
    clearTimeout(debounceRef.current);
    return simpan(true);
  }, [simpan]);

  const selesaikan = useCallback(async (catatan) => {
    if (modeRef.current !== 'edit') return false;
    clearTimeout(debounceRef.current);
    setMenyimpan(true);
    try {
      await base44.entities.SiswaSPMB.update(id, {
        interview_answers: mapToAnswers(answersRef.current),
        interview_date: tanggalRef.current || hariIni(),
        interview_officer: pewawancara || user?.full_name || '',
        interview_notes: catatan || '',
        interview_status: 'selesai',
        interview_state: 'selesai',
        interview_finished_at: new Date().toISOString(),
        interview_lock_by_id: '',
        interview_lock_nama: '',
        interview_lock_at: '',
      });
      gantiMode('selesai');
      return true;
    } finally {
      setMenyimpan(false);
    }
  }, [id, pewawancara, user?.full_name, gantiMode]);

  const bukaUlang = useCallback(async () => {
    const rec = await base44.entities.SiswaSPMB.get(id);
    if (rec.interview_lock_by_id && rec.interview_lock_by_id !== user?.id && sesiAktif(rec)) {
      setHolder(rec.interview_lock_nama || 'Pewawancara lain');
      gantiMode('locked');
      return;
    }
    await base44.entities.SiswaSPMB.update(id, {
      interview_state: 'proses',
      interview_lock_by_id: user?.id || '',
      interview_lock_nama: pewawancara || user?.full_name || '',
      interview_lock_at: new Date().toISOString(),
    });
    setRecord(rec);
    const map = answersToMap(rec.interview_answers);
    answersRef.current = map;
    setAnswers(map);
    gantiMode('edit');
  }, [id, user?.id, user?.full_name, pewawancara, gantiMode]);

  return {
    loading, mode, record, holder, answers, tanggal, menyimpan, tersimpanAt,
    setJawaban, setTanggal, simpanSekarang, selesaikan, bukaUlang,
  };
}