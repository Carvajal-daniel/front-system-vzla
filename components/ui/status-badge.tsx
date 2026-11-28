import type { AppointmentStatus } from "@/lib/types/appointment";

export type StatusTone = "success" | "warning" | "danger" | "neutral" | "accent";

const dotColorClasses: Record<StatusTone, string> = {
  success: "bg-[var(--status-success)]",
  warning: "bg-[var(--status-warning)]",
  danger: "bg-[var(--status-danger)]",
  neutral: "bg-ink-muted",
  accent: "bg-accent",
};

const barBorderClasses: Record<StatusTone, string> = {
  success: "border-l-[var(--status-success)]",
  warning: "border-l-[var(--status-warning)]",
  danger: "border-l-[var(--status-danger)]",
  neutral: "border-l-border-strong",
  accent: "border-l-accent",
};

export function appointmentStatusTone(status: AppointmentStatus): StatusTone {
  switch (status) {
    case "CONFIRMED":
    case "COMPLETED":
      return "success";
    case "PENDING":
      return "warning";
    case "CANCELED":
    case "NO_SHOW":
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
          "inline-flex items-center rounded-md border border-border-subtle border-l-[3px] bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink whitespace-nowrap",
          barBorderClasses[tone],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {label}
      </span>
    );
  }

  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink whitespace-nowrap",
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
