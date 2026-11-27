"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

interface AdminDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: number;
  children: ReactNode;
}

export function AdminDialog({
  open,
  onClose,
  title,
  maxWidth = 500,
  children,
}: AdminDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const startedOutsideRef = useRef(false);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    el.setAttribute("closedby", "any");

    if (open) {
      if (!el.open) {
        el.showModal();
      }
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  function isPointerOutsideDialog(clientX: number, clientY: number): boolean {
    const el = dialogRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return (
      clientX < rect.left ||
      clientX > rect.right ||
      clientY < rect.top ||
      clientY > rect.bottom
    );
  }

  return (
    <dialog
      ref={dialogRef}
      className="admin-dialog"
      style={{ width: `min(${maxWidth}px, calc(100vw - 24px))` }}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={() => {
        if (open) onClose();
      }}
      onPointerDown={(e) => {
        startedOutsideRef.current =
          e.target === dialogRef.current &&
          isPointerOutsideDialog(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        const shouldClose =
          startedOutsideRef.current &&
          e.target === dialogRef.current &&
          isPointerOutsideDialog(e.clientX, e.clientY);
        startedOutsideRef.current = false;
        if (shouldClose) {
          onClose();
        }
      }}
    >
      <div className="admin-dialog-head">
        <h2 id={titleId} className="admin-dialog-title">
          {title}
        </h2>
        <button
          type="button"
          className="admin-dialog-close"
          onClick={onClose}
          aria-label="Tutup dialog"
        >
          <X size={16} />
        </button>
      </div>
      <div className="admin-dialog-body">{children}</div>
    </dialog>
  );
}
