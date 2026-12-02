import React from 'react';

export function Blok({ icon: Icon, title, children }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200">
      <header className="flex items-center gap-2 bg-[#1e3a5f] px-3 py-2 text-white">
        <Icon className="h-3.5 w-3.5" />
        <h4 className="text-[11px] font-bold uppercase tracking-wider">{title}</h4>
      </header>
      <div className="space-y-1.5 bg-white p-3">{children}</div>
    </section>
  );
}

export function Baris({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex gap-2 text-[13px]">
      <span className="w-32 shrink-0 text-slate-500">{label}</span>
      <span className="font-medium text-slate-800">{value}</span>
    </div>
  );
}

export function gabung(...nilai) {
  return nilai.filter(Boolean).join(' · ');
}