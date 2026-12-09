import type { AppointmentStatus } from "@/lib/types/appointment";

export type StatusTone =
  | "success"
  | "warning"
  | "danger"
  | "neutral"
  | "accent"
  | "info"
  | "pending"
  | "confirmed";

const dotColorClasses: Record<StatusTone, string> = {
  success: "bg-[var(--status-success)]",
  warning: "bg-[var(--status-warning)]",
  danger: "bg-[var(--status-danger)]",
  neutral: "bg-ink-muted",
  accent: "bg-accent",
  info: "bg-[var(--status-info)]",
  pending: "bg-[var(--status-pending)]",
  confirmed: "bg-[var(--status-confirmed)]",
};

const badgeToneClasses: Record<StatusTone, string> = {
  info: "border-[var(--status-info-border)] bg-[var(--status-info-bg)] text-[var(--status-info-ink)]",
  pending:
    "border-[var(--status-pending-border)] bg-[var(--status-pending-bg)] text-[var(--status-pending-ink)]",
  confirmed:
    "border-[var(--status-confirmed-border)] bg-[var(--status-confirmed-bg)] text-[var(--status-confirmed-ink)]",
  success:
    "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-ink)]",
  warning:
    "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]",
  danger:
    "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]",
  neutral: "border-border-subtle bg-surface text-ink",
  accent: "border-accent/30 bg-accent-soft text-accent",
};

export function appointmentStatusTone(status: AppointmentStatus): StatusTone {
  // Padrão visual acessível da Agenda:
  // Roxo (pending) = pendente / aguardando confirmação / Pix | Azul (confirmed) = confirmado
  // Verde (success) = concluído | Laranja (warning) = não compareceu | Vermelho (danger) = cancelado
  switch (status) {
    case "PENDING":
    case "PENDING_PAYMENT":
      return "pending";
    case "CONFIRMED":
      return "confirmed";
    case "COMPLETED":
      return "success";
    case "NO_SHOW":
      return "warning";
    case "CANCELED":
      return "danger";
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
