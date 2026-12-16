import React from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import KehadiranPegawaiSection from '@/components/kepsek/KehadiranPegawaiSection';

// Rincian rekap kehadiran pegawai — dibuka dari tombol Rekap pada panel
// "Pegawai Hadir Hari Ini" agar dashboard tetap ringkas.
export default function RekapKehadiranPegawaiDialog({ open, onOpenChange, dateFrom, dateTo, rekap, isLoading, isDark, t }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`max-w-4xl max-h-[85vh] overflow-y-auto ${t.dialog}`}>
        <DialogTitle className="sr-only">Rekap Kehadiran Pegawai</DialogTitle>
        <KehadiranPegawaiSection
          dateFrom={dateFrom}
          dateTo={dateTo}
          rekap={rekap}
          isLoading={isLoading}
          isDark={isDark}
          t={t}
        />
      </DialogContent>
    </Dialog>
  );
}