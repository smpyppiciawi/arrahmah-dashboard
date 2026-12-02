import React from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export default function WawancaraField({ no, q, value, onChange, disabled }) {
  const v = value || '';

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-slate-700">{q.label}</p>

      {q.type === 'bool' ? (
        <div className="grid grid-cols-2 gap-3">
          {['Ya', 'Tidak'].map((opt) => {
            const aktif = v === opt;
            return (
              <button
                key={opt}
                type="button"
                disabled={disabled}
                onClick={() => onChange(no, aktif ? '' : opt)}
                className={`rounded-lg border py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed ${
                  aktif
                    ? 'bg-slate-800 border-slate-800 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt === 'Ya' ? '✓ Ya' : '✕ Tidak'}
              </button>
            );
          })}
        </div>
      ) : q.type === 'choice' ? (
        <div className="flex flex-wrap gap-2">
          {(q.options || []).map((opt) => {
            const aktif = v === opt;
            return (
              <button
                key={opt}
                type="button"
                disabled={disabled}
                onClick={() => onChange(no, aktif ? '' : opt)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors disabled:cursor-not-allowed ${
                  aktif
                    ? 'bg-slate-800 border-slate-800 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      ) : q.type === 'textarea' ? (
        <Textarea
          rows={2}
          value={v}
          placeholder={q.placeholder}
          disabled={disabled}
          onChange={(e) => onChange(no, e.target.value)}
        />
      ) : (
        <Input
          value={v}
          placeholder={q.placeholder}
          disabled={disabled}
          onChange={(e) => onChange(no, e.target.value)}
        />
      )}
    </div>
  );
}