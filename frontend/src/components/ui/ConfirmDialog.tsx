"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "accent" | "danger" | "primary";
  loading?: boolean;
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "accent",
  loading = false,
  children,
}: ConfirmDialogProps) {
  const confirmBtnClass =
    tone === "danger"
      ? "btn-danger"
      : tone === "primary"
      ? "btn-primary"
      : "btn-accent";

  return (
    <Modal open={open} onClose={onClose} title={title} description={description} size="md">
      {children}
      <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-line">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="btn-secondary px-3.5 py-2 text-xs disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`${confirmBtnClass} px-4 py-2 text-xs disabled:opacity-50`}
        >
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          <span>{confirmLabel}</span>
        </button>
      </div>
    </Modal>
  );
}
