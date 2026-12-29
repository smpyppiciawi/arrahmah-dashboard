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
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          disabled={HARI_NONAKTIF}
          onSelect={handleSelect}
        />
        <p className="flex items-start gap-1.5 px-3 pb-3 text-[11px] leading-snug text-slate-500">
          <Info className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
          Sabtu &amp; Minggu tidak dapat dipilih — hanya hari efektif Senin sampai Jumat.
        </p>
      </PopoverContent>
    </Popover>
  );
}