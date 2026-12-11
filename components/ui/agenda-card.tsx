"use client";

import { memo, useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Menu } from "@base-ui/react/menu";
import {
  CalendarClock,
  Check,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Clock,
  Clock3,
  Crown,
  Edit,
  ExternalLink,
  History,
  Info,
  MoreHorizontal,
  Phone,
  ShieldAlert,
  UserPlus,
  UserX,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api-client";
import {
  buildWhatsAppReminderDraft,
  dispatchInternalWhatsAppMessage,
  isAppointmentPaid,
  isReadyToComplete,
  isUnpaidCompleted,
} from "@/lib/agenda";
import type { ReminderSettings } from "@/lib/company-settings";
import { formatDateTimeInTimezone, formatPriceFromCents, formatTimeInTimezone, getTodayIsoDateInTimezone } from "@/lib/format";
import {
  addDaysToIsoDate,
  createClientReturn,
  extractLocalTimeInTimezone,
} from "@/lib/client-returns";
import {
  ReturnScheduleFields,
  type ReturnScheduleDraft,
} from "@/app/(owner)/_components/return-schedule-fields";
import { useLocale } from "@/lib/i18n/locale-context";
import { agendaStrings } from "@/lib/i18n/agenda";
import { useTheme } from "@/lib/theme-context";
import type {
  Appointment,
  AppointmentAuditLog,
  AppointmentStatus,
  UpdatableAppointmentStatus,
} from "@/lib/types/appointment";
import type { PaymentMethod } from "@/lib/types/finance";
import { AgendaDialog, ProfessionalAvatar } from "./agenda-controls";
import type { AgendaPerson } from "./agenda-controls";
import { AGENDA_CARD_ELEVATION_CLASS, AgendaStatusBadge, AgendaStatusBar, AgendaStatusTile, AwaitingClosureBadge, FitInBadge, getAgendaCardStyle, getAgendaSecondaryInk, getAgendaStatusAccent, isRescheduledAppointment, PaidBadge, RescheduledBadge } from "./agenda-status";
import { StatusBadge } from "./status-badge";
import { getCanonicalClientId } from "@/lib/use-clients";
import { sanitizeCustomerNotes } from "@/lib/sanitize-customer-notes";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";

function isPendingPastStart(
  appointment: Pick<Appointment, "status" | "startsAt">,
  nowMs: number,
): boolean {
  if (appointment.status !== "PENDING" && appointment.status !== "PENDING_PAYMENT") {
    return false;
  }
  const startMs = Date.parse(appointment.startsAt);
  return !Number.isNaN(startMs) && startMs <= nowMs;
}

export function getClientInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? `${words[0][0]}${words.at(-1)![0]}` : words[0]?.slice(0, 2) ?? "?").toUpperCase();
}

export type AgendaPayment = {
  appointmentId: string; currency: string; collectedInCents: number; netInCents: number;
  openInCents: number; canCollect: boolean; methods: PaymentMethod[];
};

type AppointmentActions = {
  onStatusChange: (status: UpdatableAppointmentStatus) => void;
  onCancel: () => void;
  onReschedule?: () => void;
};

export type AgendaItemProps = {
  appointment: Appointment; timezone: string; currency: string; person?: AgendaPerson; now: number;
  busy: boolean; actions: AppointmentActions; payment?: AgendaPayment; paymentError?: boolean;
  onCloseOrder?: () => void;
  onPayments?: () => void; commissionLabel?: string; isFirstVisit?: boolean; isOwner?: boolean;
  companyName?: string; reminders?: ReminderSettings | null; bookingAppUrl?: string;
};

export type HoverCardAnchor = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

function formatScheduledDateTime(
  iso: string,
  timezone: string,
  locale: Parameters<typeof formatTimeInTimezone>[2],
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const dayMonth = new Intl.DateTimeFormat(locale, {
    timeZone: timezone,
    day: "2-digit",
    month: "2-digit",
  }).format(date);
  const time = formatTimeInTimezone(iso, timezone, locale);
  return `${dayMonth} às ${time}`;
}

/**
 * Popover interativo exibido no hover do agendamento em desktop via portal em document.body.
 * Exibe cliente, telefone, serviço, profissional, valor, status e ações rápidas (Confirmar, Remarcar, Cancelar).
 */
