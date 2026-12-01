"use client";

import { useEffect, type ReactNode } from "react";
import { AlertTriangle, HelpCircle, X } from "lucide-react";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "warning" | "default";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Modal visual padronizado para substituir window.confirm / window.alert nativos do navegador
// com suporte completo a Light Mode e Dark Mode.
export function ConfirmDialog({
  open,
  title,
  description,
  children,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  variant = "warning",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const iconTone =
    variant === "danger"
      ? "bg-rose-500/15 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300 ring-1 ring-rose-500/30"
      : variant === "warning"
        ? "bg-amber-500/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300 ring-1 ring-amber-500/30"
        : "bg-indigo-500/15 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300 ring-1 ring-indigo-500/30";

  const confirmTone =
    variant === "danger"
      ? "bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600"
      : variant === "warning"
        ? "bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
        : "bg-accent text-accent-ink hover:bg-accent-hover";

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px] animate-in fade-in duration-150"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby={description ? "confirm-dialog-description" : undefined}
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-border-strong bg-surface p-5 shadow-2xl dark:border-slate-700/80 dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconTone}`}>
            {variant === "default" ? <HelpCircle className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 id="confirm-dialog-title" className="text-base font-semibold text-ink">
                {title}
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                aria-label="Fechar"
                className="rounded-md p-1 text-ink-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {description && (
              <p id="confirm-dialog-description" className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                {description}
              </p>
            )}
            {children ? <div className="mt-3">{children}</div> : null}
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-10 cursor-pointer rounded-lg border border-border-strong bg-surface px-4 text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-10 cursor-pointer rounded-lg px-4 text-sm font-semibold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${confirmTone}`}
          >
            {busy ? "Aguarde..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
