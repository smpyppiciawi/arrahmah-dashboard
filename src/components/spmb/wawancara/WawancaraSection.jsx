import React from 'react';
import { ClipboardList, Users, Smartphone, HeartHandshake, StickyNote } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import WawancaraField from '@/components/spmb/wawancara/WawancaraField';
import { WAWANCARA_QUESTIONS, WAWANCARA_SECTIONS, isVisible, noteKey } from '@/lib/spmbWawancara';

const ICONS = {
  clipboard: ClipboardList,
  users: Users,
  smartphone: Smartphone,
  heart: HeartHandshake,
};

// Pertanyaan yang ditampilkan bersanding kanan-kiri (hemat ruang ke bawah)
const PASANGAN = [
  ['q_pekerjaan_ayah', 'q_pekerjaan_ibu'],
  ['q_penghasilan_ayah', 'q_penghasilan_ibu'],
];
const AWAL_PASANGAN = new Set(PASANGAN.map(([a]) => a));
const PASANGAN_MAP = {};
PASANGAN.forEach(([a, b]) => { PASANGAN_MAP[a] = b; PASANGAN_MAP[b] = a; });

export default function WawancaraSection({ section, step, answers, onChange, disabled, pendaftar }) {
  const Icon = ICONS[section.icon] || ClipboardList;

  const renderField = (no) => (
    <WawancaraField
      key={no}
      no={no}
      q={WAWANCARA_QUESTIONS[no]}
      value={answers[no]}
      onChange={onChange}
      disabled={disabled}
      pendaftar={pendaftar}
    />
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Icon className="w-4 h-4" /> {section.title}
        </p>
        <p className="text-xs text-slate-400">Langkah {step + 1} dari {WAWANCARA_SECTIONS.length}</p>
      </div>

      {section.fields.map((no) => {
        if (!WAWANCARA_QUESTIONS[no]) return null;

        const pasangannya = PASANGAN_MAP[no];
        if (pasangannya) {
          // Hanya digambar sekali, dari pertanyaan pertama pada pasangannya
          if (!AWAL_PASANGAN.has(no)) return null;
          const tampilA = isVisible(no, answers);
          const tampilB = isVisible(pasangannya, answers);
          if (!tampilA && !tampilB) return null;
          return (
            <div key={no} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {tampilA && renderField(no)}
              {tampilB && renderField(pasangannya)}
            </div>
          );
        }

        if (!isVisible(no, answers)) return null;
        return renderField(no);
      })}

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-800">
            <StickyNote className="w-3.5 h-3.5" /> Catatan Khusus — {section.title}
          </p>
          <span className="text-[10px] text-amber-600">Ikut tersimpan ke data jawaban pendaftar</span>
        </div>
        <Textarea
          rows={3}
          value={answers[noteKey(section.key)] || ''}
          onChange={(e) => onChange(noteKey(section.key), e.target.value)}
          disabled={disabled}
          placeholder={`Catat jawaban/cerita tambahan untuk segmen ${section.title}...`}
          className="bg-white text-sm"
        />
      </div>
    </div>
  );
}