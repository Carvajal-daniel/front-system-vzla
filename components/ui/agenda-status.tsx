import type { CSSProperties } from "react";
import {
  Ban,
  Check,
  CheckCircle2,
  CircleDot,
  Clock,
  Plus,
  RotateCw,
  X,
  Zap,
} from "lucide-react";
import type { Appointment, AppointmentStatus } from "@/lib/types/appointment";
import { StatusDot } from "@/components/ui/status-badge";

export type AgendaVisualStatus = AppointmentStatus | "RESCHEDULED";

type RescheduleCandidate = {
  status?: string;
  isFitIn?: boolean;
  isRescheduled?: boolean;
  rescheduled?: boolean;
  rescheduledAt?: string | null;
  rescheduleCount?: number | null;
  rescheduledFrom?: string | null;
  hasRescheduleHistory?: boolean;
};

/**
 * Identifica se um agendamento possui status RESCHEDULED ou histórico de reagendamento.
 */
export function isRescheduledAppointment(
  appointment?: RescheduleCandidate | null,
): boolean {
  if (!appointment) return false;
  if (appointment.status === "RESCHEDULED") return true;
  if (appointment.isRescheduled || appointment.rescheduled || appointment.hasRescheduleHistory) {
    return true;
  }
  if (typeof appointment.rescheduleCount === "number" && appointment.rescheduleCount > 0) {
    return true;
  }
  return Boolean(appointment.rescheduledAt || appointment.rescheduledFrom);
}

type AgendaTokenKey =
  | "pending"
  | "confirmed"
  | "completed"
  | "fit-in"
  | "rescheduled"
  | "no-show"
  | "canceled";

function resolveAgendaTokenKey(
  status: AgendaVisualStatus,
  isFitIn = false,
  isRescheduled = false,
): AgendaTokenKey {
  if (status === "CANCELED") return "canceled";
  if (status === "NO_SHOW") return "no-show";
  if (status === "COMPLETED") return "completed";
  if (isFitIn) return "fit-in";
  if (status === "RESCHEDULED" || isRescheduled) return "rescheduled";
  if (status === "CONFIRMED") return "confirmed";
  return "pending";
}

/**
 * Retorna a CSS variable de acento/borda para cada status de agendamento.
 */
export function getAgendaStatusAccent(
  status: AgendaVisualStatus,
  isFitIn = false,
  isRescheduled = false,
): string {
  const key = resolveAgendaTokenKey(status, isFitIn, isRescheduled);
  return `var(--agenda-${key}-accent)`;
}

/**
 * Retorna a CSS variable de texto secundário derivada dos tokens semânticos
 * para manter contraste legível dentro dos cards da visão Dia.
 */
export function getAgendaSecondaryInk(
  status: AgendaVisualStatus,
  isFitIn = false,
  isRescheduled = false,
): string {
  const key = resolveAgendaTokenKey(status, isFitIn, isRescheduled);
  return `var(--agenda-${key}-ink-secondary)`;
}

export const AGENDA_CARD_ELEVATION_CLASS =
  "border border-l-4 agenda-card-elevated";

/**
 * Retorna estilos baseados exclusivamente em CSS variables (--agenda-*) definidas em globals.css,
 * usando fundo encorpado, borda semântica, barra esquerda na cor do destaque e texto de alto contraste.
 */
export function getAgendaCardStyle(
  appointment: Pick<Appointment, "status" | "isFitIn"> & Omit<RescheduleCandidate, "status" | "isFitIn">,
  _isDark?: boolean,
): Pick<CSSProperties, "backgroundColor" | "borderColor" | "borderLeftColor" | "color" | "borderStyle"> {
  void _isDark;
  const key = resolveAgendaTokenKey(
    appointment.status,
    Boolean(appointment.isFitIn),
    isRescheduledAppointment(appointment),
  );

  return {
    backgroundColor: `var(--agenda-${key}-bg)`,
    borderColor: `color-mix(in srgb, var(--agenda-${key}-border) 42%, transparent)`,
    borderLeftColor: `var(--agenda-${key}-accent)`,
    color: `var(--agenda-${key}-ink)`,
  };
}

export function getAgendaBlockStyle(): Pick<CSSProperties, "backgroundColor" | "borderColor" | "color"> {
  return {
    backgroundColor: "var(--agenda-block-bg)",
    borderColor: "var(--agenda-block-border)",
    color: "var(--agenda-block-ink)",
  };
}

export function isInactiveAppointmentStatus(status: AppointmentStatus): boolean {
  return status === "CANCELED" || status === "NO_SHOW";
}

/**
 * Ícone semântico obrigatório para acompanhar o texto e a cor de cada status (acessibilidade).
 */
