import type { CSSProperties } from "react";
import { AlertTriangle, Check, CheckCircle2, Clock, QrCode, XCircle, Zap } from "lucide-react";
import type { Appointment, AppointmentStatus } from "@/lib/types/appointment";
import {
  appointmentStatusTone,
  StatusBadge,
  StatusDot,
} from "@/components/ui/status-badge";

/**
 * Retorna a CSS variable de acento para cada status de agendamento (ou rosa próprio quando Encaixe ativo).
 */
export function getAgendaStatusAccent(status: AppointmentStatus, isFitIn = false): string {
  if (isFitIn && status !== "CANCELED") {
    return "var(--agenda-fit-in-accent)";
  }
  switch (status) {
    case "PENDING":
    case "PENDING_PAYMENT":
      return "var(--agenda-pending-accent)";
    case "CONFIRMED":
      return "var(--agenda-confirmed-accent)";
    case "COMPLETED":
      return "var(--agenda-completed-accent)";
    case "NO_SHOW":
      return "var(--agenda-no-show-accent)";
    case "CANCELED":
      return "var(--agenda-canceled-accent)";
  }
}

/**
 * Retorna a CSS variable de texto secundário opaco (75% texto principal + 25% fundo, sem alpha)
 * para manter contraste legível dentro dos cards da visão Dia.
 */
export function getAgendaSecondaryInk(status: AppointmentStatus, isFitIn = false): string {
  if (isFitIn && status !== "CANCELED") {
    return "var(--agenda-fit-in-ink-secondary)";
  }
  switch (status) {
    case "PENDING":
    case "PENDING_PAYMENT":
      return "var(--agenda-pending-ink-secondary)";
    case "CONFIRMED":
      return "var(--agenda-confirmed-ink-secondary)";
    case "COMPLETED":
      return "var(--agenda-completed-ink-secondary)";
    case "NO_SHOW":
      return "var(--agenda-no-show-ink-secondary)";
    case "CANCELED":
      return "var(--agenda-canceled-ink-secondary)";
  }
}

/**
 * Retorna estilos baseados exclusivamente em CSS variables (--agenda-*) definidas em globals.css,
 * usando fundo 100% opaco + acento de status + texto de alto contraste.
 * Encaixe (ativo) usa paleta rosa própria opaca; Cancelado usa paleta vermelha suave sólida (sem tracejado).
 */
export function getAgendaCardStyle(
  appointment: Pick<Appointment, "status" | "isFitIn">,
  _isDark?: boolean,
): Pick<CSSProperties, "backgroundColor" | "borderColor" | "color" | "borderStyle"> {
  void _isDark;

  if (appointment.status === "CANCELED") {
    return {
      backgroundColor: "var(--agenda-canceled-bg)",
      borderColor: "var(--agenda-canceled-border)",
      color: "var(--agenda-canceled-ink)",
    };
  }

  if (appointment.isFitIn) {
    return {
      backgroundColor: "var(--agenda-fit-in-bg)",
      borderColor: "var(--agenda-fit-in-border)",
      color: "var(--agenda-fit-in-ink)",
    };
  }

  if (appointment.status === "NO_SHOW") {
    return {
      backgroundColor: "var(--agenda-no-show-bg)",
      borderColor: "var(--agenda-no-show-border)",
      color: "var(--agenda-no-show-ink)",
    };
  }

  switch (appointment.status) {
    case "PENDING":
    case "PENDING_PAYMENT":
      return {
        backgroundColor: "var(--agenda-pending-bg)",
        borderColor: "var(--agenda-pending-border)",
        color: "var(--agenda-pending-ink)",
      };
    case "CONFIRMED":
      return {
        backgroundColor: "var(--agenda-confirmed-bg)",
        borderColor: "var(--agenda-confirmed-border)",
        color: "var(--agenda-confirmed-ink)",
      };
    case "COMPLETED":
      return {
        backgroundColor: "var(--agenda-completed-bg)",
        borderColor: "var(--agenda-completed-border)",
        color: "var(--agenda-completed-ink)",
      };
  }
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
  className = "size-3 shrink-0",
}: {
  status: AppointmentStatus;
  className?: string;
}) {
  switch (status) {
    case "COMPLETED":
      return <CheckCircle2 className={className} aria-hidden="true" />;
    case "CANCELED":
      return <XCircle className={className} aria-hidden="true" />;
    case "NO_SHOW":
      return <AlertTriangle className={className} aria-hidden="true" />;
    case "PENDING":
    case "PENDING_PAYMENT":
      return <Clock className={className} aria-hidden="true" />;
    case "CONFIRMED":
      return <Check className={className} aria-hidden="true" />;
  }
}

