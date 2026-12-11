import type { AppointmentStatus } from "@/lib/types/appointment";

export type StatusTone =
  | "success"
  | "warning"
  | "danger"
  | "neutral"
  | "accent"
  | "info"
  | "pending"
  | "confirmed"
  | "completed"
  | "fitIn"
  | "rescheduled"
  | "noShow"
  | "canceled";

const dotColorClasses: Record<StatusTone, string> = {
  success: "bg-[var(--status-success)]",
  warning: "bg-[var(--status-warning)]",
  danger: "bg-[var(--status-danger)]",
  neutral: "bg-ink-muted",
  accent: "bg-accent",
  info: "bg-[var(--status-info)]",
  pending: "bg-[var(--agenda-pending-accent)]",
  confirmed: "bg-[var(--agenda-confirmed-accent)]",
  completed: "bg-[var(--agenda-completed-accent)]",
  fitIn: "bg-[var(--agenda-fit-in-accent)]",
  rescheduled: "bg-[var(--agenda-rescheduled-accent)]",
  noShow: "bg-[var(--agenda-no-show-accent)]",
  canceled: "bg-[var(--agenda-canceled-accent)]",
};

const badgeToneClasses: Record<StatusTone, string> = {
  info: "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-ink)]",
  pending:
    "border-[var(--agenda-pending-border)] bg-[var(--agenda-pending-bg)] text-[var(--agenda-pending-ink)]",
  confirmed:
    "border-[var(--agenda-confirmed-border)] bg-[var(--agenda-confirmed-bg)] text-[var(--agenda-confirmed-ink)]",
  completed:
    "border-[var(--agenda-completed-border)] bg-[var(--agenda-completed-bg)] text-[var(--agenda-completed-ink)]",
  fitIn:
    "border-[var(--agenda-fit-in-border)] bg-[var(--agenda-fit-in-bg)] text-[var(--agenda-fit-in-ink)]",
  rescheduled:
    "border-[var(--agenda-rescheduled-border)] bg-[var(--agenda-rescheduled-bg)] text-[var(--agenda-rescheduled-ink)]",
  noShow:
    "border-[var(--agenda-no-show-border)] bg-[var(--agenda-no-show-bg)] text-[var(--agenda-no-show-ink)]",
  canceled:
    "border-[var(--agenda-canceled-border)] bg-[var(--agenda-canceled-bg)] text-[var(--agenda-canceled-ink)]",
  success:
    "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-ink)]",
  warning:
    "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]",
  danger:
    "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]",
  neutral: "border-border-subtle bg-surface text-ink",
  accent: "border-accent/30 bg-accent-soft text-accent",
};

export function appointmentStatusTone(
  status: AppointmentStatus | "RESCHEDULED",
): StatusTone {
  // Paleta semântica unificada da Agenda:
  // Âmbar (pending) = por confirmar | Verde (confirmed) = confirmado | Azul (completed) = finalizado
  // Roxo (rescheduled) = reagendado | Rosa (noShow) = faltou | Vermelho (canceled) = cancelado
  switch (status) {
    case "PENDING":
    case "PENDING_PAYMENT":
      return "pending";
    case "CONFIRMED":
      return "confirmed";
    case "COMPLETED":
      return "completed";
    case "RESCHEDULED":
      return "rescheduled";
    case "NO_SHOW":
      return "noShow";
    case "CANCELED":
      return "canceled";
  }
}

/**
 * Indicador de status acessível: ponto de 8px + rótulo textual sobre texto de alto contraste.
 * Nunca expressa status apenas por cor nem usa tinta+texto da mesma família.
 */
export function StatusDot({
  tone,
  label,
  labelHidden = false,
  className = "",
}: {
  tone: StatusTone;
  label: string;
  labelHidden?: boolean;
  className?: string;
}) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 text-xs font-medium text-ink whitespace-nowrap",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${dotColorClasses[tone]}`}
      />
      <span className={labelHidden ? "sr-only" : undefined}>{label}</span>
    </span>
  );
}

/**
 * Badge de status neutro com contraste AA garantido:
 * - variant="dot" (padrão): ponto semântico de 8px + rótulo em --ink-primary
 * - variant="bar": borda lateral de 3px + rótulo em --ink-primary
 */
export function StatusBadge({
  tone,
  label,
  variant = "dot",
  className = "",
}: {
  tone: StatusTone;
  label: string;
  variant?: "dot" | "bar";
  className?: string;
}) {
  if (variant === "bar") {
    return (
      <span
        className={[
          "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
          badgeToneClasses[tone],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <span
          aria-hidden="true"
          className={`size-2 shrink-0 rounded-full ${dotColorClasses[tone]}`}
        />
        {label}
      </span>
    );
  }

  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        badgeToneClasses[tone],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${dotColorClasses[tone]}`}
      />
      {label}
    </span>
  );
}
