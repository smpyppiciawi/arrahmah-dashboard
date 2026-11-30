import React from 'react';
import { Label } from '@/components/ui/label';

export function SectionCard({ icon: Icon, title, tone = 'navy', right, children }) {
  const head = tone === 'gold' ? 'bg-[#c4a339] text-[#1e3a5f]' : 'bg-[#1e3a5f] text-white';
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className={`flex items-center gap-2 px-4 py-3 ${head}`}>
        {Icon && <Icon className="h-4 w-4 shrink-0" />}
        <h3 className="flex-1 text-sm font-bold tracking-wide">{title}</h3>
        {right}
      </header>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function Field({ label, required, hint, error, children }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs font-medium text-slate-600">
        {label}{required && <span className="text-rose-500"> *</span>}
      </Label>
      {children}
      {hint && !error && <p className="text-[11px] text-slate-400">{hint}</p>}
      {error && <p className="text-[11px] text-rose-500">{error}</p>}
    </div>
  );
}