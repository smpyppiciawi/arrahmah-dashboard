import React from 'react';
import { ClipboardList, Users, Smartphone, HeartHandshake } from 'lucide-react';
import WawancaraField from '@/components/spmb/wawancara/WawancaraField';
import { WAWANCARA_QUESTIONS, WAWANCARA_SECTIONS, isVisible } from '@/lib/spmbWawancara';

const ICONS = {
  clipboard: ClipboardList,
  users: Users,
  smartphone: Smartphone,
  heart: HeartHandshake,
};

export default function WawancaraSection({ section, step, answers, onChange, disabled, pendaftar }) {
  const Icon = ICONS[section.icon] || ClipboardList;

  return (
    <div className="space-y-5">
      <div>
        <p className="flex items-center gap-2 text-sm font-bold text-slate-800">
          <Icon className="w-4 h-4" /> {section.title}
        </p>
        <p className="text-xs text-slate-400">Langkah {step + 1} dari {WAWANCARA_SECTIONS.length}</p>
      </div>

      {section.fields.map((no) => {
        const q = WAWANCARA_QUESTIONS[no];
        if (!q || !isVisible(no, answers)) return null;
        return (
          <WawancaraField
            key={no}
            no={no}
            q={q}
            value={answers[no]}
            onChange={onChange}
            disabled={disabled}
            pendaftar={pendaftar}
          />
        );
      })}
    </div>
  );
}