export function AppointmentHoverCard({
  appointment,
  anchor,
  timezone,
  currency = "BRL",
  person,
  payment,
  isFirstVisit = false,
  isOwner = true,
  busy = false,
  actions,
  onQuickCharge,
  onOpenDetails,
  onPointerEnter,
  onPointerLeave,
}: {
  appointment: Appointment;
  anchor: HoverCardAnchor;
  timezone: string;
  currency?: string;
  person?: AgendaPerson;
  payment?: AgendaPayment;
  isFirstVisit?: boolean;
  isOwner?: boolean;
  busy?: boolean;
  actions?: AppointmentActions;
  onQuickCharge?: () => void;
  onOpenDetails?: () => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}) {
  const { locale, t } = useLocale();
  const { mode, palette } = useTheme();
  const [hoverNowMs] = useState(() => Date.now());
  const start = formatTimeInTimezone(appointment.startsAt, timezone, locale);
  const end = formatTimeInTimezone(appointment.endsAt, timezone, locale);

  if (typeof document === "undefined") return null;

  const isRescheduled = isRescheduledAppointment(appointment);
  const statusAccent = getAgendaStatusAccent(
    appointment.status,
    Boolean(appointment.isFitIn),
    isRescheduled,
  );
  const priceLabel = formatPriceFromCents(appointment.servicePriceInCentsSnapshot, locale, payment?.currency ?? currency);
  const isPendingExpired = isPendingPastStart(appointment, hoverNowMs);
  const canConfirm =
    (appointment.status === "PENDING" || appointment.status === "PENDING_PAYMENT") &&
    !isPendingExpired;
  const canReschedule =
    Boolean(isOwner && actions?.onReschedule) &&
    (appointment.status === "PENDING" || appointment.status === "PENDING_PAYMENT" || appointment.status === "CONFIRMED");
  const canCancel =
    Boolean(actions?.onCancel) &&
    appointment.status !== "COMPLETED" &&
    appointment.status !== "CANCELED";
  const needsCharge =
    Boolean(isOwner && onQuickCharge) &&
    appointment.status === "COMPLETED" &&
    !isAppointmentPaid(payment) &&
    (appointment.awaitingClosure === true || isUnpaidCompleted(appointment, payment));
  const hasQuickActions = Boolean(needsCharge || (actions && (canConfirm || canReschedule || canCancel)));

  // Calcula posição fixed respeitando os limites do viewport para nunca cortar o popover
  const cardWidth = 288;
  const estimatedHeight = hasQuickActions ? 286 : 230;
  const margin = 12;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;

  let left = anchor.right + 8;
  if (left + cardWidth > vw - margin) {
    left = anchor.left - cardWidth - 8;
  }
  if (left < margin) {
    left = Math.max(margin, Math.min(anchor.left, vw - cardWidth - margin));
  }

  const top = Math.max(margin, Math.min(anchor.top, vh - estimatedHeight - margin));

  return createPortal(
    <div
      role="dialog"
      aria-label={`Detalhes rápidos de ${appointment.clientName}`}
      data-agenda-hover-popover
      data-palette={palette}
      data-theme={mode}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      className={`${mode === "dark" ? "dark" : ""} w-[288px] overflow-hidden rounded-[12px] border border-border-strong bg-surface text-xs shadow-xl`}
      style={{ position: "fixed", zIndex: 9999, top, left, pointerEvents: "auto" }}
    >
      {/* Cabeçalho com barra de acento, cliente e badges */}
      <div className="relative flex items-start justify-between gap-2 border-b border-border-subtle bg-subtle/45 px-3.5 py-2.5 pl-4">
        <span
          aria-hidden="true"
          style={{ backgroundColor: statusAccent }}
          className="absolute inset-y-0 left-0 w-[3px]"
        />
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-ink">{appointment.clientName}</p>
          {appointment.clientPhone && (
            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-muted tabular-nums">
              <Phone size={11} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{appointment.clientPhone}</span>
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <AgendaStatusBadge status={appointment.status} label={t.status[appointment.status]} />
          {appointment.isFitIn && <FitInBadge compact label="Encaixe" />}
          {isRescheduled && <RescheduledBadge compact label={locale === "es" ? "Reprogramado" : "Reagendado"} />}
        </div>
      </div>

      {/* Corpo com serviço, profissional, horário e valor */}
      <div className="space-y-2 bg-surface px-3.5 py-2.5 text-ink-secondary">
        <div className="flex items-center gap-2">
          <AgendaStatusTile
            status={appointment.status}
            isFitIn={Boolean(appointment.isFitIn)}
            isRescheduled={isRescheduled}
          />
          <p className="min-w-0 flex-1 truncate text-xs font-semibold text-ink">
            {appointment.serviceNameSnapshot}
          </p>
          <span className="shrink-0 text-xs font-semibold text-ink tabular-nums">
            {priceLabel}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-secondary">
            {person && (
              <ProfessionalAvatar
                person={person}
                className="size-5 text-[9px]"
                ringColor={statusAccent}
              />
            )}
            <span className="truncate font-medium text-ink">{person?.name ?? "—"}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-ink-muted tabular-nums">
            <Clock size={12} aria-hidden="true" />
            {start} – {end}
          </span>
        </div>

        {isFirstVisit && (
          <p className="text-[11px] italic text-ink-muted">
            Primeira visita do cliente
          </p>
        )}
      </div>

      {/* Ações rápidas (Confirmar, Remarcar, Cancelar) + Ver detalhes */}
      {(hasQuickActions || onOpenDetails) && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border-subtle bg-subtle/35 px-3 py-2">
          {needsCharge && onQuickCharge && (
            <button
              type="button"
              disabled={busy}
              onClick={(event) => {
                event.stopPropagation();
                onQuickCharge();
              }}
              style={{
                backgroundColor: "var(--agenda-action-bg)",
                borderColor: "var(--agenda-action-border)",
                color: "var(--agenda-action-ink)",
              }}
              className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CircleDollarSign size={12} aria-hidden="true" />
              Cobrar
            </button>
          )}
          {canConfirm && actions && (
            <button
              type="button"
              disabled={busy}
              onClick={(event) => {
                event.stopPropagation();
                actions.onStatusChange("CONFIRMED");
              }}
              className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[var(--status-confirmed)] px-2 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check size={12} aria-hidden="true" />
              Confirmar
            </button>
          )}
          {canReschedule && actions?.onReschedule && (
            <button
              type="button"
              disabled={busy}
              onClick={(event) => {
                event.stopPropagation();
                actions.onReschedule?.();
              }}
              className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-border-subtle bg-surface px-2 text-[11px] font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CalendarClock size={12} aria-hidden="true" />
              Remarcar
            </button>
          )}
          {canCancel && actions && (
            <button
              type="button"
              disabled={busy}
              onClick={(event) => {
                event.stopPropagation();
                actions.onCancel();
              }}
              className="inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-2 text-[11px] font-semibold text-[var(--status-danger-ink)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <XCircle size={12} aria-hidden="true" />
              Cancelar
            </button>
          )}
          {onOpenDetails && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onOpenDetails();
              }}
              className="inline-flex h-7 w-full cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface px-2 text-[11px] font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
            >
              Ver detalhes completos
            </button>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}

/**
 * Bottom sheet rápido exibido ao tocar em um agendamento em dispositivos móveis/touch.
 * Apresenta os mesmos dados do popover desktop com botões de toque amplos e acesso aos detalhes completos.
 */
export function AppointmentQuickSheet({
  onClose,
  onOpenFullDetails,
  ...props
}: AgendaItemProps & {
  onClose: () => void;
  onOpenFullDetails: () => void;
}) {
  const { locale, t } = useLocale();
  const { appointment, timezone, currency, person, payment, busy, actions, isOwner = true } = props;
  const isRescheduled = isRescheduledAppointment(appointment);
  const statusAccent = getAgendaStatusAccent(
    appointment.status,
    Boolean(appointment.isFitIn),
    isRescheduled,
  );
  const end = formatTimeInTimezone(appointment.endsAt, timezone, locale);
  const priceLabel = formatPriceFromCents(
    appointment.servicePriceInCentsSnapshot,
    locale,
    payment?.currency ?? currency,
  );
  const [sheetFallbackNow] = useState(() => Date.now());
  const isPendingExpired = isPendingPastStart(appointment, props.now || sheetFallbackNow);
  const canConfirm =
    (appointment.status === "PENDING" || appointment.status === "PENDING_PAYMENT") &&
    !isPendingExpired;
  const canReschedule =
    Boolean(isOwner && actions.onReschedule) &&
    (appointment.status === "PENDING" || appointment.status === "PENDING_PAYMENT" || appointment.status === "CONFIRMED");
  const canCancel = appointment.status !== "COMPLETED" && appointment.status !== "CANCELED";

  return (
    <AgendaDialog
      title={appointment.clientName}
      onClose={onClose}
      footer={
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {canConfirm && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  actions.onStatusChange("CONFIRMED");
                  onClose();
                }}
                className="col-span-2 inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--status-confirmed)] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Check size={15} aria-hidden="true" />
                Confirmar
              </button>
            )}
            {canReschedule && actions.onReschedule && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onClose();
                  actions.onReschedule?.();
                }}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-55"
              >
                <CalendarClock size={15} aria-hidden="true" />
                Remarcar
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onClose();
                  actions.onCancel();
                }}
                className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3 text-xs font-semibold text-[var(--status-danger-ink)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55 ${
                  canReschedule ? "" : "col-span-2"
                }`}
              >
                <XCircle size={15} aria-hidden="true" />
                Cancelar
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullDetails();
            }}
            className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-subtle/60 px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle"
          >
            Ver detalhes completos
          </button>
        </div>
      }
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <AgendaStatusBadge status={appointment.status} label={t.status[appointment.status]} />
          {appointment.isFitIn && <FitInBadge label="Encaixe" />}
          {isRescheduled && <RescheduledBadge label={locale === "es" ? "Reprogramado" : "Reagendado"} />}
        </div>

        <div className="relative overflow-hidden rounded-[10px] border border-border-subtle bg-subtle/40 p-3.5 pl-4">
          <AgendaStatusBar
            status={appointment.status}
            isFitIn={Boolean(appointment.isFitIn)}
            isRescheduled={isRescheduled}
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <AgendaStatusTile
                status={appointment.status}
                isFitIn={Boolean(appointment.isFitIn)}
                isRescheduled={isRescheduled}
              />
              <span className="truncate text-sm font-semibold text-ink">
                {appointment.serviceNameSnapshot}
              </span>
            </div>
            <span className="shrink-0 text-sm font-semibold text-ink tabular-nums">
              {priceLabel}
            </span>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-muted tabular-nums">
            <Clock size={13} aria-hidden="true" />
            <span>
              {formatDateTimeInTimezone(appointment.startsAt, timezone, locale)} – {end}
            </span>
          </p>
        </div>

        <dl className="grid grid-cols-1 gap-2.5 text-xs">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-3 py-2.5">
            <dt className="text-ink-muted">Telefone</dt>
            <dd className="flex items-center gap-2 font-medium text-ink tabular-nums">
              <span>{appointment.clientPhone || "—"}</span>
              <WhatsAppLink
                appointment={appointment}
                timezone={timezone}
                person={person}
                companyName={props.companyName}
                reminders={props.reminders}
                bookingAppUrl={props.bookingAppUrl}
                glyphOnly
              />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-3 py-2.5">
            <dt className="text-ink-muted">Profissional</dt>
            <dd className="flex min-w-0 items-center gap-2 font-medium text-ink">
              {person && (
                <ProfessionalAvatar
                  person={person}
                  className="size-6 text-[10px]"
                  ringColor={statusAccent}
                />
              )}
              <span className="truncate">{person?.name ?? "—"}</span>
            </dd>
          </div>
        </dl>
      </div>
    </AgendaDialog>
  );
}

function AgendaActions({ appointment, now, timezone, busy, actions, inline }: AgendaItemProps & { inline?: boolean }) {
  const { locale, t } = useLocale();
  const { mode, palette } = useTheme();
  const hintId = useId();
  const [actionsFallbackNow] = useState(() => Date.now());
  const { status, endsAt } = appointment;
  if (status !== "PENDING" && status !== "PENDING_PAYMENT" && status !== "CONFIRMED") return null;

  const effectiveNow = now || actionsFallbackNow;
  const isPendingExpired = isPendingPastStart(appointment, effectiveNow);
  const endTimeMs = Date.parse(endsAt);
  const blocked = !Number.isNaN(endTimeMs) && effectiveNow < endTimeMs;
  const formattedEndTime = formatTimeInTimezone(endsAt, timezone, locale);
  const hint =
    locale === "es"
      ? `Disponible solo después de finalizar la atención (${formattedEndTime})`
      : `Disponível apenas após o término do atendimento (${formattedEndTime})`;
  const endAction = () => { if (Number.isNaN(endTimeMs) || Date.now() >= endTimeMs) actions.onStatusChange("COMPLETED"); };
  const options = status === "PENDING" || status === "PENDING_PAYMENT"
    ? isPendingExpired
      ? [{ name: t.common.actionNoShow, run: () => actions.onStatusChange("NO_SHOW") }]
      : [{ name: t.common.actionConfirm, run: () => actions.onStatusChange("CONFIRMED") }]
    : [{ name: t.common.actionComplete, run: endAction, blocked, hint },
      { name: t.common.actionNoShow, run: () => actions.onStatusChange("NO_SHOW") }];
  if (actions.onReschedule) options.push({ name: t.owner.reschedule, run: actions.onReschedule });
  options.push({ name: t.common.actionCancel, run: actions.onCancel });

  if (inline) return <div className="flex flex-wrap gap-2">
    {options.map((option) => <button key={option.name} type="button" disabled={busy || option.blocked} onClick={(event) => { event.stopPropagation(); option.run(); }}
      aria-describedby={option.blocked ? hintId : undefined} title={option.blocked ? option.hint : undefined}
      className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-semibold text-ink hover:border-accent disabled:cursor-not-allowed disabled:opacity-55">
      {option.name}
    </button>)}
    {status === "CONFIRMED" && blocked && <p id={hintId} className="w-full text-xs text-ink-secondary">{hint}</p>}
  </div>;

  return <Menu.Root>
    <Menu.Trigger disabled={busy} aria-label={t.common.quickActionsLabel} className="relative z-10 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink disabled:cursor-not-allowed data-disabled:cursor-not-allowed">
      <MoreHorizontal size={19} />
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Positioner align="end" sideOffset={6} className="z-80">
        <Menu.Popup data-palette={palette} data-theme={mode} className={`${mode === "dark" ? "dark" : ""} w-53 rounded-xl border border-border-subtle bg-surface p-1.5 text-ink shadow-xl outline-none`}>
          {options.map((option) => <Menu.Item key={option.name} disabled={busy || option.blocked} onClick={(event) => { event.stopPropagation(); option.run(); }}
            aria-describedby={option.blocked ? hintId : undefined} className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium outline-none data-highlighted:bg-accent-soft data-disabled:cursor-not-allowed data-disabled:text-ink-muted">
            {option.name}
          </Menu.Item>)}
          {status === "CONFIRMED" && blocked && <p id={hintId} className="px-2.5 pb-2 text-xs text-ink-secondary">{hint}</p>}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>;
}

function AgendaPaymentState({ appointment, payment, paymentError, onPayments }: Pick<AgendaItemProps, "appointment" | "payment" | "paymentError" | "onPayments">) {
  const { locale, t } = useLocale();
  const copy = agendaStrings(locale);
  const isClubCovered = Boolean(appointment.usesClubBenefit) || appointment.servicePriceInCentsSnapshot === 0;
  if (!onPayments || appointment.status === "CANCELED" || appointment.status === "NO_SHOW" || (appointment.status === "COMPLETED" && isClubCovered)) {
    return null;
  }
  const settled = isAppointmentPaid(payment);
  const unpaidCompleted = isUnpaidCompleted(appointment, payment);
  const format = (amount: number) => formatPriceFromCents(amount, locale, payment?.currency);
  return <div className="relative z-10 flex flex-wrap items-center gap-2 text-xs">
    {paymentError && <span className="text-ink-secondary">{copy.failedPaymentStatus}</span>}
    {settled && payment && <PaidBadge label={`${copy.paid} · ${format(payment.collectedInCents)}`} />}
    {unpaidCompleted && <span className="rounded-md bg-[var(--status-warning-bg)] px-2 py-1 font-semibold text-[var(--status-warning-ink)]">{copy.unpaidCompleted}</span>}
    {payment && !settled && payment.collectedInCents > 0 && <span className="font-medium text-ink-secondary">{copy.received} {format(payment.collectedInCents)}</span>}
    {payment && !settled && payment.openInCents > 0 && <span className="font-medium text-ink-secondary">{copy.balance} {format(payment.openInCents)}</span>}
    {payment && payment.methods.length > 0 && <span className="text-ink-secondary">{payment.methods.map((method) => t.finance.paymentMethods[method]).join(" + ")}</span>}
    <button type="button" onClick={(event) => { event.stopPropagation(); onPayments(); }}
      className={`inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-accent ${unpaidCompleted ? "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)] hover:underline" : "border-border-subtle text-accent hover:bg-accent-soft"}`}>
      <Wallet size={13} aria-hidden="true" />{settled ? copy.viewReceipt : unpaidCompleted || payment?.canCollect ? t.finance.registerReceipt : t.finance.paymentHistory}
    </button>
  </div>;
}

export function WhatsAppLink({
  appointment,
  timezone,
  person,
  companyName,
  reminders,
  bookingAppUrl,
  glyphOnly = false,
}: Pick<AgendaItemProps, "appointment" | "timezone" | "person" | "companyName" | "reminders" | "bookingAppUrl"> & {
  glyphOnly?: boolean;
}) {
  const { locale } = useLocale();
  const copy = agendaStrings(locale);
  const [sending, setSending] = useState(false);
  const draft = buildWhatsAppReminderDraft(appointment, locale, timezone, "reminder", {
    companyName,
    professionalName: person?.name,
    reminders,
    appUrl: bookingAppUrl,
  });
  if (!draft) return null;

  const handleDispatch = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (sending) return;
    setSending(true);
    const isCancelOrNoShow = appointment.status === "CANCELED" || appointment.status === "NO_SHOW";
    try {
      await dispatchInternalWhatsAppMessage({
        to: draft.phone,
        content: draft.message,
        originModule: "AGENDA",
        purpose: isCancelOrNoShow ? "INDIVIDUAL" : "REMINDER",
        contactName: appointment.clientName,
      });
      toast.success(isCancelOrNoShow ? "Aviso enviado via WhatsApp interno!" : "Lembrete enviado via WhatsApp interno!");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Não foi possível enviar a mensagem pelo WhatsApp interno.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <button
      type="button"
      disabled={sending}
      title={copy.whatsapp}
      aria-label={copy.whatsapp}
      data-agenda-quick-action
      onClick={(event) => void handleDispatch(event)}
      className={
        glyphOnly
          ? "relative z-10 inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--brand-whatsapp)] transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
          : "relative z-10 grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-border-subtle bg-surface text-[var(--brand-whatsapp)] transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
      }
    >
      <WhatsAppIcon className="size-3.5" />
    </button>
  );
}

export const AgendaCard = memo(function AgendaCard({ onDetails, ...props }: AgendaItemProps & { onDetails: () => void }) {
  const { locale, t } = useLocale();
  const { mode } = useTheme();
  const copy = agendaStrings(locale);
  const { appointment, timezone, currency, person, commissionLabel, payment, isFirstVisit } = props;
  const start = formatTimeInTimezone(appointment.startsAt, timezone, locale);
  const end = formatTimeInTimezone(appointment.endsAt, timezone, locale);
  const [hoverAnchor, setHoverAnchor] = useState<HoverCardAnchor | null>(null);
  const closeHoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFitIn = Boolean(appointment.isFitIn);
  const isRescheduled = isRescheduledAppointment(appointment);
  const cardStyle = getAgendaCardStyle(appointment, mode === "dark");
  const statusAccent = getAgendaStatusAccent(appointment.status, isFitIn, isRescheduled);
  const secondaryInk = getAgendaSecondaryInk(appointment.status, isFitIn, isRescheduled);
  const cleanNotes = sanitizeCustomerNotes(appointment.notes);
  const isCanceled = appointment.status === "CANCELED";
  const canceledStrike = isCanceled ? "line-through decoration-current/60" : "";

  const clearHoverCloseTimer = () => {
    if (closeHoverTimer.current) {
      clearTimeout(closeHoverTimer.current);
      closeHoverTimer.current = null;
    }
  };

  const scheduleHoverClose = () => {
    clearHoverCloseTimer();
    closeHoverTimer.current = setTimeout(() => {
      setHoverAnchor(null);
    }, 180);
  };

  useEffect(() => () => clearHoverCloseTimer(), []);

  return (
    <article
      id={`appointment-card-${appointment.id}`}
      data-agenda-status={appointment.status}
      data-agenda-fit-in={appointment.isFitIn || undefined}
      data-agenda-card
      style={cardStyle}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        clearHoverCloseTimer();
        const rect = e.currentTarget.getBoundingClientRect();
        setHoverAnchor({ top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right });
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        scheduleHoverClose();
      }}
      className={`group/card relative overflow-visible rounded-[10px] py-3 pr-3 pl-3.5 ${AGENDA_CARD_ELEVATION_CLASS} ${
        isCanceled ? "opacity-75" : ""
      }`}
    >

      {hoverAnchor && (
        <AppointmentHoverCard
          appointment={appointment}
          anchor={hoverAnchor}
          timezone={timezone}
          currency={currency}
          person={person}
          payment={payment}
          isFirstVisit={isFirstVisit}
          isOwner={props.isOwner ?? Boolean(props.onPayments)}
          busy={props.busy}
          actions={props.actions}
          onOpenDetails={() => {
            setHoverAnchor(null);
            onDetails();
          }}
          onPointerEnter={clearHoverCloseTimer}
          onPointerLeave={scheduleHoverClose}
        />
      )}

      <button
        type="button"
        onClick={onDetails}
        aria-label={`${copy.openDetails} · ${appointment.clientName} · ${appointment.serviceNameSnapshot}`}
        className="absolute inset-0 z-1 cursor-pointer rounded-[10px] focus-visible:outline-2 focus-visible:outline-accent"
      />

      {/* Linha principal: avatar profissional, cliente, serviço, horário e badge de status */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {person ? (
            <ProfessionalAvatar
              person={person}
              className="relative z-10 size-8 text-[11px]"
              ringColor={statusAccent}
            />
          ) : (
            <AgendaStatusTile
              status={appointment.status}
              isFitIn={isFitIn}
              isRescheduled={isRescheduled}
            />
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className={`truncate text-[13px] font-semibold ${canceledStrike}`}>
                {appointment.clientName}
              </p>
              {isFitIn && <FitInBadge compact label="Encaixe" />}
              {isRescheduled && (
                <RescheduledBadge compact label={locale === "es" ? "Reprogramado" : "Reagendado"} />
              )}
            </div>
            <div style={{ color: secondaryInk }} className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <AgendaStatusTile
                  status={appointment.status}
                  isFitIn={isFitIn}
                  isRescheduled={isRescheduled}
                  size="sm"
                />
                <span className={`truncate ${canceledStrike}`}>{appointment.serviceNameSnapshot}</span>
              </span>
              {person && (
                <span className="hidden truncate text-[11px] sm:inline">
                  · {person.name}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="relative z-10 flex shrink-0 items-center gap-2">
          <div className="text-right">
            <p className="text-xs font-semibold tabular-nums">
              {start} – {end}
            </p>
            <p style={{ color: secondaryInk }} className="text-[11px] tabular-nums">
              {formatPriceFromCents(appointment.servicePriceInCentsSnapshot, locale, currency)}
              {commissionLabel && <span className="font-semibold"> · {commissionLabel}</span>}
            </p>
          </div>
          <AgendaStatusBadge status={appointment.status} label={t.status[appointment.status]} />
          <WhatsAppLink
            appointment={appointment}
            timezone={timezone}
            person={person}
            companyName={props.companyName}
            reminders={props.reminders}
            bookingAppUrl={props.bookingAppUrl}
            glyphOnly
          />
          <AgendaActions {...props} />
        </div>
      </div>

      {/* Linha secundária opcional: ações de fechamento, notas, cancelamento e pagamento */}
      {(props.onCloseOrder || isReadyToComplete(appointment, props.now) || cleanNotes || appointment.cancellationReason || props.onPayments) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border-subtle/70 pt-2">
          {props.onCloseOrder ? (
            <AwaitingClosureBadge
              label={copy.awaitingClosure}
              actionLabel={copy.closeOrder}
              clientName={appointment.clientName}
              onClick={props.onCloseOrder}
            />
          ) : (
            isReadyToComplete(appointment, props.now) && (
              <button
                type="button"
                disabled={props.busy}
                onClick={(event) => {
                  event.stopPropagation();
                  props.actions.onStatusChange("COMPLETED");
                }}
                className="relative z-10 inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft px-2 text-xs font-semibold text-ink hover:border-accent focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Clock3 size={13} aria-hidden="true" />
                {copy.endedComplete}
              </button>
            )
          )}
          <AgendaPaymentState {...props} />
          {cleanNotes && (
            <p className="flex min-w-0 items-center gap-1.5 text-xs text-ink-secondary">
              <ClipboardList size={13} className="shrink-0 text-accent" />
              <span className="truncate">{cleanNotes}</span>
            </p>
          )}
          {appointment.cancellationReason && (
            <p className="truncate text-xs text-[var(--status-danger-ink)]">
              {appointment.cancellationReason}
            </p>
          )}
        </div>
      )}
    </article>
  );
});

export type QuickRegisterClientInput = {
  name: string;
  phone: string;
  document?: string;
  email?: string;
};

export function AgendaAppointmentDetails({
  onClose,
  error,
  isRegisteredClient,
  onRegisterNewClient,
  onRevertCompleted,
  ...props
}: AgendaItemProps & {
  onClose: () => void;
  error?: string;
  isRegisteredClient?: boolean;
  onRegisterNewClient?: (data: QuickRegisterClientInput) => void;
  onRevertCompleted?: (
    reason: string,
    ownerPassword: string,
  ) => Promise<{ ok: true } | { ok: false; code: string }>;
}) {
  const { locale, t } = useLocale();
  const { mode, palette } = useTheme();
  const isEs = locale === "es";
  const copy = agendaStrings(locale);
  const { appointment, timezone, currency, person, actions, busy, onPayments } = props;
  const isOwner = props.isOwner ?? Boolean(onPayments);
  const isClubCovered = Boolean(appointment.usesClubBenefit) || appointment.servicePriceInCentsSnapshot === 0;
  const isPaid =
    isClubCovered ||
    isAppointmentPaid(props.payment) ||
    Boolean(props.payment && props.payment.openInCents === 0 && props.payment.collectedInCents > 0);
  const router = useRouter();
  const period = `${formatDateTimeInTimezone(appointment.startsAt, timezone, locale)} – ${formatTimeInTimezone(appointment.endsAt, timezone, locale)}`;

  const [auditOpen, setAuditOpen] = useState(false);

  // Estado do registro de auditoria persistido no backend
  const [auditLogs, setAuditLogs] = useState<AppointmentAuditLog[]>([]);
  const [auditLogsVersion, setAuditLogsVersion] = useState(0);

  // Estado do modal de reversão/edição autorizada de agendamento COMPLETED
  const [revertModalOpen, setRevertModalOpen] = useState(false);
  const [revertReason, setRevertReason] = useState("");
  const [revertPassword, setRevertPassword] = useState("");
  const [revertError, setRevertError] = useState("");
  const [reverting, setReverting] = useState(false);

  useEffect(() => {
    if (!auditOpen) return;
    const controller = new AbortController();
    void apiRequest<AppointmentAuditLog[]>(
      `/appointments/${encodeURIComponent(appointment.id)}/audit-logs`,
      { signal: controller.signal },
    )
      .then((rows) => {
        if (!controller.signal.aborted && Array.isArray(rows)) {
          setAuditLogs(rows);
        }
      })
      .catch(() => {
        // Mantém histórico básico se a consulta de auditoria falhar
      });
    return () => controller.abort();
  }, [appointment.id, auditOpen, auditLogsVersion]);

  const handleRevertSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!onRevertCompleted || reverting) return;
    const trimmedReason = revertReason.trim();
    if (trimmedReason.length < 5) {
      setRevertError(
        isEs
          ? "Ingresa un motivo obligatorio (mínimo 5 caracteres)."
          : "Informe um motivo obrigatório (mínimo 5 caracteres).",
      );
      return;
    }
    if (!revertPassword) {
      setRevertError(
        isEs
          ? "Ingresa la contraseña del Dueño/Administrador para autorizar."
          : "Informe a senha do Dono/Administrador para autorizar.",
      );
      return;
    }

    setReverting(true);
    setRevertError("");
    const result = await onRevertCompleted(trimmedReason, revertPassword);
    setReverting(false);

    if (result.ok) {
      setRevertModalOpen(false);
      setRevertReason("");
      setRevertPassword("");
      setAuditLogsVersion((v) => v + 1);
      setAuditOpen(true);
      return;
    }

    if (result.code === "INVALID_OWNER_PASSWORD") {
      setRevertError(
        isEs
          ? "Contraseña de administrador inválida. Intenta nuevamente."
          : "Senha do Dono/Administrador inválida. Tente novamente.",
      );
    } else if (result.code === "APPOINTMENT_HAS_PAID_RECEIPTS") {
      setRevertError(
        isEs
          ? "Esta atención ya tiene pagos liquidados. Reembolsa el recibo antes de revertirla."
          : "Este atendimento já possui pagamentos liquidados. Estorne o recibo antes de reverter.",
      );
    } else {
      setRevertError(
        isEs
          ? "No fue posible revertir la atención. Verifica los datos e intenta nuevamente."
          : "Não foi possível reverter o atendimento. Verifique os dados e tente novamente.",
      );
    }
  };

  // Estado do mini-modal de cadastro rápido de cliente na base CRM
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [registeredAppointmentId, setRegisteredAppointmentId] = useState<string | null>(null);
  const [registerName, setRegisterName] = useState(appointment.clientName);
  const [registerPhone, setRegisterPhone] = useState(appointment.clientPhone ?? "");
  const [registerDocument, setRegisterDocument] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerError, setRegisterError] = useState("");

  const canRegisterClient = typeof isRegisteredClient === "boolean" && Boolean(onRegisterNewClient);
  const effectiveIsRegistered = Boolean(isRegisteredClient) || registeredAppointmentId === appointment.id;

  const openRegisterModal = () => {
    setRegisterName(appointment.clientName);
    setRegisterPhone(appointment.clientPhone ?? "");
    setRegisterDocument("");
    setRegisterEmail("");
    setRegisterError("");
    setRegisterModalOpen(true);
  };

  const handleRegisterSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = registerName.trim();
    const trimmedPhone = registerPhone.trim();
    const phoneDigits = trimmedPhone.replace(/\D/g, "");

    if (!trimmedName) {
      setRegisterError("Informe o nome do cliente.");
      return;
    }
    if (phoneDigits.length < 8) {
      setRegisterError("Informe um telefone/WhatsApp válido com no mínimo 8 dígitos.");
      return;
    }

    onRegisterNewClient?.({
      name: trimmedName,
      phone: trimmedPhone,
      document: registerDocument.trim() || undefined,
      email: registerEmail.trim() || undefined,
    });
    setRegisteredAppointmentId(appointment.id);
    setRegisterModalOpen(false);
  };

  // Estado opcional de programação de retorno / próxima sessão direto nos detalhes do agendamento
  const todayIso = getTodayIsoDateInTimezone(timezone);
  const [returnServices, setReturnServices] = useState<Array<{ id: string; name: string }>>(() =>
    appointment.serviceId
      ? [{ id: appointment.serviceId, name: appointment.serviceNameSnapshot }]
      : [],
  );
  const [returnDraft, setReturnDraft] = useState<ReturnScheduleDraft>(() => ({
    enabled: false,
    daysPreset: 21,
    targetDate: addDaysToIsoDate(todayIso, 21),
    preferredTime: extractLocalTimeInTimezone(appointment.startsAt, timezone),
    serviceId: appointment.serviceId ?? "",
    mode: "REMINDER_ONLY",
    notes: "",
  }));
  const [savingReturn, setSavingReturn] = useState(false);

  useEffect(() => {
    if (!isOwner || !returnDraft.enabled) return;
    const controller = new AbortController();
    void apiRequest<
      Array<{ id: string; name: string; active?: boolean }> | { services?: Array<{ id: string; name: string; active?: boolean }> }
    >("/services", { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const raw = Array.isArray(res) ? res : res?.services ?? [];
        const active = raw.filter((s) => s.active !== false).map((s) => ({ id: s.id, name: s.name }));
        if (active.length > 0) {
          setReturnServices(active);
          setReturnDraft((prev) => ({
            ...prev,
            serviceId: prev.serviceId || appointment.serviceId || active[0]?.id || "",
          }));
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [isOwner, returnDraft.enabled, appointment.serviceId]);

  const handleSaveAppointmentReturn = async () => {
    if (savingReturn || !appointment.clientPhone || !returnDraft.serviceId) return;
    setSavingReturn(true);
    try {
      const returnRes = await createClientReturn({
        clientName: appointment.clientName,
        clientPhone: appointment.clientPhone,
        sourceAppointmentId: appointment.id,
        serviceId: returnDraft.serviceId,
        collaboratorId: appointment.collaboratorId,
        targetDate: returnDraft.targetDate,
        preferredTime:
          returnDraft.mode === "AUTO_PREBOOK" ? returnDraft.preferredTime : null,
        mode: returnDraft.mode,
        notes: returnDraft.notes.trim() || null,
      });
      if (returnRes.fallbackApplied && returnRes.fallbackMessage) {
        toast.warning(returnRes.fallbackMessage);
      } else {
        toast.success(
          returnRes.returnSchedule.mode === "AUTO_PREBOOK"
            ? isEs
              ? "Próxima sesión pre-agendada automáticamente."
              : "Próxima sessão pré-agendada automaticamente!"
            : isEs
              ? "Recordatorio automático de retorno programado."
              : "Lembrete automático de retorno programado!",
        );
      }
      setReturnDraft((prev) => ({ ...prev, enabled: false, notes: "" }));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : isEs
            ? "No fue posible programar el retorno."
            : "Não foi possível programar o retorno.",
      );
    } finally {
      setSavingReturn(false);
    }
  };

  // Regra de negócio: o atendimento só pode ser finalizado após o término previsto do serviço (endsAt)
  const endsAtMs = Date.parse(appointment.endsAt);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [appointment.endsAt]);

  const isBeforeEnd = !Number.isNaN(endsAtMs) && nowMs < endsAtMs;
  const formattedEndTime = formatTimeInTimezone(appointment.endsAt, timezone, locale);
  const blockedFinishMessage = isEs
    ? `Disponible solo después de finalizar la atención (${formattedEndTime})`
    : `Disponível apenas após o término do atendimento (${formattedEndTime})`;

  const whatsAppDraft = buildWhatsAppReminderDraft(appointment, locale, timezone, "reminder", {
    companyName: props.companyName,
    professionalName: person?.name,
    reminders: props.reminders,
    appUrl: props.bookingAppUrl,
  });
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [whatsAppDraftText, setWhatsAppDraftText] = useState("");
  const [whatsAppSending, setWhatsAppSending] = useState(false);
  const [whatsAppError, setWhatsAppError] = useState("");

  const openWhatsAppComposer = () => {
    if (!whatsAppDraft) return;
    setWhatsAppDraftText(whatsAppDraft.message);
    setWhatsAppError("");
    setWhatsAppModalOpen(true);
  };

  const handleSendInternalWhatsApp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!whatsAppDraft || whatsAppSending) return;
    const text = whatsAppDraftText.trim();
    if (!text) {
      setWhatsAppError("Digite a mensagem antes de enviar.");
      return;
    }
    setWhatsAppSending(true);
    setWhatsAppError("");
    try {
      await dispatchInternalWhatsAppMessage({
        to: whatsAppDraft.phone,
        content: text,
        originModule: "AGENDA",
        purpose: isCanceledOrNoShow ? "INDIVIDUAL" : "REMINDER",
        contactName: appointment.clientName,
      });
      toast.success("Mensagem enviada via WhatsApp interno!");
      setWhatsAppModalOpen(false);
    } catch (err) {
      setWhatsAppError(
        err instanceof ApiError
          ? err.message
          : "Não foi possível enviar a mensagem pelo WhatsApp interno.",
      );
    } finally {
      setWhatsAppSending(false);
    }
  };

  const handleCompleteAndInvoice = () => {
    if (!Number.isNaN(endsAtMs) && Date.now() < endsAtMs) return;
    actions.onStatusChange("COMPLETED");
  };

  const isCanceledOrNoShow = appointment.status === "CANCELED" || appointment.status === "NO_SHOW";
  const canComplete = appointment.status === "CONFIRMED";
  // Registrar Pagamento fica opcional apenas para cobrança pendente/avulsa e é ocultado em cancelados, no-show e concluídos cobertos pelo Clube VIP.
  const canRegisterPayment = Boolean(
    isOwner &&
      onPayments &&
      !isPaid &&
      !isCanceledOrNoShow &&
      !(appointment.status === "COMPLETED" && isClubCovered) &&
      !isClubCovered,
  );
  const canMarkNoShow =
    appointment.status !== "COMPLETED" &&
    appointment.status !== "NO_SHOW" &&
    appointment.status !== "CANCELED";
  const canCancel = appointment.status !== "COMPLETED" && appointment.status !== "CANCELED";

  const isUnconfirmedPending =
    appointment.status === "PENDING" || appointment.status === "PENDING_PAYMENT";
  const isPendingExpired = isPendingPastStart(appointment, nowMs);
  const cleanNotes = sanitizeCustomerNotes(appointment.notes);
  const confirmFirstMessage = isEs
    ? "Confirma la cita/presencia del cliente antes de concluir el servicio."
    : "Confirme o agendamento/presença do cliente antes de concluir o serviço.";
  const expiredPendingMessage = isEs
    ? "El horario de esta cita ya pasó sin confirmación del cliente."
    : "O horário deste agendamento já passou sem confirmação do cliente.";

  const footerActions = (
    <div className="space-y-2">
      {isUnconfirmedPending && !isPendingExpired && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--status-info-ink)]">
          <Info size={13} className="shrink-0 text-[var(--status-info)]" aria-hidden="true" />
          <span>{confirmFirstMessage}</span>
        </p>
      )}
      {isUnconfirmedPending && isPendingExpired && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-[var(--status-warning-ink)]">
          <Info size={13} className="shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
          <span>{expiredPendingMessage}</span>
        </p>
      )}
      {canComplete && isBeforeEnd && (
        <p className="flex items-center gap-1.5 text-xs text-ink-muted">
          <Clock size={13} className="shrink-0" aria-hidden="true" />
          <span>{blockedFinishMessage}</span>
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {/* Primário sólido: Confirmar (se PENDING / PENDING_PAYMENT dentro do horário) + Concluir desabilitado até confirmar */}
        {isUnconfirmedPending ? (
          isPendingExpired ? (
            canMarkNoShow ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => actions.onStatusChange("NO_SHOW")}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 text-xs font-semibold text-[var(--status-warning-ink)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:flex-none"
              >
                <UserX size={15} aria-hidden="true" />
                <span>{isEs ? "Marcar inasistencia" : "Marcar Não Compareceu"}</span>
              </button>
            ) : null
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => actions.onStatusChange("CONFIRMED")}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:flex-none"
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>{isEs ? "Confirmar Cita" : "Confirmar Agendamento"}</span>
              </button>
              <button
                type="button"
                disabled
                title={confirmFirstMessage}
                className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-border-subtle bg-subtle px-3.5 text-xs font-semibold text-ink-muted opacity-60 sm:min-h-10"
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>{isEs ? "Completar Atención" : "Concluir Atendimento"}</span>
              </button>
            </>
          )
        ) : canComplete ? (
          <button
            type="button"
            disabled={busy || isBeforeEnd}
            onClick={isBeforeEnd ? undefined : handleCompleteAndInvoice}
            title={isBeforeEnd ? blockedFinishMessage : undefined}
            className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:flex-none"
          >
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>{isEs ? "Completar Atención" : "Concluir Atendimento"}</span>
          </button>
        ) : null}

        {/* Secundário condicional: Registrar Pagamento (oculto quando coberto pelo Clube VIP ou já pago) */}
        {canRegisterPayment && (
          <button
            type="button"
            disabled={busy}
            onClick={onPayments}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10"
          >
            <Wallet size={15} aria-hidden="true" />
            <span>{isEs ? "Registrar Pago" : "Registrar Pagamento"}</span>
          </button>
        )}

        {/* Secundário outline: Enviar WhatsApp interno via MessagingService */}
        {whatsAppDraft && (
          <button
            type="button"
            disabled={busy || whatsAppSending}
            onClick={openWhatsAppComposer}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent sm:min-h-10"
          >
            <WhatsAppIcon className="size-4 text-[var(--brand-whatsapp)]" />
            <span>Enviar WhatsApp</span>
          </button>
        )}

        {/* Menu "⋯": Editar, Cliente Faltou, Cancelar (com confirmação), Histórico */}
        <div className="ml-auto">
          <Menu.Root>
            <Menu.Trigger
              disabled={busy}
              aria-label="Mais ações"
              title="Mais ações"
              className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-xl border border-border-subtle bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:min-w-10"
            >
              <MoreHorizontal size={18} aria-hidden="true" />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={6} className="z-80">
                <Menu.Popup
                  data-palette={palette}
                  data-theme={mode}
                  className={`${mode === "dark" ? "dark" : ""} motion-base-popover w-56 rounded-xl border border-border-subtle bg-surface p-1.5 text-ink shadow-xl outline-none`}
                >
                  {isOwner && actions.onReschedule && appointment.status !== "COMPLETED" && (
                    <Menu.Item
                      onClick={() => actions.onReschedule?.()}
                      className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none data-highlighted:bg-subtle"
                    >
                      <Edit size={14} className="shrink-0 text-ink-secondary" aria-hidden="true" />
                      <span>{isEs ? "Editar cita" : "Editar"}</span>
                    </Menu.Item>
                  )}

                  {isOwner && (
                    <Menu.Item
                      onClick={() => {
                        const clientId = getCanonicalClientId(appointment.clientPhone, appointment.clientName);
                        const query = new URLSearchParams({ phone: appointment.clientPhone, name: appointment.clientName });
                        router.push(`/owner/clients/${clientId}?${query.toString()}`);
                      }}
                      className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none data-highlighted:bg-subtle"
                    >
                      <ExternalLink size={14} className="shrink-0 text-ink-secondary" aria-hidden="true" />
                      <span>{isEs ? "Ficha del cliente" : "Ficha do Cliente"}</span>
                    </Menu.Item>
                  )}

                  {canMarkNoShow && (
                    <Menu.Item
                      disabled={busy}
                      onClick={() => actions.onStatusChange("NO_SHOW")}
                      className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none data-highlighted:bg-subtle data-disabled:cursor-not-allowed data-disabled:opacity-50"
                    >
                      <UserX size={14} className="shrink-0 text-ink-secondary" aria-hidden="true" />
                      <span>Cliente Faltou</span>
                    </Menu.Item>
                  )}

                  <Menu.Item
                    onClick={() => setAuditOpen((prev) => !prev)}
                    className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none data-highlighted:bg-subtle"
                  >
                    <History size={14} className="shrink-0 text-ink-secondary" aria-hidden="true" />
                    <span>{auditOpen ? "Ocultar Histórico" : "Histórico (Registro de Alterações)"}</span>
                  </Menu.Item>

                  {isOwner && appointment.status === "COMPLETED" && onRevertCompleted && (
                    <Menu.Item
                      disabled={busy}
                      onClick={() => {
                        setRevertReason("");
                        setRevertPassword("");
                        setRevertError("");
                        setRevertModalOpen(true);
                      }}
                      className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none data-highlighted:bg-subtle data-disabled:cursor-not-allowed data-disabled:opacity-50"
                    >
                      <ShieldAlert size={14} className="shrink-0 text-[var(--status-warning)]" aria-hidden="true" />
                      <span>{isEs ? "Revertir atención" : "Reverter Atendimento"}</span>
                    </Menu.Item>
                  )}

                  {canCancel && (
                    <Menu.Item
                      disabled={busy}
                      onClick={actions.onCancel}
                      className="mt-1 flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border-t border-border-subtle px-2.5 py-2 pt-2 text-xs font-medium text-[var(--status-danger-ink)] outline-none data-highlighted:bg-subtle data-disabled:cursor-not-allowed data-disabled:opacity-50"
                    >
                      <XCircle size={14} className="shrink-0 text-[var(--status-danger)]" aria-hidden="true" />
                      <span>{isEs ? "Cancelar cita" : "Cancelar"}</span>
                    </Menu.Item>
                  )}
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </div>
      </div>
    </div>
  );

  return (
    <AgendaDialog centered title="Detalhes do Agendamento" footer={footerActions} onClose={onClose}>
      <div className="space-y-4">
        {/* Cabeçalho estruturado: cliente + telefone, serviço, profissional, data/hora, status e valor UMA vez */}
        <div className="space-y-3 rounded-xl border border-border-subtle bg-subtle/40 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-base font-semibold text-ink">
                  {appointment.clientName}
                </h3>
                {canRegisterClient && effectiveIsRegistered && (
                  <span
                    title="Cliente cadastrado na base"
                    aria-label="Cliente cadastrado na base"
                    className="inline-flex shrink-0 items-center text-[var(--status-success)]"
                  >
                    <CheckCircle2 size={15} aria-hidden="true" />
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-xs text-ink-secondary tabular-nums">
                  {appointment.clientPhone || "Sem telefone"}
                </p>
                {canRegisterClient && !effectiveIsRegistered && (
                  <button
                    type="button"
                    onClick={openRegisterModal}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <UserPlus size={12} aria-hidden="true" />
                    <span>Cadastrar cliente</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {appointment.isFitIn && <FitInBadge label={isEs ? "Encaje" : "Encaixe"} />}
              {(isRescheduledAppointment(appointment) ||
                auditLogs.some((log) => log.action?.toUpperCase().includes("RESCHEDUL"))) && (
                <RescheduledBadge label={isEs ? "Reprogramado" : "Reagendado"} />
              )}
              {appointment.awaitingClosure ? (
                <StatusBadge
                  tone="warning"
                  label={copy.awaitingClosure}
                />
              ) : (
                <AgendaStatusBadge
                  status={appointment.status}
                  label={t.status[appointment.status]}
                />
              )}
            </div>
          </div>

          <div className="grid gap-2 border-t border-border-subtle pt-3 text-xs sm:grid-cols-2">
            <div className="min-w-0">
              <p className="font-semibold text-ink">{appointment.serviceNameSnapshot}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-ink-secondary tabular-nums">
                <CalendarClock size={13} className="shrink-0 text-ink-muted" aria-hidden="true" />
                <span>{period}</span>
              </p>
            </div>

            <div className="flex flex-col items-start justify-between gap-1 sm:items-end">
              {person && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                  <ProfessionalAvatar person={person} className="size-5" />
                  <span>{person.name}</span>
                </span>
              )}
              <span className="text-sm font-semibold text-ink tabular-nums">
                {formatPriceFromCents(isClubCovered ? 0 : appointment.servicePriceInCentsSnapshot, locale, currency)}
              </span>
            </div>
          </div>

          {/* Badge discreto de Clube VIP com valor zerado (R$ 0,00) */}
          {isClubCovered && (
            <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 font-semibold text-accent">
                <Crown size={13} className="shrink-0" aria-hidden="true" />
                <span>Coberto pelo Clube VIP</span>
              </span>
              <span className="font-semibold text-ink-secondary tabular-nums">
                {formatPriceFromCents(0, locale, currency)}
              </span>
            </div>
          )}
        </div>

        {/* Observações, motivo de cancelamento e situação financeira (sem duplicar valor) */}
        {appointment.cancellationReason && (
          <div className="rounded-xl border border-border-subtle border-l-[3px] border-l-[var(--status-danger)] bg-subtle/40 px-3.5 py-2.5 text-xs text-ink">
            <span className="font-semibold">Motivo do cancelamento:</span> {appointment.cancellationReason}
          </div>
        )}

        {cleanNotes && (
          <div className="rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs">
            <p className="mb-1 font-semibold text-ink-secondary">Observações</p>
            <p className="whitespace-pre-wrap text-ink">{cleanNotes}</p>
          </div>
        )}

        {!isClubCovered && props.payment && (isPaid || props.payment.collectedInCents > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas/40 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {isPaid && <PaidBadge label={copy.paid} />}
              {!isPaid && props.payment.collectedInCents > 0 && (
                <span className="font-medium text-ink-secondary tabular-nums">
                  {copy.received} {formatPriceFromCents(props.payment.collectedInCents, locale, props.payment.currency)}
                  {props.payment.openInCents > 0 && (
                    <> · {copy.balance} {formatPriceFromCents(props.payment.openInCents, locale, props.payment.currency)}</>
                  )}
                </span>
              )}
              {props.payment.methods.length > 0 && (
                <span className="text-ink-muted">
                  {props.payment.methods.map((method) => t.finance.paymentMethods[method]).join(" + ")}
                </span>
              )}
            </div>
            {onPayments && isPaid && (
              <button
                type="button"
                onClick={onPayments}
                className="cursor-pointer text-xs font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
              >
                {copy.viewReceipt}
              </button>
            )}
          </div>
        )}

        {/* Programação opcional de retorno / próxima sessão direto nos detalhes */}
        {isOwner &&
          appointment.clientPhone &&
          appointment.status !== "CANCELED" &&
          appointment.status !== "NO_SHOW" && (
            <div className="space-y-2">
              <ReturnScheduleFields
                draft={returnDraft}
                onChange={setReturnDraft}
                todayIso={todayIso}
                services={returnServices}
                locale={locale}
                disabled={savingReturn || busy}
              />
              {returnDraft.enabled && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingReturn || busy || !returnDraft.serviceId}
                    onClick={() => void handleSaveAppointmentReturn()}
                    className="min-h-9 cursor-pointer rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingReturn
                      ? isEs
                        ? "Guardando..."
                        : "Salvando..."
                      : isEs
                        ? "Guardar retorno"
                        : "Salvar retorno"}
                  </button>
                </div>
              )}
            </div>
          )}

        {/* Histórico / Registro de Alterações (aberto pelo menu ⋯) */}
        {auditOpen && (
          <section
            aria-label="Registro de Alterações"
            className="space-y-2.5 rounded-xl border border-border-subtle bg-canvas/50 p-3.5 text-xs text-ink-secondary"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <History size={14} aria-hidden="true" />
                Registro de Alterações
              </span>
              <button
                type="button"
                onClick={() => setAuditOpen(false)}
                className="cursor-pointer text-xs font-medium text-ink-muted hover:text-ink"
              >
                Ocultar
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between gap-2">
                <span>{isEs ? "Creado el:" : "Criado em:"}</span>
                <span className="font-mono text-ink tabular-nums">
                  {formatDateTimeInTimezone(appointment.createdAt, timezone, locale)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>{isEs ? "Última actualización:" : "Última atualização:"}</span>
                <span className="font-mono text-ink tabular-nums">
                  {formatDateTimeInTimezone(appointment.updatedAt, timezone, locale)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span>{isEs ? "ID de la cita:" : "ID do agendamento:"}</span>
                <span className="truncate font-mono text-xs text-ink-muted">{appointment.id}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span>{isEs ? "Estado actual:" : "Status atual:"}</span>
                <span className="font-semibold text-ink">{t.status[appointment.status]}</span>
              </div>
            </div>

            {auditLogs.length > 0 && (
              <div className="space-y-1.5 border-t border-border-subtle pt-2">
                <p className="text-xs font-semibold text-ink">
                  {isEs ? "Autorizaciones y Reversiones" : "Autorizações e Reversões"}
                </p>
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="space-y-0.5 rounded-lg border border-border-subtle bg-surface p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold text-ink">
                      <span>
                        {t.status[log.previousStatus]} → {t.status[log.newStatus]}
                      </span>
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {formatDateTimeInTimezone(log.createdAt, timezone, locale)}
                      </span>
                    </div>
                    <p className="text-ink-secondary">
                      <strong className="text-ink">Motivo:</strong> {log.reason}
                    </p>
                    <p className="text-ink-muted">
                      Autorizado por:{" "}
                      <span className="font-semibold text-ink">{log.authorizedByName}</span> (
                      {log.authorizedByRole})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger-ink)]"
          >
            {error}
          </p>
        )}
      </div>

      {whatsAppModalOpen && whatsAppDraft && (
        <AgendaDialog
          centered
          title="Enviar WhatsApp (Interno)"
          closeDisabled={whatsAppSending}
          onClose={() => setWhatsAppModalOpen(false)}
        >
          <form onSubmit={(e) => void handleSendInternalWhatsApp(e)} className="space-y-3">
            <div className="rounded-xl border border-border-subtle bg-subtle/40 px-3 py-2 text-xs text-ink-secondary">
              Destinatário: <strong className="text-ink">{appointment.clientName}</strong>{" "}
              <span className="font-mono">({whatsAppDraft.phone})</span>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="agenda-internal-whatsapp-msg" className="text-xs font-semibold text-ink">
                Mensagem
              </label>
              <textarea
                id="agenda-internal-whatsapp-msg"
                rows={4}
                value={whatsAppDraftText}
                onChange={(e) => setWhatsAppDraftText(e.target.value)}
                disabled={whatsAppSending}
                className="w-full rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm text-ink outline-none focus-visible:border-accent"
              />
            </div>
            {whatsAppError && (
              <p
                role="alert"
                className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-2.5 text-xs text-[var(--status-danger-ink)]"
              >
                {whatsAppError}
              </p>
            )}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={whatsAppSending}
                onClick={() => setWhatsAppModalOpen(false)}
                className="min-h-10 cursor-pointer rounded-xl border border-border-subtle bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={whatsAppSending || !whatsAppDraftText.trim()}
                className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <WhatsAppIcon className="size-3.5" />
                <span>{whatsAppSending ? "Enviando..." : "Enviar agora"}</span>
              </button>
            </div>
          </form>
        </AgendaDialog>
      )}

      {registerModalOpen && (
        <AgendaDialog
          centered
          title="Cadastrar novo cliente"
          onClose={() => setRegisterModalOpen(false)}
        >
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <p className="text-xs text-ink-secondary">
              Salve este cliente na base oficial do CRM para acompanhar histórico, ficha e atendimentos futuros.
            </p>

            <label className="block space-y-1 text-xs font-semibold text-ink">
              <span>Nome *</span>
              <input
                type="text"
                required
                autoFocus
                value={registerName}
                onChange={(event) => {
                  setRegisterName(event.target.value);
                  if (registerError) setRegisterError("");
                }}
                placeholder="Nome completo do cliente"
                className="block min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm font-normal text-ink outline-none focus-visible:border-accent"
              />
            </label>

            <label className="block space-y-1 text-xs font-semibold text-ink">
              <span>WhatsApp / Telefone *</span>
              <input
                type="tel"
                required
                value={registerPhone}
                onChange={(event) => {
                  setRegisterPhone(event.target.value);
                  if (registerError) setRegisterError("");
                }}
                placeholder="+55 11 99999-9999"
                className="block min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm font-normal text-ink outline-none focus-visible:border-accent"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-semibold text-ink">
                <span>CPF / C.I. (opcional)</span>
                <input
                  type="text"
                  value={registerDocument}
                  onChange={(event) => setRegisterDocument(event.target.value)}
                  placeholder="000.000.000-00"
                  className="block min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm font-normal text-ink outline-none focus-visible:border-accent"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-ink">
                <span>E-mail (opcional)</span>
                <input
                  type="email"
                  value={registerEmail}
                  onChange={(event) => setRegisterEmail(event.target.value)}
                  placeholder="cliente@email.com"
                  className="block min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm font-normal text-ink outline-none focus-visible:border-accent"
                />
              </label>
            </div>

            {registerError && (
              <p
                role="alert"
                className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-ink)]"
              >
                {registerError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => setRegisterModalOpen(false)}
                className="min-h-9 cursor-pointer rounded-xl border border-border-subtle bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle transition-colors"
              >
                {copy.cancel}
              </button>
              <button
                type="submit"
                className="min-h-9 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors"
              >
                Salvar Cliente
              </button>
            </div>
          </form>
        </AgendaDialog>
      )}
      {revertModalOpen && (
        <AgendaDialog
          centered
          title={
            isEs
              ? "Autorizar Reversión de Atención Completada"
              : "Autorizar Reversão de Atendimento Concluído"
          }
          closeDisabled={reverting}
          onClose={() => setRevertModalOpen(false)}
        >
          <form onSubmit={handleRevertSubmit} className="space-y-3.5">
            <p className="text-xs text-ink-secondary">
              {isEs
                ? "Esta acción revertirá la atención a Confirmado para permitir edición o corrección. El motivo y tu autorización quedarán registrados en la auditoría."
                : "Esta ação reverterá o atendimento para Confirmado para permitir edição ou correção. O motivo e sua autorização ficarão registrados na auditoria."}
            </p>

            <label className="block space-y-1 text-xs font-semibold text-ink">
              <span>{isEs ? "Motivo obligatorio *" : "Motivo obrigatório *"}</span>
              <textarea
                required
                minLength={5}
                maxLength={500}
                rows={3}
                value={revertReason}
                onChange={(event) => {
                  setRevertReason(event.target.value);
                  if (revertError) setRevertError("");
                }}
                placeholder={
                  isEs
                    ? "Ej.: Concluido por error antes de realizar el servicio..."
                    : "Ex.: Concluído por engano antes do cliente realizar o serviço..."
                }
                className="block w-full rounded-xl border border-border-subtle bg-surface p-3 text-sm font-normal text-ink outline-none focus-visible:border-accent"
              />
            </label>

            <label className="block space-y-1 text-xs font-semibold text-ink">
              <span>
                {isEs
                  ? "Contraseña del Dueño / Administrador *"
                  : "Senha do Dono / Administrador *"}
              </span>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={revertPassword}
                onChange={(event) => {
                  setRevertPassword(event.target.value);
                  if (revertError) setRevertError("");
                }}
                placeholder={isEs ? "Ingresa tu contraseña" : "Digite sua senha"}
                className="block min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm font-normal text-ink outline-none focus-visible:border-accent"
              />
            </label>

            {revertError && (
              <p
                role="alert"
                className="rounded-lg bg-[var(--status-danger-bg)] px-3 py-2 text-xs text-[var(--status-danger-ink)]"
              >
                {revertError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border-subtle">
              <button
                type="button"
                disabled={reverting}
                onClick={() => setRevertModalOpen(false)}
                className="min-h-9 cursor-pointer rounded-xl border border-border-subtle bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-subtle transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                {copy.cancel}
              </button>
              <button
                type="submit"
                disabled={reverting}
                className="min-h-9 cursor-pointer rounded-xl border border-[var(--agenda-pending-border)] bg-[var(--agenda-pending-bg)] px-4 text-xs font-semibold text-[var(--agenda-pending-ink)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reverting
                  ? isEs
                    ? "Autorizando..."
                    : "Autorizando..."
                  : isEs
                    ? "Confirmar Reversión"
                    : "Confirmar Reversão"}
              </button>
            </div>
          </form>
        </AgendaDialog>
      )}
    </AgendaDialog>
  );
}
