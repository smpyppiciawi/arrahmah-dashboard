import React, { useState } from 'react';
import { format, parseISO, isValid } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { CalendarDays, ChevronDown, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

// Sabtu (6) & Minggu (0) bukan hari efektif — tidak dapat dipilih
export const HARI_NONAKTIF = { dayOfWeek: [0, 6] };

export function isHariEfektif(dateObj) {
  const dow = dateObj.getDay();
  return dow !== 0 && dow !== 6;
}

// Geser tanggal akhir pekan ke hari efektif terdekat sebelumnya (Sabtu/Minggu → Jumat)
export function normalizeHariEfektif(dateStr) {
  const d = parseISO(dateStr);
  if (!isValid(d)) return dateStr;
  if (isHariEfektif(d)) return dateStr;
  const jumat = new Date(d);
  jumat.setDate(d.getDate() - (d.getDay() === 6 ? 1 : 2));
  return format(jumat, 'yyyy-MM-dd');
}

// Tata letak kalender: grid 7 kolom yang presisi (lebar sel mengikuti lebar popover)
const CAL_CLASSNAMES = {
  months: 'w-full',
  month: 'w-full space-y-2',
  caption: 'relative flex h-8 items-center justify-center mb-1',
  caption_label: 'text-sm font-semibold text-slate-800 capitalize',
  nav: 'flex items-center',
  nav_button:
    'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900',
  nav_button_previous: 'absolute left-0',
  nav_button_next: 'absolute right-0',
  table: 'w-full border-collapse',
  head_row: 'grid grid-cols-7',
  head_cell:
    'flex h-8 items-center justify-center text-[11px] font-semibold uppercase tracking-wide text-slate-400',
  row: 'grid grid-cols-7 mt-0.5',
  cell: 'flex items-center justify-center p-0.5',
  day:
    'inline-flex h-9 w-full items-center justify-center rounded-lg text-sm font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400',
  day_selected:
    'bg-emerald-600 text-white hover:bg-emerald-700 hover:text-white focus:bg-emerald-600 focus:text-white',
  day_today: 'ring-1 ring-inset ring-emerald-400 text-emerald-700 font-bold',
  day_outside: 'text-slate-300',
  day_disabled:
    'text-slate-300 opacity-70 cursor-not-allowed hover:bg-transparent hover:text-slate-300',
  day_hidden: 'invisible',
};

export default function DatePickerHariEfektif({ value, onChange, className }) {
  const [open, setOpen] = useState(false);
  const selected = value ? parseISO(value) : new Date();

  const handleSelect = (date) => {
    if (!date || !isHariEfektif(date)) return;
    onChange(format(date, 'yyyy-MM-dd'));
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn('h-9 w-full justify-between px-3 font-normal', className)}
        >
          <span className="flex items-center gap-2 text-sm text-slate-700 truncate">
            <CalendarDays className="w-4 h-4 text-emerald-500 shrink-0" />
            {isValid(selected) ? format(selected, 'EEEE, d MMMM yyyy', { locale: idLocale }) : 'Pilih tanggal'}
          </span>
          <ChevronDown className="w-4 h-4 opacity-50 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[19rem] max-w-[calc(100vw-1.5rem)] p-3"
        align="start"
        collisionPadding={8}
      >
        <Calendar
          mode="single"
          locale={idLocale}
          weekStartsOn={1}
          selected={selected}
          defaultMonth={selected}
          disabled={HARI_NONAKTIF}
          onSelect={handleSelect}
          className="p-0 w-full"
          classNames={CAL_CLASSNAMES}
        />
        <p className="mt-2 flex items-start gap-1.5 border-t border-slate-100 px-1 pt-2 text-[11px] leading-snug text-slate-500">
          <Info className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
          Sabtu &amp; Minggu tidak dapat dipilih — hanya hari efektif Senin sampai Jumat.
        </p>
      </PopoverContent>
    </Popover>
  );
}