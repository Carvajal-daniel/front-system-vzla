import { CheckCircle2, QrCode } from "lucide-react";
import type { AppointmentStatus } from "@/lib/types/appointment";
import {
  appointmentStatusTone,
  StatusBadge,
  StatusDot,
} from "@/components/ui/status-badge";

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
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/45 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200">
        <QrCode className="size-3 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return <StatusBadge tone={appointmentStatusTone(status)} label={label} />;
}

export function AgendaStatusLegend({ label, labels }: {
  label: string;
  labels: Record<AppointmentStatus, string>;
}) {
  return (
    <ul role="list" aria-label={label} className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-ink-secondary">
      {agendaStatuses.map((status) => (
        <li key={status} className="inline-flex items-center">
          <StatusDot tone={appointmentStatusTone(status)} label={labels[status]} />
        </li>
      ))}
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