export function AgendaStatusIcon({
  status,
  isFitIn = false,
  isRescheduled = false,
  className = "size-3 shrink-0",
}: {
  status: AgendaVisualStatus;
  isFitIn?: boolean;
  isRescheduled?: boolean;
  className?: string;
}) {
  const key = resolveAgendaTokenKey(status, isFitIn, isRescheduled);
  switch (key) {
    case "pending":
      return <Clock className={className} aria-hidden="true" />;
    case "confirmed":
      return <Check className={className} aria-hidden="true" />;
    case "completed":
      return <CircleDot className={className} aria-hidden="true" />;
    case "fit-in":
      return <Plus className={className} aria-hidden="true" />;
    case "rescheduled":
      return <RotateCw className={className} aria-hidden="true" />;
    case "no-show":
      return <Ban className={className} aria-hidden="true" />;
    case "canceled":
      return <X className={className} aria-hidden="true" />;
  }
}

/**
 * Quadradinho de 20px (raio 6px) com fundo na cor do status e ícone semântico.
 */
export function AgendaStatusTile({
  status,
  isFitIn = false,
  isRescheduled = false,
  size = "md",
}: {
  status: AgendaVisualStatus;
  isFitIn?: boolean;
  isRescheduled?: boolean;
  size?: "sm" | "md";
}) {
  const key = resolveAgendaTokenKey(status, isFitIn, isRescheduled);
  const dimClass = size === "sm" ? "size-4 rounded-[5px]" : "size-5 rounded-[6px]";
  const iconClass = size === "sm" ? "size-2.5 shrink-0" : "size-3 shrink-0";
  return (
    <span
      aria-hidden="true"
      style={{
        backgroundColor: `var(--agenda-${key}-bg)`,
        borderColor: `color-mix(in srgb, var(--agenda-${key}-border) 45%, transparent)`,
        color: `var(--agenda-${key}-ink)`,
      }}
      className={`inline-grid shrink-0 place-items-center border ${dimClass}`}
    >
      <AgendaStatusIcon
        status={status}
        isFitIn={isFitIn}
        isRescheduled={isRescheduled}
        className={iconClass}
      />
    </span>
  );
}

/**
 * Barra lateral na cor do status (4px na visão Dia; 3px nas demais visões).
 */
export function AgendaStatusBar({
  status,
  isFitIn = false,
  isRescheduled = false,
  widthClass = "w-[3px]",
}: {
  status: AgendaVisualStatus;
  isFitIn?: boolean;
  isRescheduled?: boolean;
  widthClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: getAgendaStatusAccent(status, isFitIn, isRescheduled) }}
      className={`pointer-events-none absolute inset-y-0 left-0 ${widthClass}`}
    />
  );
}

export const agendaStatuses = [
  "CONFIRMED",
  "PENDING_PAYMENT",
  "PENDING",
  "CANCELED",
  "NO_SHOW",
  "COMPLETED",
] as const;

export function AwaitingClosureBadge({ label, actionLabel, clientName, onClick, calendar = false }: {
  label: string;
  actionLabel: string;
  clientName: string;
  onClick: () => void;
  calendar?: boolean;
}) {
  return (
    <button
      type="button"
      data-agenda-quick-action
      title={label}
      aria-label={`${label} · ${actionLabel} · ${clientName}`}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={`inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-surface font-medium text-ink hover:border-border-strong hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
        calendar ? "m-0.5 max-w-[65%] self-start px-1.5 py-0.5 text-xs" : "relative z-10 min-h-8 px-2.5 text-xs"
      }`}
    >
      <StatusDot
        tone="warning"
        label={label}
        labelHidden={false}
        className={calendar ? "[&>span:last-child]:sr-only @min-[10rem]:[&>span:last-child]:not-sr-only @min-[10rem]:[&>span:last-child]:truncate" : undefined}
      />
    </button>
  );
}

/**
 * Badge semântico de status da Agenda (usado no modal de detalhes, hover card, bottom sheet e listas).
 * Combina fundo encorpado, borda/destaque, texto de alto contraste e ícone semântico.
 */
export function AgendaStatusBadge({
  status,
  label,
  isFitIn = false,
  isRescheduled = false,
}: {
  status: AgendaVisualStatus;
  label: string;
  isFitIn?: boolean;
  isRescheduled?: boolean;
}) {
  const key = resolveAgendaTokenKey(status, isFitIn, isRescheduled);
  return (
    <span
      style={{
        backgroundColor: `var(--agenda-${key}-bg)`,
        borderColor: `var(--agenda-${key}-border)`,
        color: `var(--agenda-${key}-ink)`,
      }}
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"
    >
      <AgendaStatusIcon
        status={status}
        isFitIn={isFitIn}
        isRescheduled={isRescheduled}
        className="size-3 shrink-0"
      />
      <span>{label}</span>
    </span>
  );
}

