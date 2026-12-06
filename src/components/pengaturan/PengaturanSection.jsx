import React from 'react';

export default function PengaturanSection({ icon: Icon, title, description, accent = 'text-slate-500', children }) {
  return (
    <section className="space-y-3">
      <div className="flex items-start gap-2.5 px-1">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-slate-200">
          <Icon className={`h-4 w-4 ${accent}`} />
        </div>
        <div className="min-w-0">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">{title}</h2>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{description}</p>}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}