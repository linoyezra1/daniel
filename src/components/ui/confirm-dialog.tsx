"use client";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = "מחיקה",
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p className="text-sm text-muted-foreground">{body}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="destructive" onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button variant="outline" onClick={onClose}>
          ביטול
        </Button>
      </div>
    </Dialog>
  );
}