export function FitInBadge({
  label = "Encaixe",
  compact = false,
  iconOnly = false,
}: {
  label?: string;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  return (
    <span
      data-agenda-fit-in-badge
      title={iconOnly ? label : undefined}
      aria-label={iconOnly ? label : undefined}
      style={{
        backgroundColor: "var(--agenda-fit-in-badge-bg)",
        borderColor: "var(--agenda-fit-in-badge-border)",
        color: "var(--agenda-fit-in-badge-ink)",
      }}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full border font-semibold whitespace-nowrap ${
        iconOnly
          ? "px-1 py-0 text-[10px] leading-4"
          : compact
            ? "px-1.5 py-0 text-[10px] leading-4"
            : "px-2 py-0.5 text-[11px]"
      }`}
    >
      <Plus className={iconOnly || compact ? "size-2.5 shrink-0" : "size-3 shrink-0"} aria-hidden="true" />
      {!iconOnly && <span>{label}</span>}
    </span>
  );
}

export function RescheduledBadge({
  label = "Reagendado",
  compact = false,
  iconOnly = false,
}: {
  label?: string;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  return (
    <span
      data-agenda-rescheduled-badge
      title={iconOnly ? label : undefined}
      aria-label={iconOnly ? label : undefined}
      style={{
        backgroundColor: "var(--agenda-rescheduled-bg)",
        borderColor: "var(--agenda-rescheduled-border)",
        color: "var(--agenda-rescheduled-ink)",
      }}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border font-semibold whitespace-nowrap ${
        iconOnly
          ? "px-1 py-0 text-[10px] leading-4"
          : compact
            ? "px-1.5 py-0 text-[10px] leading-4"
            : "px-2 py-0.5 text-[11px]"
      }`}
    >
      <RotateCw className={iconOnly || compact ? "size-2.5 shrink-0" : "size-3 shrink-0"} aria-hidden="true" />
      {!iconOnly && <span>{label}</span>}
    </span>
  );
}

const legendItems: ReadonlyArray<{
  key: string;
  label: string;
  status: AgendaVisualStatus;
  isFitIn?: boolean;
  isRescheduled?: boolean;
}> = [
  { key: "PENDING", label: "Por confirmar", status: "PENDING" },
  { key: "CONFIRMED", label: "Confirmado", status: "CONFIRMED" },
  { key: "COMPLETED", label: "Finalizado", status: "COMPLETED" },
  { key: "FIT_IN", label: "Encaixe", status: "PENDING", isFitIn: true },
  { key: "RESCHEDULED", label: "Reagendado", status: "RESCHEDULED", isRescheduled: true },
  { key: "NO_SHOW", label: "Faltou", status: "NO_SHOW" },
  { key: "CANCELED", label: "Cancelado", status: "CANCELED" },
];

export function AgendaStatusLegend({
  label = "Legenda de status",
  vertical = false,
}: {
  label?: string;
  labels?: Record<AppointmentStatus, string>;
  vertical?: boolean;
}) {
  return (
    <ul
      role="list"
      aria-label={label}
      className={
        vertical
          ? "space-y-1.5 text-xs font-medium text-ink"
          : "flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-[11px] font-medium text-ink-secondary"
      }
    >
      {legendItems.map((item) => {
        const swatchStyle = getAgendaCardStyle({
          status: item.status === "RESCHEDULED" ? "CONFIRMED" : item.status,
          isFitIn: Boolean(item.isFitIn),
          isRescheduled: Boolean(item.isRescheduled),
        });
        const accent = getAgendaStatusAccent(
          item.status,
          Boolean(item.isFitIn),
          Boolean(item.isRescheduled),
        );
        const isCanceled = item.status === "CANCELED";
        return (
          <li key={item.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              style={swatchStyle}
              className={`relative grid size-5 shrink-0 place-items-center overflow-hidden rounded-[6px] border ${
                isCanceled ? "opacity-75" : ""
              }`}
            >
              <span
                style={{ backgroundColor: accent }}
                className="absolute inset-y-0 left-0 w-[3px]"
              />
              <span className="pl-[2px]">
                <AgendaStatusIcon
                  status={item.status}
                  isFitIn={Boolean(item.isFitIn)}
                  isRescheduled={Boolean(item.isRescheduled)}
                  className="size-3"
                />
              </span>
            </span>
            <span className={isCanceled ? "line-through decoration-current/50 opacity-80" : undefined}>
              {item.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function PaidBadge({ label, compact = false }: { label: string; compact?: boolean }) {
  if (compact) {
    return (
      <span
        data-agenda-paid
        title={label}
        aria-label={label}
        className="inline-flex shrink-0 items-center text-[var(--status-success)]"
      >
        <CheckCircle2 aria-hidden="true" className="size-3.5" />
      </span>
    );
  }
  return (
    <span
      data-agenda-paid
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink"
    >
      <CheckCircle2 aria-hidden="true" className="size-3.5 text-[var(--status-success)]" />
      <span>{label}</span>
    </span>
  );
}

export function ZapIcon({ className = "size-3 shrink-0" }: { className?: string }) {
  return <Zap className={className} aria-hidden="true" />;
}
