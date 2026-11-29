"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Ban, Clock, LockKeyhole, MoreVertical, Trash2 } from "lucide-react";
import type { CascadeDelayMinutes } from "@/lib/operations-api";
import type { ScheduleBlock } from "@/lib/types/appointment";
import { formatTimeInTimezone } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import type { AgendaPerson } from "./agenda-controls";

const DELAY_OPTIONS: CascadeDelayMinutes[] = [15, 30, 45];

export interface BarberOperationsMenuProps {
  person: AgendaPerson;
  disabled?: boolean;
  activeBlock?: ScheduleBlock | null;
  timezone?: string;
  locale?: Locale;
  onCascadeDelay: (person: AgendaPerson, delayMinutes: CascadeDelayMinutes) => void;
  onEmergencyAbsence: (person: AgendaPerson) => void;
  onBlockSchedule?: (person: AgendaPerson) => void;
  onDeleteBlock?: (block: ScheduleBlock, person: AgendaPerson) => Promise<void> | void;
}

/**
 * Menu discreto no cabeçalho de cada profissional na agenda do dia.
 * Usa posicionamento fixo calculado a partir do botão para evitar recorte pelo overflow do cabeçalho sticky.
 * Quando o profissional está com bloqueio ativo, oculta ações operacionais e exibe o indicador de ausência
 * com opção confirmada para remover o bloqueio.
 */
export function BarberOperationsMenu({
  person,
  disabled = false,
  activeBlock = null,
  timezone = "America/Sao_Paulo",
  locale = "pt-BR",
  onCascadeDelay,
  onEmergencyAbsence,
  onBlockSchedule,
  onDeleteBlock,
}: BarberOperationsMenuProps) {
  const [open, setOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setConfirmingDelete(false);
      return;
    }

    function close() {
      setOpen(false);
    }

    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function toggleMenu(event: React.MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = activeBlock ? 256 : 224;
      const maxLeft = Math.max(8, window.innerWidth - menuWidth - 8);
      const left = Math.min(maxLeft, Math.max(8, rect.right - menuWidth));
      setCoords({ top: rect.bottom + 6, left });
    }
    setOpen(true);
  }

  async function handleConfirmRemoveBlock() {
    if (!activeBlock || !onDeleteBlock || deleting) return;
    setDeleting(true);
    try {
      await onDeleteBlock(activeBlock, person);
      setOpen(false);
      setConfirmingDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  const blockTimeLabel = activeBlock
    ? `${formatTimeInTimezone(activeBlock.startsAt, timezone, locale)} – ${formatTimeInTimezone(activeBlock.endsAt, timezone, locale)}`
    : "";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggleMenu}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={
          activeBlock
            ? `Profissional ausente / bloqueado · ${person.name}`
            : `Ações rápidas para ${person.name}`
        }
        title={
          activeBlock
            ? `Profissional ausente / bloqueado${activeBlock.reason ? ` (${activeBlock.reason})` : ""}`
            : `Ações rápidas · ${person.name}`
        }
        className={
          activeBlock
            ? "ml-auto inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/12 px-1.5 text-[10px] font-semibold text-rose-700 transition-colors hover:bg-rose-500/20 focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-300"
            : "ml-auto grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
        }
      >
        {activeBlock ? (
          <>
            <LockKeyhole className="size-3 shrink-0" aria-hidden="true" />
            <span>Bloqueado</span>
          </>
        ) : (
          <MoreVertical className="size-3.5" aria-hidden="true" />
        )}
      </button>

      {open && coords && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={
            activeBlock
              ? `Bloqueio ativo de ${person.name}`
              : `Operações de ${person.name}`
          }
          style={{ top: coords.top, left: coords.left }}
          className={`fixed z-50 overflow-hidden rounded-xl border border-border-subtle bg-surface p-2 shadow-xl ${
            activeBlock ? "w-64" : "w-56"
          }`}
        >
          {activeBlock ? (
            <div className="space-y-2.5">
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  <LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>Profissional ausente / bloqueado</span>
                </p>
                <p className="mt-1 truncate text-[11px] font-medium text-ink">
                  {person.name}
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-ink-secondary">
                  {blockTimeLabel}
                </p>
                <p className="mt-1 text-[11px] text-ink-secondary">
                  <strong className="text-ink">Motivo:</strong>{" "}
                  {activeBlock.reason?.trim() || "Ausência / bloqueio registrado"}
                </p>
              </div>

              {onDeleteBlock && !confirmingDelete && (
                <button
                  type="button"
                  role="menuitem"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(true)}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-rose-500/35 bg-surface px-2.5 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-rose-400"
                >
                  <Trash2 className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>Remover bloqueio</span>
                </button>
              )}

              {onDeleteBlock && confirmingDelete && (
                <div className="space-y-2 rounded-lg border border-border-subtle bg-subtle/50 p-2">
                  <p className="text-[11px] font-medium text-ink">
                    Tem certeza que deseja remover este bloqueio e liberar a agenda de{" "}
                    <strong>{person.name}</strong>?
                  </p>
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmingDelete(false)}
                      className="cursor-pointer rounded-md border border-border-subtle bg-surface px-2 py-1 text-[11px] font-semibold text-ink-secondary hover:text-ink disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleConfirmRemoveBlock()}
                      className="cursor-pointer rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {deleting ? "Removendo..." : "Confirmar"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="px-2 py-1.5">
                <p className="truncate text-[11px] font-semibold text-ink">
                  {person.name}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                  <Clock className="size-3" aria-hidden="true" />
                  Atrasar agenda
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1 px-1.5 pb-1.5">
                {DELAY_OPTIONS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onCascadeDelay(person, minutes);
                    }}
                    className="min-h-8 cursor-pointer rounded-lg border border-border-subtle bg-canvas/60 px-2 py-1 text-xs font-semibold text-ink transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
                  >
                    +{minutes}m
                  </button>
                ))}
              </div>

              <div className="my-1 border-t border-border-subtle" />

              {onBlockSchedule && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onBlockSchedule(person);
                  }}
                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-subtle"
                >
                  <Ban className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>Bloquear horário</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onEmergencyAbsence(person);
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
              >
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Modo Imprevisto (Falta hoje)</span>
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
