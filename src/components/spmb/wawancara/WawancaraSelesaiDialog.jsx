import React from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { CheckCircle2, Loader2 } from 'lucide-react';

export default function WawancaraSelesaiDialog({ open, onOpenChange, catatan, onCatatan, onSimpan, busy }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Catatan Tambahan</DialogTitle>
          <DialogDescription>
            Boleh diisi atau dikosongkan. Setelah disimpan, wawancara ditandai selesai.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          rows={4}
          value={catatan}
          onChange={(e) => onCatatan(e.target.value)}
          placeholder="Catatan hasil wawancara..."
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Batal</Button>
          <Button onClick={onSimpan} disabled={busy} className="gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Simpan
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}