/**
 * Quadradinho de 20px (raio 6px) com fundo na cor do status a 15% de opacidade.
 * Usa sempre o ícone de status por padrão (não infere ícone pelo nome do serviço).
 */
export function AgendaStatusTile({
  status,
  size = "md",
}: {
  status: AppointmentStatus;
  size?: "sm" | "md";
}) {
  const accent = getAgendaStatusAccent(status);
  const dimClass = size === "sm" ? "size-4 rounded-[5px]" : "size-5 rounded-[6px]";
  const iconClass = size === "sm" ? "size-2.5 shrink-0" : "size-3 shrink-0";
  return (
    <span
      aria-hidden="true"
      style={{
        backgroundColor: `color-mix(in srgb, ${accent} 15%, transparent)`,
        color: accent,
      }}
      className={`inline-grid shrink-0 place-items-center ${dimClass}`}
    >
      <AgendaStatusIcon status={status} className={iconClass} />
    </span>
  );
}

/**
 * Barra lateral na cor do status (4px na visão Dia; 3px nas demais visões).
 */
export function AgendaStatusBar({
  status,
  isFitIn = false,
  widthClass = "w-[3px]",
}: {
  status: AppointmentStatus;
  isFitIn?: boolean;
  widthClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: getAgendaStatusAccent(status, isFitIn) }}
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

export function AgendaStatusBadge({ status, label }: { status: AppointmentStatus; label: string }) {
  if (status === "PENDING_PAYMENT") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--status-pending-ink)] whitespace-nowrap">
        <QrCode className="size-3 shrink-0 text-[var(--status-pending)]" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center">
      <StatusBadge tone={appointmentStatusTone(status)} label={label} />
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
      <span aria-hidden="true">⚡</span>
      {!iconOnly && <span>{label}</span>}
    </span>
  );
}

const legendItems: ReadonlyArray<{
  key: string;
  label: string;
  status?: AppointmentStatus;
  isFitIn?: boolean;
}> = [
  { key: "CONFIRMED", label: "Confirmado", status: "CONFIRMED" },
  { key: "PENDING", label: "Pendente", status: "PENDING" },
  { key: "COMPLETED", label: "Concluído", status: "COMPLETED" },
  { key: "NO_SHOW", label: "Não compareceu", status: "NO_SHOW" },
  { key: "CANCELED", label: "Cancelado", status: "CANCELED" },
  { key: "FIT_IN", label: "Encaixe", isFitIn: true },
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
        if (item.isFitIn) {
          const fitInStyle = getAgendaCardStyle({ status: "PENDING", isFitIn: true });
          const fitInAccent = getAgendaStatusAccent("PENDING", true);
          return (
            <li key={item.key} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                style={fitInStyle}
                className="relative grid size-5 shrink-0 place-items-center overflow-hidden rounded-[6px] border"
              >
                <span
                  style={{ backgroundColor: fitInAccent }}
                  className="absolute inset-y-0 left-0 w-[3px]"
                />
                <span style={{ color: fitInAccent }} className="pl-[2px]">
                  <Zap className="size-3" aria-hidden="true" />
                </span>
              </span>
              <span>{item.label}</span>
            </li>
          );
        }
        const status = item.status!;
        const swatchStyle = getAgendaCardStyle({ status, isFitIn: false });
        return (
          <li key={item.key} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              style={swatchStyle}
              className="relative grid size-5 shrink-0 place-items-center overflow-hidden rounded-[6px] border"
            >
              <span
                style={{ backgroundColor: getAgendaStatusAccent(status) }}
                className="absolute inset-y-0 left-0 w-[3px]"
              />
              <span style={{ color: getAgendaStatusAccent(status) }} className="pl-[2px]">
                <AgendaStatusIcon status={status} className="size-3" />
              </span>
            </span>
            <span>{item.label}</span>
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
