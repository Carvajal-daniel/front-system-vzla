"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, HelpCircle, LockKeyhole, Plus, TriangleAlert, X } from "lucide-react";
import {
  agendaClock,
  agendaMonth,
  companyDay,
  findAppointmentConflict,
  formatAgendaDay,
  localDayMinuteToUtcIso,
  overlapsScheduleBlock,
  shiftAgendaDay,
  shiftAgendaMonth,
} from "@/lib/agenda";
import { useLocale } from "@/lib/i18n/locale-context";
import { agendaStrings } from "@/lib/i18n/agenda";
import { useTheme } from "@/lib/theme-context";
import type { Company } from "@/lib/types/auth";
import { formatTimeInTimezone } from "@/lib/format";
import type { Appointment, ScheduleBlock } from "@/lib/types/appointment";
import type { WorkScheduleSlot } from "@/lib/types/team";
import { getCanonicalClientId } from "@/lib/use-clients";
import { AppointmentHoverCard } from "./agenda-card";
import type { AgendaPayment, HoverCardAnchor } from "./agenda-card";
import { ProfessionalAvatar, ProfessionalAvatarStack, type AgendaPerson } from "./agenda-controls";
import { AGENDA_CARD_ELEVATION_CLASS, getAgendaBlockStyle, getAgendaCardStyle } from "./agenda-status";
import { BarberOperationsMenu } from "./barber-operations-menu";
import type { CascadeDelayMinutes } from "@/lib/operations-api";

const arrow = "grid min-h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent lg:min-h-9 lg:min-w-9 lg:size-9";
const closedSurface = "bg-subtle/80";

function formatShortHour(minute: number): string {
  const h = String(Math.floor(minute / 60)).padStart(2, "0");
  return `${h}h`;
}

function formatMinute(minute: number): string {
  const h = String(Math.floor(minute / 60)).padStart(2, "0");
  const m = String(minute % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function parseGridMinute(value?: string | null) {
  if (!value || !/^\d{2}:\d{2}(?::\d{2})?$/.test(value)) return NaN;
  const hour = Number(value.slice(0, 2));
  const minute = Number(value.slice(3, 5));
  return minute < 60 && (hour < 24 || (hour === 24 && minute === 0)) ? hour * 60 + minute : NaN;
}

export function AgendaMonthGrid({ month, selected, today, company, counts, available, booking = false, allowClosedOrBlocked = false, compact = false, onMonth, onSelect, renderDay }: {
  month: string;
  selected?: string;
  today: string;
  company: Company;
  counts?: ReadonlyMap<string, number>;
  available?: ReadonlySet<string>;
  booking?: boolean;
  allowClosedOrBlocked?: boolean;
  compact?: boolean;
  onMonth?: (date: string) => void;
  onSelect: (date: string) => void;
  renderDay?: (date: string) => ReactNode;
}) {
  const { locale } = useLocale();
  const copy = agendaStrings(locale);
  const { start, end, days } = agendaMonth(month);
  const spacious = !!renderDay;
  const sidebar = !spacious && !booking;
  const monthLabel = formatAgendaDay(start, locale, { month: "long", year: "numeric" });
  const legendHint = locale === "es"
    ? "Anillo de acento: hoy · Sólido: seleccionado · Punto neutro: con citas · Tachado: cerrado"
    : "Anel no acento: hoje · Sólido: selecionado · Ponto neutro: com agendamentos · Tachado: empresa fechada";

  return <section aria-label={`${copy.calendar} · ${monthLabel}`} className={spacious ? "min-w-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface" : "min-w-0"}>
    {onMonth && <div className="mb-2 flex items-center justify-between gap-1">
      <div className="flex min-w-0 items-center gap-1">
        <h3 className="min-w-0 truncate text-sm font-semibold text-ink first-letter:uppercase">{monthLabel}</h3>
        {sidebar && (
          <span
            title={legendHint}
            aria-label={legendHint}
            tabIndex={0}
            className="grid size-6 shrink-0 cursor-help place-items-center rounded-md text-ink-muted hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <HelpCircle size={14} aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button type="button" className={compact ? "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent" : arrow} aria-label={copy.previous} onClick={() => onMonth(shiftAgendaMonth(month, -1))}><ChevronLeft size={16} /></button>
        <button type="button" className={compact ? "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent" : arrow} aria-label={copy.next} onClick={() => onMonth(shiftAgendaMonth(month, 1))}><ChevronRight size={16} /></button>
      </div>
    </div>}
    <div className={`grid grid-cols-7 ${spacious ? "border-b border-border-subtle bg-subtle/45" : "gap-0.5"}`}>
      {days.slice(0, 7).map((date) => {
        const narrow = formatAgendaDay(date, locale, { weekday: "narrow" }).toUpperCase();
        const short = formatAgendaDay(date, locale, { weekday: "short" }).replace(/\.$/, "");
        return (
          <div key={date} className={`text-center text-xs font-medium text-ink-muted ${sidebar || compact ? "py-1" : "py-2"}`}>
            {spacious ? (
              <>
                <span className="sm:hidden">{narrow}</span>
                <span className="hidden capitalize sm:inline">{short}</span>
              </>
            ) : (
              narrow
            )}
          </div>
        );
      })}
    </div>
    <div className={`grid grid-cols-7 ${spacious ? "gap-1.5 bg-subtle/45 p-1.5 sm:gap-2 sm:p-2" : "gap-0.5"}`}>
      {days.map((date) => {
        const { closed } = companyDay(company, date);
        const count = counts?.get(date) ?? 0;
        const hasSlot = !closed && (available?.has(date) ?? false);
        const outside = date < start || date >= end;
        const disabled = booking && (
          allowClosedOrBlocked
            ? (outside || date < today)
            : (outside || closed || date < today || (available !== undefined && !hasSlot))
        );
        const active = selected === date;
        const isToday = date === today;
        const label = [formatAgendaDay(date, locale, { dateStyle: "full" }), closed && copy.closed,
          count > 0 && `${count} ${copy.appointments.toLowerCase()}`,
          booking && !closed && available !== undefined && (hasSlot ? copy.available : copy.unavailable)].filter(Boolean).join(" · ");
        const tone = sidebar
          ? active
            ? "bg-accent font-semibold text-accent-ink"
            : isToday
              ? "ring-2 ring-inset ring-accent font-semibold text-ink"
              : closed
                ? "text-ink-muted line-through opacity-55"
                : outside
                  ? "text-ink-muted opacity-55"
                  : "text-ink hover:bg-subtle"
          : spacious
            ? isToday
              ? "bg-accent font-semibold text-accent-ink"
              : closed
                ? `text-ink-muted line-through ${active ? "ring-1 ring-accent" : ""}`
                : active
                  ? "bg-accent-soft font-semibold text-accent ring-1 ring-inset ring-accent/40"
                  : outside
                    ? "text-ink-muted opacity-60"
                    : "text-ink hover:bg-subtle"
            : closed
              ? `bg-subtle/75 text-ink-muted line-through ${active ? "ring-2 ring-accent" : ""}`
              : active
                ? "bg-accent font-semibold text-accent-ink"
                : isToday
                  ? "ring-2 ring-inset ring-accent font-semibold text-ink"
                  : hasSlot
                    ? "bg-accent-soft text-accent"
                    : outside || disabled
                      ? "text-ink-muted"
                      : "text-ink hover:bg-subtle";
        const button = <button key={date} type="button" disabled={disabled} aria-label={label} title={label} data-agenda-date={date} data-closed={closed || undefined}
          aria-pressed={active} aria-current={isToday ? "date" : undefined} onClick={() => onSelect(date)}
          className={`relative flex min-w-0 cursor-pointer items-center justify-center rounded-lg text-xs tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent disabled:cursor-not-allowed ${compact ? "h-8 w-full" : sidebar ? "h-9 w-full sm:h-10 leading-none" : spacious ? "size-7 font-medium" : "h-9 w-full sm:h-10"} ${tone}`}>
          {Number(date.slice(-2))}
          {sidebar ? (
            count > 0 && !closed ? (
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-1 flex justify-center">
                <i className={`size-1 rounded-full ${active ? "bg-accent-ink" : "bg-ink-muted"}`} />
              </span>
            ) : null
          ) : !spacious && count > 0 && !closed ? (
            <span
              aria-hidden="true"
              className={`absolute bottom-0.5 size-1 rounded-full ${
                active ? "bg-accent-ink" : "bg-ink-muted"
              }`}
            />
          ) : !spacious && hasSlot ? (
            <span aria-hidden="true" className={`absolute bottom-0.5 size-1 rounded-full ${active ? "bg-accent-ink" : "bg-accent"}`} />
          ) : null}
        </button>;
        return spacious ? (
          <div
            key={date}
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("button")) return;
              onSelect(date);
            }}
            className={`min-h-20 min-w-0 cursor-pointer rounded-[12px] border p-1.5 transition-colors sm:min-h-32 sm:p-2 ${
              isToday
                ? "border-accent/40 bg-surface"
                : closed
                  ? "border-border-subtle/60 bg-subtle/70"
                  : outside
                    ? "border-border-subtle/50 bg-subtle/35"
                    : "border-border-subtle/80 bg-surface hover:border-border-strong"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              {button}
              {count > 0 && <span className="hidden rounded-full bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted tabular-nums md:inline">{count}</span>}
            </div>
            {renderDay(date)}
          </div>
        ) : button;
      })}
    </div>
  </section>;
}

type CanceledClusterItem = {
  kind: "canceled-cluster";
  id: string;
  startsAt: string;
  endsAt: string;
  items: Appointment[];
};

type CalendarGridRow = Appointment | ScheduleBlock | CanceledClusterItem;

function isCanceledCluster(row: CalendarGridRow): row is CanceledClusterItem {
  return "kind" in row && row.kind === "canceled-cluster";
}

/**
 * Agrupa agendamentos cancelados que se sobrepõem no mesmo horário e coluna em um único
 * item colapsado ("N cancelados") apenas quando houver mais de 3 (> 3) sobrepostos.
 */
function collapseOverlappingCanceled(rows: Appointment[]): (Appointment | CanceledClusterItem)[] {
  const nonCanceled: Appointment[] = [];
  const canceled: Appointment[] = [];
  for (const row of rows) {
    if (row.status === "CANCELED") canceled.push(row);
    else nonCanceled.push(row);
  }
  if (canceled.length <= 3) return rows;

  const sortedCanceled = [...canceled].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const grouped: (Appointment | CanceledClusterItem)[] = [...nonCanceled];
  let cluster: Appointment[] = [];
  let clusterEndMs = -Infinity;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    if (cluster.length <= 3) {
      grouped.push(...cluster);
    } else {
      const startsAt = cluster[0].startsAt;
      const latestEnd = cluster.reduce(
        (maxIso, item) => (Date.parse(item.endsAt) > Date.parse(maxIso) ? item.endsAt : maxIso),
        cluster[0].endsAt,
      );
      grouped.push({
        kind: "canceled-cluster",
        id: `canceled-cluster-${cluster.map((item) => item.id).join("-")}`,
        startsAt,
        endsAt: latestEnd,
        items: cluster,
      });
    }
    cluster = [];
    clusterEndMs = -Infinity;
  };

  for (const item of sortedCanceled) {
    const startMs = Date.parse(item.startsAt);
    const endMs = Date.parse(item.endsAt);
    if (cluster.length === 0 || startMs < clusterEndMs) {
      cluster.push(item);
      clusterEndMs = Math.max(clusterEndMs, endMs);
    } else {
      flushCluster();
      cluster = [item];
      clusterEndMs = endMs;
    }
  }
  flushCluster();
  return grouped;
}

function layoutDay(rows: CalendarGridRow[], date: string, clock: ReturnType<typeof agendaClock>) {
  const groups: { row: CalendarGridRow; start: number; end: number; lane: number }[][] = [];
  let ends: number[] = [];
  let groupEnd = -1;
  const safeRows = (Array.isArray(rows) ? rows : []).filter(
    (row) => row && typeof row.startsAt === "string" && typeof row.endsAt === "string" && !Number.isNaN(Date.parse(row.startsAt)) && !Number.isNaN(Date.parse(row.endsAt)),
  );
  for (const row of safeRows.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))) {
    const from = clock(row.startsAt);
    const to = clock(row.endsAt);
    const start = from.date < date ? 0 : from.minute;
    if (from.date > date || to.date < date || (to.date === date && to.minute === 0 && from.date < date)) continue;
    const end = to.date > date ? 1440 : Math.max(start + 1, to.minute);
    if (start >= groupEnd) {
      ends = [];
      groups.push([]);
      groupEnd = end;
    }
    let lane = ends.findIndex((occupiedUntil) => occupiedUntil <= start);
    if (lane < 0) lane = ends.length;
    ends[lane] = end;
    groupEnd = Math.max(end, groupEnd);
    groups.at(-1)!.push({ row, start, end, lane });
  }
  return groups.flatMap((group) => {
    const lanes = Math.max(...group.map(({ lane }) => lane)) + 1;
    return group.map((entry) => ({ ...entry, width: 100 / lanes }));
  });
}

interface DragState {
  appointment: Appointment;
  originDate: string;
  originMinute: number;
  targetDate: string;
  targetColumn: string;
  targetPersonId: string;
  targetMinute: number;
  duration: number;
  isInvalid: boolean;
  hasAppointmentConflict: boolean;
  invalidReason: string | null;
  pointerX: number;
  pointerY: number;
}

export const AgendaTimeGrid = memo(function AgendaTimeGrid({
  days,
  dayPeople,
  selected,
  today,
  now,
  company,
  byDay,
  appointments,
  blocks,
  workSchedules,
  workSchedulesByPerson,
  slotInterval = 30,
  staff,
  payments,
  firstVisitClientIds,
  blocksReady,
  isOwner = false,
  onSelect,
  renderBlock,
  onInspectCanceled,
  onRescheduleDrop,
  onRescheduleConflict,
  collaboratorId,
  onEmptySlotSelect,
  onCascadeDelay,
  onEmergencyAbsence,
  onBlockSchedule,
  onDeleteBlock,
  operationsBusy = false,
  currency = "BRL",
  actionBusy = false,
  onQuickConfirm,
  onQuickReschedule,
  onQuickCancel,
  onQuickCharge,
  onOpenDetails,
  scrollToNowSignal = 0,
}: {
  days: string[];
  dayPeople?: AgendaPerson[];
  selected: string;
  today: string;
  now: number;
  company: Company;
  byDay: Map<string, Appointment[]>;
  appointments: readonly Appointment[];
  blocks: ScheduleBlock[];
  workSchedules: readonly WorkScheduleSlot[];
  workSchedulesByPerson?: ReadonlyMap<string, WorkScheduleSlot[]>;
  slotInterval?: number;
  staff: ReadonlyMap<string, AgendaPerson>;
  payments?: ReadonlyMap<string, AgendaPayment>;
  firstVisitClientIds?: ReadonlySet<string>;
  blocksReady: boolean;
  isOwner?: boolean;
  onSelect: (date: string) => void;
  renderBlock: (
    appointment: Appointment,
    compact: boolean,
    layout?: { narrow: boolean; short: boolean; durationMinutes: number; heightPx: number },
  ) => ReactNode;
  onInspectCanceled?: (appointment: Appointment) => void;
  onRescheduleDrop?: (appointment: Appointment, targetDate: string, targetMinute: number, targetPersonId: string) => void;
  onRescheduleConflict: () => void;
  collaboratorId?: string;
  onEmptySlotSelect?: (date: string, startMinute: number, endMinute?: number, personId?: string) => void;
  onCascadeDelay?: (person: AgendaPerson, delayMinutes: CascadeDelayMinutes) => void;
  onEmergencyAbsence?: (person: AgendaPerson) => void;
  onBlockSchedule?: (person: AgendaPerson) => void;
  onDeleteBlock?: (block: ScheduleBlock, person: AgendaPerson) => Promise<void> | void;
  operationsBusy?: boolean;
  currency?: string;
  actionBusy?: boolean;
  onQuickConfirm?: (appointment: Appointment) => void;
  onQuickReschedule?: (appointment: Appointment) => void;
  onQuickCancel?: (appointment: Appointment) => void;
  onQuickCharge?: (appointment: Appointment) => void;
  onOpenDetails?: (appointment: Appointment) => void;
  scrollToNowSignal?: number;
}) {
  const { locale } = useLocale();
  const { mode, palette } = useTheme();
  const copy = agendaStrings(locale);
  const viewportRef = useRef<HTMLDivElement>(null);
  const clock = useMemo(() => agendaClock(company.timezone), [company.timezone]);
  // Controla auto-scroll vertical para a hora atual sem interferir no scroll manual do usuário.
  const userScrolledManuallyRef = useRef(false);
  const lastAutoScrollKeyRef = useRef<string | null>(null);
  const lastAutoScrollLayoutRef = useRef<string | null>(null);
  const lastExplicitSignalRef = useRef(0);

  // Estados e referências de arraste (Drag & Drop) com tolerância de > 6px
  const [dragState, setDragState] = useState<DragState | null>(null);
  const dragTargetRef = useRef<DragState | null>(null);
  const [hoveredSlot, setHoveredSlot] = useState<{ column: string; minute: number } | null>(null);
  const [hoveredEvent, setHoveredEvent] = useState<{ appointment: Appointment; anchor: HoverCardAnchor } | null>(null);
  const hoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearHoverCloseTimer = () => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  };
  const scheduleHoverClose = () => {
    clearHoverCloseTimer();
    hoverCloseTimerRef.current = setTimeout(() => {
      setHoveredEvent(null);
    }, 180);
  };
  useEffect(() => () => clearHoverCloseTimer(), []);
  const [openCanceledCluster, setOpenCanceledCluster] = useState<{
    items: Appointment[];
    anchor: HoverCardAnchor;
    title?: string;
  } | null>(null);
  const hasHoveredEvent = hoveredEvent !== null;
  useEffect(() => {
    if (!hasHoveredEvent) return;
    const clearHover = () => setHoveredEvent(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHoveredEvent(null);
    };
    window.addEventListener("scroll", clearHover);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", clearHover);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [hasHoveredEvent]);
  useEffect(() => {
    if (!openCanceledCluster) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenCanceledCluster(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest("[data-agenda-canceled-popover], [data-agenda-canceled-cluster]")) {
        setOpenCanceledCluster(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openCanceledCluster]);
  const dragPendingRef = useRef<{
    appointment: Appointment;
    startX: number;
    startY: number;
    originDate: string;
    originMinute: number;
    duration: number;
  } | null>(null);
  const dragMovedRef = useRef(false);
  const selectionOrigin = useRef<{
    minute: number;
    pointerId: number;
    x: number;
    y: number;
    bounds?: { first: number; last: number; closes: number };
  } | null>(null);
  const [selection, setSelection] = useState<{ column: string; start: number; end: number } | null>(null);

  // Ao trocar de visão: Dia inicia sempre em scrollLeft 0; Semana rola apenas o contêiner para manter hoje/selecionado visível sem ficar atrás da coluna de horas.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    if (days.length < 2) {
      viewport.scrollTo({ left: 0, behavior: "auto" });
      return;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targetDate = days.includes(selected)
      ? selected
      : days.includes(today)
        ? today
        : days[0];

    function revealDay(behavior: ScrollBehavior) {
      if (!viewport || !targetDate) return;
      const button = viewport.querySelector<HTMLElement>(
        `button[data-agenda-date="${targetDate}"]`,
      );
      if (!button) return;
      const gutter =
        viewport.querySelector<HTMLElement>("[data-agenda-gutter]")?.offsetWidth ?? 0;
      const desiredLeft = Math.max(0, button.offsetLeft - gutter);
      const visibleLeft = viewport.scrollLeft;
      const visibleRight = visibleLeft + viewport.clientWidth;
      const buttonRight = button.offsetLeft + button.offsetWidth;
      if (desiredLeft < visibleLeft || buttonRight > visibleRight) {
        viewport.scrollTo({ left: desiredLeft, behavior });
      }
    }

    revealDay(prefersReducedMotion ? "auto" : "smooth");
    const observer = new ResizeObserver(() => revealDay("auto"));
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [days, selected, today]);

  const isWeekView = !dayPeople && days.length > 1;
  const nowInstant = now || Date.now();

  const getPersonDaySchedule = useMemo(() => {
    return (personId: string | undefined, day: string): WorkScheduleSlot | null | undefined => {
      if (!personId || !workSchedulesByPerson) return undefined;
      const personSlots = workSchedulesByPerson.get(personId);
      if (!personSlots || personSlots.length === 0) return undefined;
      const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
      return personSlots.find((s) => s.dayOfWeek === weekday) ?? null;
    };
  }, [workSchedulesByPerson]);

  // Memoiza cálculo das colunas e layout de sobreposição para evitar recalcular no hover/arrasto.
  const columns = useMemo(() => {
    const columnSpecs = dayPeople
      ? dayPeople.map((person) => ({ key: person.id, day: selected, person }))
      : days.map((day) => ({ key: day, day, person: undefined }));

    return columnSpecs.map(({ key, day, person }) => {
      const dayAppointments = byDay.get(day) ?? [];
      const columnBlocks = Array.isArray(blocks) ? blocks : [];
      const filteredBlocks = person
        ? columnBlocks.filter((row) => !row.collaboratorId || row.collaboratorId === person.id)
        : columnBlocks.filter((row) => !row.collaboratorId || (Boolean(collaboratorId) && row.collaboratorId === collaboratorId));
      const columnAppointments = person
        ? dayAppointments.filter((row) => row.collaboratorId === person.id)
        : dayAppointments;
      // Todos os agendamentos (incluindo cancelados) são renderizados como cards normais na grade,
      // preservando suas informações completas com visual vermelho de cancelado.
      const dayInfo = companyDay(company, day);
      const effectivePersonId = person?.id ?? collaboratorId;
      const personSchedule = getPersonDaySchedule(effectivePersonId, day);
      const isOffDuty =
        personSchedule !== undefined &&
        (!personSchedule || !personSchedule.isWorkingDay || !personSchedule.startTime || !personSchedule.endTime);

      // Identifica bloqueio individual ativo cobrindo o horário atual (se hoje) ou o expediente do dia selecionado.
      let activeBlock: ScheduleBlock | null = null;
      if (person) {
        const dayStartMs = Date.parse(localDayMinuteToUtcIso(day, 0, company.timezone));
        const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;
        const personDayBlocks = columnBlocks.filter((row) => {
          if (row.collaboratorId !== person.id) return false;
          const bStart = Date.parse(row.startsAt);
          const bEnd = Date.parse(row.endsAt);
          return bStart < dayEndMs && bEnd > dayStartMs;
        });
        if (day === today) {
          activeBlock =
            personDayBlocks.find((row) => Date.parse(row.startsAt) <= nowInstant && Date.parse(row.endsAt) > nowInstant) ??
            personDayBlocks.find((row) => {
              const bStart = Date.parse(row.startsAt);
              const bEnd = Date.parse(row.endsAt);
              return bEnd - bStart >= 6 * 60 * 60 * 1000 && bEnd > nowInstant;
            }) ??
            null;
        } else {
          activeBlock =
            personDayBlocks.find((row) => Date.parse(row.endsAt) - Date.parse(row.startsAt) >= 6 * 60 * 60 * 1000) ??
            null;
        }
      }

      const activeColumnAppointments = columnAppointments.filter((row) => row.status !== "CANCELED");
      const canceledColumnAppointments = columnAppointments.filter((row) => row.status === "CANCELED");

      return {
        key,
        day,
        person,
        personId: effectivePersonId,
        personSchedule,
        isOffDuty,
        activeBlock,
        ...dayInfo,
        // Bloqueios ficam em camada própria de fundo (z-6).
        blockEvents: layoutDay(filteredBlocks, day, clock),
        // Na visão Dia, cancelados NUNCA entram no cálculo de subcolunas dos ativos:
        // ativos sem simultâneo ativo ocupam 100% da largura; cancelados ficam na camada inferior (z-7).
        events: layoutDay(
          isWeekView ? collapseOverlappingCanceled(columnAppointments) : activeColumnAppointments,
          day,
          clock,
        ),
        canceledEvents: isWeekView
          ? ([] as ReturnType<typeof layoutDay>)
          : layoutDay(collapseOverlappingCanceled(canceledColumnAppointments), day, clock),
      };
    });
  }, [blocks, byDay, clock, collaboratorId, company, dayPeople, days, getPersonDaySchedule, isWeekView, nowInstant, selected, today]);

  const { starts, ends, pixelsPerMinute, height, gridLines, hourLabels } = useMemo(() => {
    const defaultHours = { start: 8 * 60, end: 19 * 60 };
    // Bloqueios de dia inteiro (00:00-23:59) de um profissional não devem esticar o range de horas da grade inteira
    // nem pintar fora do expediente nas colunas dos demais profissionais.
    const intervals = columns.flatMap(({ closed, shifts, events }) => [
      ...events.filter(({ row }) => "serviceId" in row || isCanceledCluster(row)),
      ...(!closed ? shifts.length ? shifts.map(({ start, end }) => ({ start: parseGridMinute(start), end: parseGridMinute(end) })) : [defaultHours] : []),
    ]);
    for (const schedule of workSchedules) {
      const companyHours = company.operatingSchedule?.find((day) => day.dayOfWeek === schedule.dayOfWeek);
      if (!companyHours && schedule.isWorkingDay && days.some((day) => new Date(`${day}T00:00:00Z`).getUTCDay() === schedule.dayOfWeek && !companyDay(company, day).closed)) {
        intervals.push({ start: parseGridMinute(schedule.startTime), end: parseGridMinute(schedule.endTime) });
      }
    }
    let nextStarts = 1440;
    let nextEnds = 0;
    for (const { start, end } of intervals) {
      if (start < end) {
        nextStarts = Math.min(nextStarts, start);
        nextEnds = Math.max(nextEnds, end);
      }
    }
    if (nextStarts >= nextEnds) {
      ({ start: nextStarts, end: nextEnds } = defaultHours);
    }
    // Escala vertical adaptada ao intervalo da grade para que atendimentos de 30-40 min exibam
    // cliente, serviço, horário e status com folga e slots menores (5/10/15 min) permaneçam clicáveis.
    const nextPixelsPerMinute =
      slotInterval <= 5 ? 5.6 : slotInterval <= 10 ? 3.6 : slotInterval <= 15 ? 3 : 2.8;
    const nextHeight = (nextEnds - nextStarts) * nextPixelsPerMinute;
    const nextGridLines: number[] = [];
    for (let minute = Math.floor(nextStarts / slotInterval) * slotInterval + slotInterval; minute < nextEnds; minute += slotInterval) {
      nextGridLines.push(minute);
    }
    const nextHourLabels = [nextStarts, ...Array.from({ length: 24 }, (_, hour) => hour * 60)
      .filter((minute) => minute - nextStarts >= 15 && nextEnds - minute >= 20)];
    return {
      starts: nextStarts,
      ends: nextEnds,
      pixelsPerMinute: nextPixelsPerMinute,
      height: nextHeight,
      gridLines: nextGridLines,
      hourLabels: nextHourLabels,
    };
  }, [columns, company, days, slotInterval, workSchedules]);
  const current = now ? clock(now) : null;
  const showNowIndicator = Boolean(
    current && days.includes(current.date) && current.minute >= starts && current.minute < ends,
  );
  const currentMinute = current?.minute ?? null;
  const daysKey = days.join(",");

  // Marca interação manual do usuário no container da grade para nunca "prender" ou sobrescrever o scroll.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const markManualScroll = () => {
      userScrolledManuallyRef.current = true;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "PageUp" ||
        event.key === "PageDown" ||
        event.key === "Home" ||
        event.key === "End" ||
        event.key === " "
      ) {
        userScrolledManuallyRef.current = true;
      }
    };
    viewport.addEventListener("wheel", markManualScroll, { passive: true });
    viewport.addEventListener("touchstart", markManualScroll, { passive: true });
    viewport.addEventListener("pointerdown", markManualScroll, { passive: true });
    viewport.addEventListener("keydown", onKeyDown);
    return () => {
      viewport.removeEventListener("wheel", markManualScroll);
      viewport.removeEventListener("touchstart", markManualScroll);
      viewport.removeEventListener("pointerdown", markManualScroll);
      viewport.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Rola automaticamente a grade vertical para centralizar a linha da hora atual (~1h45m de folga acima)
  // ao abrir a Agenda em Dia/Semana na data de hoje, após F5, ao recarregar dados ou ao clicar em "Hoje".
  useEffect(() => {
    if (!showNowIndicator || currentMinute === null) return;
    const autoScrollKey = `${isWeekView ? "week" : "day"}:${daysKey}:${scrollToNowSignal}`;
    const layoutSignature = `${starts}:${pixelsPerMinute}`;
    const isNewTrigger = lastAutoScrollKeyRef.current !== autoScrollKey;

    if (isNewTrigger) {
      userScrolledManuallyRef.current = false;
    } else if (
      userScrolledManuallyRef.current ||
      lastAutoScrollLayoutRef.current === layoutSignature
    ) {
      return;
    }

    const isExplicitTrigger =
      scrollToNowSignal > 0 && scrollToNowSignal !== lastExplicitSignalRef.current;

    const rafId = window.requestAnimationFrame(() => {
      const viewport = viewportRef.current;
      if (!viewport || viewport.clientHeight <= 0) return;

      const headerHeight =
        viewport.querySelector<HTMLElement>("[data-agenda-sticky-header]")?.offsetHeight ?? 56;
      const visibleHeight = Math.max(0, viewport.clientHeight - headerHeight);
      const nowY = (currentMinute - starts) * pixelsPerMinute;
      // Margem superior confortável (~1h45m antes da hora atual, limitada a 45% da área visível).
      const topMargin = Math.min(visibleHeight * 0.45, 105 * pixelsPerMinute);
      const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
      const targetTop = Math.max(0, Math.min(maxScrollTop, nowY - topMargin));

      if (isExplicitTrigger) {
        const prefersReducedMotion =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        viewport.scrollTo({
          top: targetTop,
          behavior: prefersReducedMotion ? "auto" : "smooth",
        });
      } else {
        // Na montagem/F5/troca de visão, posiciona diretamente para não cancelar o scroll horizontal suave da Semana.
        viewport.scrollTop = targetTop;
      }

      lastAutoScrollKeyRef.current = autoScrollKey;
      lastAutoScrollLayoutRef.current = layoutSignature;
      lastExplicitSignalRef.current = scrollToNowSignal;
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [currentMinute, daysKey, isWeekView, pixelsPerMinute, scrollToNowSignal, showNowIndicator, starts]);
  // Todas as colunas de profissionais na visão Dia têm exatamente a mesma largura (mín. 260px).
  // Simultâneos dividem a largura internamente em subcolunas sem alargar a coluna de um profissional.
  const dayColMinWidth = 260;
  const gridStyle = isWeekView
    ? { gridTemplateColumns: `var(--agenda-hours-w) repeat(${columns.length}, minmax(132px, 1fr))` }
    : { gridTemplateColumns: `var(--agenda-hours-w) repeat(${columns.length}, minmax(${dayColMinWidth}px, 1fr))` };
  const innerMinWidth = isWeekView
    ? `calc(var(--agenda-hours-w) + ${columns.length} * 132px)`
    : `calc(var(--agenda-hours-w) + ${columns.length} * ${dayColMinWidth}px)`;

  function dayRanges(day: string, personId?: string) {
    const { closed, shifts } = companyDay(company, day);
    if (closed) return [];
    const companyRanges = shifts.length
      ? shifts.map(({ start, end }) => ({
          start: parseGridMinute(start),
          end: parseGridMinute(end),
        }))
      : [{ start: starts, end: ends }];

    const personSchedule = getPersonDaySchedule(personId, day);
    if (personSchedule === undefined) return companyRanges;
    if (!personSchedule || !personSchedule.isWorkingDay || !personSchedule.startTime || !personSchedule.endTime) {
      return [];
    }

    const workStart = parseGridMinute(personSchedule.startTime);
    const workEnd = parseGridMinute(personSchedule.endTime);
    if (!(workStart < workEnd)) return [];

    const breakStart = parseGridMinute(personSchedule.breakStart ?? personSchedule.breakStartTime);
    const breakEnd = parseGridMinute(personSchedule.breakEnd ?? personSchedule.breakEndTime);
    const hasBreak = Number.isFinite(breakStart) && Number.isFinite(breakEnd) && breakStart < breakEnd;

    const personSlices = hasBreak
      ? [
          { start: workStart, end: breakStart },
          { start: breakEnd, end: workEnd },
        ]
      : [{ start: workStart, end: workEnd }];

    const intersected: { start: number; end: number }[] = [];
    for (const c of companyRanges) {
      for (const p of personSlices) {
        const s = Math.max(c.start, p.start);
        const e = Math.min(c.end, p.end);
        if (s < e) intersected.push({ start: s, end: e });
      }
    }
    return intersected;
  }

  function shiftAt(day: string, minute: number, personId?: string) {
    return dayRanges(day, personId).find(({ start, end }) => minute >= start && minute < end);
  }

  // Handlers globais de ponteiro para cálculo de arrasto e soltura
  function handleEventPointerDown(e: React.PointerEvent, appointment: Appointment) {
    if (!isOwner || !blocksReady || e.button !== 0 || dragPendingRef.current) return;
    if ((e.target as Element).closest("[data-agenda-quick-action]")) return;
    // Trava operacional: bloqueia arraste de atendimentos finalizados/cancelados/no-show ou que já iniciaram (startsAt <= now).
    if (
      appointment.status !== "PENDING" &&
      appointment.status !== "PENDING_PAYMENT" &&
      appointment.status !== "CONFIRMED"
    ) {
      return;
    }
    if (Date.parse(appointment.startsAt) <= (now || Date.now())) return;
    setHoveredSlot(null);
    setHoveredEvent(null);
    const pointerId = e.pointerId;

    const from = clock(appointment.startsAt);
    dragPendingRef.current = {
      appointment,
      startX: e.clientX,
      startY: e.clientY,
      originDate: from.date,
      originMinute: from.minute,
      duration: appointment.serviceDurationMinutesSnapshot,
    };
    dragMovedRef.current = false;

    function onPointerMove(moveEvent: PointerEvent) {
      if (moveEvent.pointerId !== pointerId || !dragPendingRef.current) return;
      const dist = Math.hypot(
        moveEvent.clientX - dragPendingRef.current.startX,
        moveEvent.clientY - dragPendingRef.current.startY,
      );

      // Limiar estrito: só ativa arrasto se mover mais de 6px
      if (!dragMovedRef.current && dist <= 6) return;
      dragMovedRef.current = true;
      document.body.style.userSelect = "none";

      const columnEls = viewportRef.current?.querySelectorAll<HTMLElement>("[data-agenda-column-day]");
      if (!columnEls || columnEls.length === 0) return;

      let targetEl: HTMLElement | null = null;
      for (const col of columnEls) {
        const rect = col.getBoundingClientRect();
        if (moveEvent.clientX >= rect.left && moveEvent.clientX <= rect.right) {
          targetEl = col;
          break;
        }
      }

      // Se saiu das colunas lateralmente, fixa na primeira ou na última
      if (!targetEl) {
        const first = columnEls[0];
        const last = columnEls[columnEls.length - 1];
        if (moveEvent.clientX < first.getBoundingClientRect().left) targetEl = first;
        else targetEl = last;
      }

      const targetDay = targetEl.getAttribute("data-agenda-column-day") ?? dragPendingRef.current.originDate;
      const targetColumn = targetEl.getAttribute("data-agenda-column-key") ?? targetDay;
      const targetPersonId = targetEl.getAttribute("data-agenda-column-person") ?? appointment.collaboratorId;
      const rect = targetEl.getBoundingClientRect();
      const relY = moveEvent.clientY - rect.top;
      const rawMinute = starts + (relY / pixelsPerMinute);

      let snappedMinute = Math.round(rawMinute / slotInterval) * slotInterval;
      const duration = dragPendingRef.current.duration;
      const ranges = dayRanges(targetDay, targetPersonId);
      const firstSlot = Math.ceil((ranges[0]?.start ?? starts) / slotInterval) * slotInterval;
      const lastSlot = Math.floor(((ranges.at(-1)?.end ?? ends) - duration) / slotInterval) * slotInterval;
      snappedMinute = Math.max(firstSlot, Math.min(lastSlot, snappedMinute));
      const fitsShift = ranges.some(({ start, end }) => snappedMinute >= start && snappedMinute + duration <= end);
      const targetIso = localDayMinuteToUtcIso(targetDay, snappedMinute, company.timezone);
      const targetStart = Date.parse(targetIso);
      const targetEnd = targetStart + duration * 60_000;
      const isPast = targetStart <= Date.now();
      const isBlocked = overlapsScheduleBlock(blocks, targetStart, targetEnd, targetPersonId);
      const conflict = findAppointmentConflict(appointments, { id: appointment.id, collaboratorId: targetPersonId }, targetStart, targetEnd);
      const targetPersonSchedule = getPersonDaySchedule(targetPersonId, targetDay);
      const targetOffDuty =
        targetPersonSchedule !== undefined &&
        (!targetPersonSchedule || !targetPersonSchedule.isWorkingDay);
      const invalidReason = conflict ? copy.appointmentConflict(conflict.clientName)
        : targetOffDuty ? "Ausente / Folga" : !ranges.length ? copy.closedDay : isBlocked || !fitsShift ? copy.blockedTime : isPast ? copy.pastTime : null;

      const target = {
        appointment: dragPendingRef.current.appointment,
        originDate: dragPendingRef.current.originDate,
        originMinute: dragPendingRef.current.originMinute,
        targetDate: targetDay,
        targetColumn,
        targetPersonId,
        targetMinute: snappedMinute,
        duration,
        isInvalid: invalidReason !== null,
        hasAppointmentConflict: Boolean(conflict),
        invalidReason,
        pointerX: moveEvent.clientX,
        pointerY: moveEvent.clientY,
      };
      dragTargetRef.current = target;
      setDragState(target);
    }

    function endDrag(event: PointerEvent) {
      if (event.pointerId !== pointerId) return;
      if (event.type === "pointerup" && dragMovedRef.current) onPointerMove(event);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      document.body.style.userSelect = "";

      const target = dragTargetRef.current;
      if (event.type === "pointerup" && target &&
        (target.targetDate !== target.originDate || target.targetMinute !== target.originMinute || target.targetPersonId !== target.appointment.collaboratorId)) {
        if (target.hasAppointmentConflict) onRescheduleConflict();
        else if (!target.isInvalid) onRescheduleDrop?.(target.appointment, target.targetDate, target.targetMinute, target.targetPersonId);
      }
      setDragState(null);
      dragTargetRef.current = null;
      dragPendingRef.current = null;
      setTimeout(() => {
        dragMovedRef.current = false;
      }, 50);
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }

  function availableSlot(day: string, minute: number, personId?: string, minimumStart = now) {
    const closes = shiftAt(day, minute, personId)?.end;
    if (closes === undefined) return false;
    const start = Date.parse(localDayMinuteToUtcIso(day, minute, company.timezone));
    const end = Date.parse(localDayMinuteToUtcIso(day, Math.min(minute + slotInterval, closes), company.timezone));
    // Garante que horários anteriores à hora atual nunca exibam o botão fantasma "+ HH:mm" nem aceitem clique.
    const effectiveMinimum = Math.max(minimumStart || 0, nowInstant);
    return start > effectiveMinimum
      && !overlapsScheduleBlock(blocks, start, end, personId)
      && !appointments.some((row) =>
        (!personId || row.collaboratorId === personId)
        && (row.status === "PENDING" || row.status === "PENDING_PAYMENT" || row.status === "CONFIRMED" || row.status === "COMPLETED")
        && Date.parse(row.startsAt) < end && Date.parse(row.endsAt) > start,
      );
  }

  function minuteAtPointer(event: React.PointerEvent<HTMLDivElement>) {
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top;
    return Math.floor((starts + y / pixelsPerMinute) / slotInterval) * slotInterval;
  }

  function freeBounds(day: string, anchor: number, personId: string | undefined, minimumStart: number) {
    let first = anchor;
    let last = anchor;
    const { start, end } = shiftAt(day, anchor, personId) ?? { start: anchor, end: anchor };
    while (first - slotInterval >= start && availableSlot(day, first - slotInterval, personId, minimumStart)) first -= slotInterval;
    while (last + slotInterval < end && availableSlot(day, last + slotInterval, personId, minimumStart)) last += slotInterval;
    return { first, last, closes: end };
  }

  function selectionRange(anchor: number, minute: number, { first, last, closes }: { first: number; last: number; closes: number }) {
    const edge = Math.max(first, Math.min(last, minute));
    return { start: Math.min(anchor, edge), end: Math.min(Math.max(anchor, edge) + slotInterval, closes) };
  }

  function clearSelection() {
    selectionOrigin.current = null;
    setSelection(null);
  }

  return <div ref={viewportRef} onScroll={() => { if (hoveredEvent) setHoveredEvent(null); }}
    className={`relative min-h-0 min-w-0 [--agenda-hours-w:44px] sm:[--agenda-hours-w:56px] [--agenda-day-col-w:180px] sm:[--agenda-day-col-w:180px] scroll-pl-[var(--agenda-hours-w)] snap-x snap-proximity overflow-x-auto overflow-y-auto overscroll-x-contain overscroll-y-contain rounded-2xl border border-border-subtle bg-surface ${isOwner ? "flex-1" : "max-h-[72dvh]"}`} tabIndex={0} aria-label={copy.calendar}>
    <div style={{ minWidth: innerMinWidth }}>
      <div data-agenda-sticky-header className="sticky top-0 z-20 grid border-b border-border-subtle bg-surface" style={gridStyle}>
        <div data-agenda-gutter aria-hidden="true" className="sticky left-0 z-30 border-r border-slate-300/85 bg-surface dark:border-white/15" />
        {columns.map(({ key, day, closed, person, activeBlock, isOffDuty }) => person ? (
          <div
            key={key}
            className={`snap-start flex min-w-0 items-center gap-2 overflow-hidden border-l border-slate-300/85 px-2.5 py-2 dark:border-white/15 ${
              activeBlock
                ? "bg-[color-mix(in_srgb,var(--status-danger)_10%,transparent)]"
                : isOffDuty
                  ? "bg-subtle/75"
                  : ""
            }`}
          >
            <ProfessionalAvatar person={person} className="size-7" />
            <div className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-ink" title={person.name}>{person.name}</span>
              {isOffDuty && !closed && (
                <span className="inline-block rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted border border-border-subtle">
                  Folga
                </span>
              )}
            </div>
            {isOwner && onCascadeDelay && onEmergencyAbsence && (
              <BarberOperationsMenu
                person={person}
                disabled={operationsBusy}
                activeBlock={activeBlock}
                timezone={company.timezone}
                locale={locale}
                onCascadeDelay={onCascadeDelay}
                onEmergencyAbsence={onEmergencyAbsence}
                onBlockSchedule={onBlockSchedule}
                onDeleteBlock={onDeleteBlock}
              />
            )}
          </div>
        ) : <button key={key} data-agenda-date={day} type="button" onClick={() => onSelect(day)} aria-pressed={day === selected}
          className={`snap-start flex min-h-14 cursor-pointer items-center justify-center gap-2 border-l border-slate-300/85 px-2 text-sm transition-colors hover:bg-subtle dark:border-white/15 ${closed || isOffDuty ? `${closedSurface} text-ink-muted` : "text-ink-secondary"} ${closed ? "line-through" : ""}`}>
          <span className="min-w-0 truncate capitalize" title={closed ? copy.closed : isOffDuty ? "Ausente / Folga" : undefined}>{formatAgendaDay(day, locale, { weekday: "short" })}</span>
          <strong className={`grid size-7 shrink-0 place-items-center rounded-lg tabular-nums ${day === today && !closed ? "bg-accent text-accent-ink" : day === selected ? "ring-1 ring-current" : ""}`}>{Number(day.slice(-2))}</strong>
          {isOffDuty && !closed && (
            <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted border border-border-subtle">
              Folga
            </span>
          )}
        </button>)}
      </div>

      <div className="isolate grid" style={gridStyle}>
        <div className="sticky left-0 z-15 select-none border-r border-slate-300/85 bg-surface dark:border-white/15" aria-hidden="true" style={{ height }}>
          {hourLabels.map((minute) => <div key={minute} className="absolute inset-x-0 pr-1.5 pt-1 text-right text-xs tabular-nums text-ink-muted sm:pr-2" style={{ top: (minute - starts) * pixelsPerMinute }}>
            <span className="sm:hidden">{formatShortHour(minute)}</span>
            <span className="hidden sm:inline">{formatMinute(minute)}</span>
          </div>)}
          <div className="absolute inset-x-0 bottom-0 pb-0.5 pr-1.5 text-right text-xs tabular-nums text-ink-muted sm:pr-2">
            <span className="sm:hidden">{formatShortHour(ends)}</span>
            <span className="hidden sm:inline">{formatMinute(ends)}</span>
          </div>
          {showNowIndicator && current && (
            <span
              className="pointer-events-none absolute right-0 z-20 size-2 translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
              style={{ top: (current.minute - starts) * pixelsPerMinute }}
            />
          )}
        </div>

        {columns.map(({ key, day, person, personId, closed, isOffDuty, shifts, blockEvents, events: dayEvents, canceledEvents }) => {
          const columnDisabled = closed || isOffDuty;
          return (
          <div
            key={key}
            data-agenda-column-day={day}
            data-agenda-column-key={key}
            data-agenda-column-person={person?.id}
            data-off-duty={isOffDuty || undefined}
            className={`snap-start relative isolate overflow-visible border-l border-slate-300/85 dark:border-white/15 ${isOwner ? "select-none" : ""} ${columnDisabled ? closedSurface : ""} ${
              isOwner && !dragState ? hoveredSlot?.column === key && !columnDisabled ? "cursor-pointer" : "cursor-not-allowed" : ""
            }`}
            role={person ? "group" : undefined}
            aria-label={person ? (closed ? `${person.name} · ${copy.closed}` : isOffDuty ? `${person.name} · Ausente / Folga` : person.name) : closed ? copy.closed : isOffDuty ? "Ausente / Folga" : undefined}
            style={{ height }}
            onPointerMove={(e) => {
              const origin = selectionOrigin.current;
              if (origin?.pointerId === e.pointerId) {
                if (e.pointerType === "mouse" && Math.abs(e.clientY - origin.y) > 6) {
                  origin.bounds ??= freeBounds(day, origin.minute, personId, Date.now());
                  setSelection({ column: key, ...selectionRange(origin.minute, minuteAtPointer(e), origin.bounds) });
                }
                return;
              }
              if (!isOwner || !blocksReady || columnDisabled || dragState !== null) {
                if (hoveredSlot) setHoveredSlot(null);
                return;
              }
              if ((e.target as HTMLElement).closest("[data-agenda-event-wrapper], [data-agenda-schedule-block], [data-agenda-canceled-badge]")) {
                if (hoveredSlot) setHoveredSlot(null);
                return;
              }
              const snappedMinute = minuteAtPointer(e);
              if (!availableSlot(day, snappedMinute, personId)) {
                if (hoveredSlot) setHoveredSlot(null);
                return;
              }
              if (!hoveredSlot || hoveredSlot.column !== key || hoveredSlot.minute !== snappedMinute) {
                setHoveredSlot({ column: key, minute: snappedMinute });
              }
            }}
            onPointerLeave={() => {
              if (hoveredSlot) setHoveredSlot(null);
            }}
            onPointerDown={(e) => {
              if (e.button !== 0 || !isOwner || !blocksReady || columnDisabled || !onEmptySlotSelect || selectionOrigin.current) return;
              if ((e.target as HTMLElement).closest("[data-agenda-event-wrapper], [data-agenda-schedule-block], [data-agenda-canceled-badge]")) return;
              const minute = minuteAtPointer(e);
              if (!availableSlot(day, minute, personId, Date.now())) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              selectionOrigin.current = { minute, pointerId: e.pointerId, x: e.clientX, y: e.clientY };
              setHoveredSlot(null);
              setHoveredEvent(null);
            }}
            onPointerUp={(e) => {
              const origin = selectionOrigin.current;
              if (origin?.pointerId !== e.pointerId) return;
              clearSelection();
              const minimumStart = Date.now();
              if (!blocksReady || columnDisabled || !availableSlot(day, origin.minute, personId, minimumStart)) return;
              const moved = Math.abs(e.clientY - origin.y) > 6;
              if (e.pointerType === "mouse" && moved) {
                const { start, end } = selectionRange(origin.minute, minuteAtPointer(e), freeBounds(day, origin.minute, personId, minimumStart));
                onEmptySlotSelect?.(day, start, end, personId);
              } else if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 6) {
                onEmptySlotSelect?.(day, origin.minute, undefined, personId);
              }
            }}
            onLostPointerCapture={(e) => {
              if (selectionOrigin.current?.pointerId === e.pointerId) clearSelection();
            }}
          >
            {selection?.column === key && (
              <div className="pointer-events-none absolute inset-x-1 z-10 flex flex-col justify-between overflow-hidden rounded-md border border-accent bg-accent-soft text-xs font-semibold tabular-nums text-ink"
                style={{ top: (selection.start - starts) * pixelsPerMinute, height: (selection.end - selection.start) * pixelsPerMinute }}>
                <span className="px-2">{formatMinute(selection.start)}</span>
                <span className="bg-accent/15 px-2">{formatMinute(selection.end)}</span>
              </div>
            )}
            {/* Feedback sutil de hover com ícone + e horário em slots livres */}
            {blocksReady && !columnDisabled && hoveredSlot?.column === key && !dragState && availableSlot(day, hoveredSlot.minute, personId) && (
              <div
                className="pointer-events-none absolute inset-x-1 z-5 flex items-center gap-1.5 rounded-lg border border-dashed border-accent/45 bg-accent/8 px-2 text-xs font-semibold text-accent"
                style={{
                  top: (hoveredSlot.minute - starts) * pixelsPerMinute,
                  height: Math.min(slotInterval, (shiftAt(day, hoveredSlot.minute, personId)?.end ?? hoveredSlot.minute) - hoveredSlot.minute) * pixelsPerMinute,
                }}
              >
                <Plus size={13} className="shrink-0" />
                <span className="tabular-nums">{formatMinute(hoveredSlot.minute)}</span>
              </div>
            )}

            {isOffDuty && !closed && (
              <div className="pointer-events-none sticky top-1/2 z-5 flex -translate-y-1/2 justify-center px-2">
                <span className="rounded-md border border-border-subtle bg-surface/90 px-2.5 py-1 text-xs font-semibold text-ink-muted shadow-xs">
                  Ausente / Folga
                </span>
              </div>
            )}

            {/* Sombreamento sutil (apenas ~3% mais escuro) para horários passados atrás das linhas da grade */}
            {(() => {
              const pastMinutes =
                day < today
                  ? ends - starts
                  : current?.date === day
                    ? Math.max(0, Math.min(ends, current.minute) - starts)
                    : 0;
              if (pastMinutes <= 0) return null;
              return (
                <div
                  aria-hidden="true"
                  data-agenda-past-overlay
                  className="pointer-events-none absolute inset-x-0 top-0 z-0 bg-black/[0.03] dark:bg-white/[0.03]"
                  style={{ height: pastMinutes * pixelsPerMinute }}
                />
              );
            })()}

            {!closed && shifts.length > 0 && [...shifts, { start: "" }].map(({ start }, index) => {
              const from = index === 0 ? starts : parseGridMinute(shifts[index - 1].end);
              const to = index === shifts.length ? ends : parseGridMinute(start);
              if (to <= from) return null;
              const isBreak = index > 0 && index < shifts.length;
              return <div key={index} aria-hidden={!isBreak} aria-label={isBreak ? copy.blockedTime : undefined}
                className={`pointer-events-none absolute inset-x-0 z-[1] bg-subtle/80 ${isBreak ? "border-y border-border-subtle" : ""}`}
                style={{ top: (from - starts) * pixelsPerMinute, height: (to - from) * pixelsPerMinute }} />;
            })}

            {/* Linhas horizontais da grade bem suaves, sempre acima do sombreamento passado (z-[2]) e atrás dos cards (z-10) */}
            {gridLines.map((minute) => (
              <div
                key={minute}
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 z-[2] border-t ${
                  minute % 60 === 0
                    ? "border-slate-200/80 dark:border-white/[0.08]"
                    : "border-slate-200/45 dark:border-white/[0.04]"
                }`}
                style={{ top: (minute - starts) * pixelsPerMinute }}
              />
            ))}

            {/* Linha do "agora": fina, no acento, atrás dos cards (z-5 < z-10) para nunca cortar texto */}
            {current?.date === day && current.minute >= starts && current.minute < ends && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 z-5 border-t border-accent"
                style={{ top: (current.minute - starts) * pixelsPerMinute }}
              />
            )}

            {/* Pré-visualização do slot de destino durante o arrasto */}
            {dragState && dragState.targetColumn === key && (
              <div
                className={`pointer-events-none absolute inset-x-1 z-25 flex flex-col justify-center rounded-lg border-2 border-dashed p-1.5 text-xs font-semibold shadow-sm transition-colors ${
                  dragState.isInvalid
                    ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]"
                    : "border-accent bg-accent-soft text-ink"
                }`}
                style={{
                  top: (dragState.targetMinute - starts) * pixelsPerMinute,
                  height: Math.max(26, dragState.duration * pixelsPerMinute),
                }}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {dragState.isInvalid && <TriangleAlert size={14} aria-hidden="true" className="shrink-0" />}
                  <span className="truncate">
                    {dragState.isInvalid
                      ? `${dragState.invalidReason ?? copy.closedDay} (${formatMinute(dragState.targetMinute)})`
                      : `${formatMinute(dragState.targetMinute)} – ${formatMinute(dragState.targetMinute + dragState.duration)} · ${dragState.appointment.serviceNameSnapshot}`}
                  </span>
                </span>
              </div>
            )}

            {(() => {
              // Em Dia e Semana, exibe no máximo 2 cards lado a lado por faixa horária; 3+ simultâneos viram chip "+N".
              const visibleEvents = dayEvents.filter((entry) => entry.lane < 2);
              const overflowBuckets = new Map<number, Appointment[]>();
              for (const entry of dayEvents) {
                if (entry.lane >= 2 && "serviceId" in entry.row) {
                  const bucket = Math.floor(entry.start / slotInterval) * slotInterval;
                  const list = overflowBuckets.get(bucket) ?? [];
                  list.push(entry.row);
                  overflowBuckets.set(bucket, list);
                }
              }

              return (
                <>
                  {blockEvents.map(({ row, start, end }) => {
                    if ("serviceId" in row || isCanceledCluster(row)) return null;
                    const clampedStart = Math.max(start, starts);
                    const clampedEnd = Math.min(end, ends);
                    if (clampedEnd <= clampedStart) return null;
                    const blockPosition = {
                      top: (clampedStart - starts) * pixelsPerMinute,
                      height: (clampedEnd - clampedStart) * pixelsPerMinute,
                      left: "0%",
                      width: "100%",
                    };
                    const name = row.collaboratorId ? staff.get(row.collaboratorId)?.name ?? copy.professional : copy.blockedCompany;
                    const time = `${formatTimeInTimezone(row.startsAt, company.timezone, locale)} – ${formatTimeInTimezone(row.endsAt, company.timezone, locale)}`;
                    const reason = row.reason?.trim() || copy.noBlockReason;
                    return (
                      <div key={row.id} data-agenda-schedule-block={row.id} className="absolute z-[6] px-0.5" style={blockPosition}>
                        <div
                          title={`${name} · ${time} · ${reason}`}
                          aria-label={`Bloqueado · ${name} · ${time} · ${reason}`}
                          role="group"
                          style={getAgendaBlockStyle()}
                          className="h-full cursor-not-allowed overflow-hidden rounded-md border px-2 py-1 text-xs leading-tight"
                        >
                          <span className="flex items-center gap-1 font-semibold">
                            <LockKeyhole size={12} className="shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {locale === "es" ? "Bloqueado" : "Bloqueado"} · {name}
                            </span>
                          </span>
                          <span className="block truncate tabular-nums opacity-85">{time}</span>
                          <span className="block truncate opacity-90">{reason}</span>
                        </div>
                      </div>
                    );
                  })}
                  {/* Camada de cancelados da visão Dia (z-7, abaixo dos cards ativos z-10) em linha de 28px */}
                  {!isWeekView && canceledEvents.map(({ row, start, lane, width }) => {
                    const effectiveWidth = Math.max(width, 50);
                    const position = {
                      top: (start - starts) * pixelsPerMinute,
                      height: 28,
                      left: `${lane * effectiveWidth}%`,
                      width: `${effectiveWidth}%`,
                    };
                    if (isCanceledCluster(row)) {
                      const clusterStyle = getAgendaCardStyle({ status: "CANCELED", isFitIn: false });
                      return (
                        <div
                          key={row.id}
                          data-agenda-event-wrapper={row.id}
                          data-agenda-canceled-cluster={row.id}
                          className="absolute z-[7] overflow-visible px-1 select-none"
                          style={position}
                        >
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              const rect = event.currentTarget.getBoundingClientRect();
                              setOpenCanceledCluster({
                                items: row.items,
                                anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
                              });
                            }}
                            style={clusterStyle}
                            aria-label={`${row.items.length} cancelados — clique para ver a lista`}
                            className={`relative flex size-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-[8px] px-2.5 text-xs font-semibold opacity-75 ${AGENDA_CARD_ELEVATION_CLASS} focus-visible:outline-2 focus-visible:outline-accent`}
                          >
                            <X className="size-3.5 shrink-0" style={{ color: "var(--agenda-canceled-accent)" }} aria-hidden="true" />
                            <span className="truncate line-through decoration-current/60">
                              {row.items.length} cancelados
                            </span>
                          </button>
                        </div>
                      );
                    }
                    if (!("serviceId" in row)) return null;
                    return (
                      <div
                        key={row.id}
                        data-agenda-event-wrapper={row.id}
                        data-agenda-locked
                        onPointerEnter={(e) => {
                          if (e.pointerType !== "mouse" || dragState) return;
                          clearHoverCloseTimer();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredEvent({
                            appointment: row,
                            anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
                          });
                        }}
                        onPointerLeave={(e) => {
                          if (e.pointerType !== "mouse") return;
                          scheduleHoverClose();
                        }}
                        className="absolute z-[7] overflow-visible px-1 select-none"
                        style={position}
                      >
                        {renderBlock(row, false, { narrow: effectiveWidth <= 50, short: true, durationMinutes: 30, heightPx: 28 })}
                      </div>
                    );
                  })}
                  {visibleEvents.map(({ row, start, end, lane, width }) => {
                    const effectiveWidth = Math.max(width, 50);
                    const isDayCanceled = !isWeekView && (isCanceledCluster(row) || ("serviceId" in row && row.status === "CANCELED"));
                    // Na visão Dia, cards com selo de ação ("Concluir" ou "Cobrar") recebem altura mínima
                    // para exibir sempre o selo completo (ícone + texto) no rodapé sem tampar nome/horário/serviço.
                    const rawHeight = (end - start) * pixelsPerMinute;
                    let cardHeight = isDayCanceled ? 28 : rawHeight;
                    if (!isWeekView && !isDayCanceled && "serviceId" in row) {
                      const isTerminal = row.status === "CANCELED" || row.status === "NO_SHOW";
                      const ended = !Number.isNaN(Date.parse(row.endsAt)) && nowInstant >= Date.parse(row.endsAt);
                      const hasCompleteAction =
                        row.status !== "COMPLETED" &&
                        !isTerminal &&
                        ((row.status === "CONFIRMED" && ended) || row.awaitingClosure === true);
                      const payment = payments?.get(row.id);
                      const isPaid = Boolean(payment && payment.collectedInCents > 0 && payment.collectedInCents >= payment.netInCents);
                      const hasChargeAction =
                        isOwner &&
                        row.status === "COMPLETED" &&
                        !isPaid &&
                        (row.awaitingClosure === true || (payment?.openInCents ?? 0) > 0);
                      if (hasCompleteAction || hasChargeAction) {
                        cardHeight = Math.max(rawHeight, 108);
                      }
                    }
                    const position = {
                      top: (start - starts) * pixelsPerMinute,
                      height: cardHeight,
                      left: `${lane * effectiveWidth}%`,
                      width: `${effectiveWidth}%`,
                    };
                    if (isCanceledCluster(row)) {
                      const clusterStyle = getAgendaCardStyle({ status: "CANCELED", isFitIn: false });
                      return (
                        <div
                          key={row.id}
                          data-agenda-event-wrapper={row.id}
                          data-agenda-canceled-cluster={row.id}
                          className="absolute z-[9] overflow-visible px-0.5 select-none"
                          style={position}
                        >
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              const rect = event.currentTarget.getBoundingClientRect();
                              setOpenCanceledCluster({
                                items: row.items,
                                anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
                              });
                            }}
                            style={clusterStyle}
                            aria-label={`${row.items.length} cancelados — clique para ver a lista`}
                            className={`relative flex size-full cursor-pointer items-center gap-1.5 overflow-hidden rounded-[8px] px-2.5 text-xs font-semibold opacity-75 ${AGENDA_CARD_ELEVATION_CLASS} focus-visible:outline-2 focus-visible:outline-accent`}
                          >
                            <X className="size-3.5 shrink-0" style={{ color: "var(--agenda-canceled-accent)" }} aria-hidden="true" />
                            <span className="truncate line-through decoration-current/60">
                              {row.items.length} cancelados
                            </span>
                          </button>
                        </div>
                      );
                    }
                    if (!("serviceId" in row)) return null;
                    const durationMinutes = end - start;
                    const narrow = effectiveWidth <= 50;
                    const short = durationMinutes <= 30;
                    const isBeingDragged = dragState?.appointment.id === row.id;
                    const isTerminalStatus =
                      row.status === "COMPLETED" ||
                      row.status === "CANCELED" ||
                      row.status === "NO_SHOW";
                    const hasStarted = Date.parse(row.startsAt) <= (now || Date.now());
                    const isStartedLocked = isOwner && !isTerminalStatus && hasStarted;
                    const isDraggable = isOwner && !isTerminalStatus && !hasStarted;
                    return (
                      <div
                        key={row.id}
                        data-agenda-event-wrapper={row.id}
                        data-agenda-locked={isStartedLocked || isTerminalStatus || undefined}
                        onPointerDown={(e) => handleEventPointerDown(e, row)}
                        onPointerEnter={(e) => {
                          if (e.pointerType !== "mouse" || dragState) return;
                          clearHoverCloseTimer();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredEvent({
                            appointment: row,
                            anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
                          });
                        }}
                        onPointerLeave={(e) => {
                          if (e.pointerType !== "mouse") return;
                          scheduleHoverClose();
                        }}
                        onClickCapture={(e) => {
                          if (dragMovedRef.current) {
                            e.stopPropagation();
                            e.preventDefault();
                          }
                        }}
                        className={`absolute ${row.status === "CANCELED" ? "z-[7]" : "z-10"} hover:z-20 overflow-visible ${isWeekView && narrow ? "min-w-[76px]" : ""} ${isWeekView ? "px-0.5" : "px-1"} select-none transition-opacity ${
                          isBeingDragged ? "opacity-35 pointer-events-none" : ""
                        } ${
                          isDraggable
                            ? "group/agenda-drag cursor-pointer active:cursor-grabbing"
                            : isStartedLocked
                              ? "cursor-not-allowed"
                              : ""
                        } ${isDraggable && dayPeople ? "touch-none" : ""}`}
                        style={position}
                      >
                        {renderBlock(row, false, { narrow, short, durationMinutes, heightPx: position.height })}
                      </div>
                    );
                  })}
                  {Array.from(overflowBuckets.entries()).map(([bucketMinute, extraItems]) => {
                    const extraPeople = Array.from(
                      new Map(
                        extraItems
                          .map((item) => staff.get(item.collaboratorId))
                          .filter((p): p is AgendaPerson => Boolean(p))
                          .map((p) => [p.id, p]),
                      ).values(),
                    );
                    return (
                      <button
                        key={`overflow-${bucketMinute}`}
                        type="button"
                        data-agenda-canceled-cluster={`overflow-${bucketMinute}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isWeekView) {
                            onSelect(day);
                            return;
                          }
                          const rect = e.currentTarget.getBoundingClientRect();
                          setOpenCanceledCluster({
                            items: extraItems,
                            anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
                            title: `+${extraItems.length} neste horário (${formatMinute(bucketMinute)})`,
                          });
                        }}
                        title={`${extraItems.length} ${copy.appointments.toLowerCase()}`}
                        aria-label={`+${extraItems.length} ${copy.appointments.toLowerCase()}`}
                        className="absolute right-1 z-15 inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border border-border-strong bg-surface px-2 text-[11px] font-semibold text-ink shadow-xs hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
                        style={{ top: (bucketMinute - starts) * pixelsPerMinute + 2 }}
                      >
                        {isWeekView && extraPeople.length > 0 && (
                          <ProfessionalAvatarStack people={extraPeople} sizeClass="size-4 text-[8px]" max={2} />
                        )}
                        <span>+{extraItems.length}</span>
                      </button>
                    );
                  })}
                  {isWeekView && canceledEvents.map(({ row, start }) => {
                    if (!("serviceId" in row)) return null;
                    const firstName = row.clientName.trim().split(/\s+/)[0] || row.clientName;
                    const timeStr = formatTimeInTimezone(row.startsAt, company.timezone, locale);
                    return (
                      <div
                        key={`canceled-${row.id}`}
                        className="pointer-events-none absolute inset-x-1 z-15 flex justify-end pt-0.5"
                        style={{ top: (start - starts) * pixelsPerMinute }}
                      >
                        <button
                          type="button"
                          data-agenda-canceled-badge={row.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectCanceled?.(row);
                          }}
                          title={`Cancelado · ${timeStr} · ${row.clientName}${row.cancellationReason ? ` (${row.cancellationReason})` : ""}`}
                          className="pointer-events-auto inline-flex max-w-full cursor-pointer items-center gap-1 rounded-md border border-border-subtle bg-surface/90 px-1.5 py-0.5 text-[11px] font-medium text-ink-muted line-through shadow-xs backdrop-blur-xs transition-colors hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          <span className="size-1.5 shrink-0 rounded-full bg-[var(--agenda-canceled-accent)]" aria-hidden="true" />
                          <span className="truncate">{timeStr} · {firstName}</span>
                        </button>
                      </div>
                    );
                  })}
                </>
              );
            })()}
          </div>
          );
        })}
      </div>
    </div>

    {/* Popover interativo exibido no hover do agendamento em desktop */}
    {hoveredEvent && !dragState && (
      <AppointmentHoverCard
        appointment={hoveredEvent.appointment}
        anchor={hoveredEvent.anchor}
        timezone={company.timezone}
        currency={currency}
        person={staff.get(hoveredEvent.appointment.collaboratorId)}
        payment={payments?.get(hoveredEvent.appointment.id)}
        isFirstVisit={
          firstVisitClientIds?.has(
            getCanonicalClientId(hoveredEvent.appointment.clientPhone, hoveredEvent.appointment.clientName),
          ) ?? false
        }
        isOwner={isOwner}
        busy={actionBusy}
        actions={
          onQuickConfirm && onQuickCancel
            ? {
                onStatusChange: (status) => {
                  if (status === "CONFIRMED") {
                    setHoveredEvent(null);
                    onQuickConfirm(hoveredEvent.appointment);
                  }
                },
                onCancel: () => {
                  setHoveredEvent(null);
                  onQuickCancel(hoveredEvent.appointment);
                },
                onReschedule: onQuickReschedule
                  ? () => {
                      setHoveredEvent(null);
                      onQuickReschedule(hoveredEvent.appointment);
                    }
                  : undefined,
              }
            : undefined
        }
        onQuickCharge={
          onQuickCharge
            ? () => {
                setHoveredEvent(null);
                onQuickCharge(hoveredEvent.appointment);
              }
            : undefined
        }
        onOpenDetails={
          onOpenDetails
            ? () => {
                setHoveredEvent(null);
                onOpenDetails(hoveredEvent.appointment);
              }
            : undefined
        }
        onPointerEnter={clearHoverCloseTimer}
        onPointerLeave={scheduleHoverClose}
      />
    )}

    {/* Popover com lista completa de agendamentos cancelados agrupados no mesmo horário */}
    {openCanceledCluster && typeof document !== "undefined" && createPortal(
      (() => {
        const popoverWidth = 280;
        const margin = 12;
        const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
        const vh = typeof window !== "undefined" ? window.innerHeight : 800;
        let left = openCanceledCluster.anchor.right + 8;
        if (left + popoverWidth > vw - margin) {
          left = openCanceledCluster.anchor.left - popoverWidth - 8;
        }
        if (left < margin) {
          left = Math.max(margin, Math.min(openCanceledCluster.anchor.left, vw - popoverWidth - margin));
        }
        const top = Math.max(margin, Math.min(openCanceledCluster.anchor.top, vh - 260));
        return (
          <div
            role="dialog"
            aria-label={`${openCanceledCluster.items.length} agendamentos cancelados`}
            data-agenda-canceled-popover
            data-palette={palette}
            data-theme={mode}
            className={`${mode === "dark" ? "dark" : ""} w-[280px] overflow-hidden rounded-xl border border-border-strong bg-surface text-xs shadow-2xl`}
            style={{ position: "fixed", zIndex: 9999, top, left }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border-subtle bg-subtle/60 px-3 py-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <X className="size-3.5 shrink-0 text-[var(--agenda-canceled-accent)]" aria-hidden="true" />
                {openCanceledCluster.title ?? `${openCanceledCluster.items.length} cancelados neste horário`}
              </span>
              <button
                type="button"
                aria-label="Fechar lista de cancelados"
                onClick={() => setOpenCanceledCluster(null)}
                className="grid size-6 cursor-pointer place-items-center rounded-md text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <ul className="max-h-60 divide-y divide-border-subtle overflow-y-auto">
              {openCanceledCluster.items.map((item) => {
                const startStr = formatTimeInTimezone(item.startsAt, company.timezone, locale);
                const endStr = formatTimeInTimezone(item.endsAt, company.timezone, locale);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenCanceledCluster(null);
                        onInspectCanceled?.(item);
                      }}
                      className="flex w-full cursor-pointer flex-col gap-0.5 px-3 py-2 text-left transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                    >
                      <span className="flex items-center justify-between gap-2 font-semibold text-ink">
                        <span className={`truncate ${item.status === "CANCELED" ? "opacity-70" : ""}`}>{item.clientName}</span>
                        <span className="shrink-0 tabular-nums text-[11px] text-ink-muted">{startStr}–{endStr}</span>
                      </span>
                      <span className="truncate text-[11px] text-ink-secondary">{item.serviceNameSnapshot}</span>
                      {item.cancellationReason && (
                        <span className="truncate text-[11px] text-ink-muted">{item.cancellationReason}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })(),
      document.body,
    )}

    {/* Badge flutuante que acompanha o cursor durante o arrasto */}
    {dragState && (
      <div
        className={`fixed pointer-events-none z-100 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold shadow-2xl backdrop-blur-md ${
          dragState.isInvalid
            ? "border border-[var(--agenda-canceled-border)] bg-[var(--agenda-canceled-bg)] text-[var(--agenda-canceled-ink)]"
            : "border border-accent/30 bg-accent text-accent-ink"
        }`}
        style={{
          left: dragState.pointerX + 14,
          top: dragState.pointerY + 14,
        }}
      >
        {dragState.isInvalid && <TriangleAlert size={14} aria-hidden="true" className="shrink-0" />}
        <span>
          {dragState.isInvalid
            ? `${dragState.invalidReason ?? copy.closedDay} (${formatMinute(dragState.targetMinute)})`
            : `✓ ${formatMinute(dragState.targetMinute)} – ${formatMinute(dragState.targetMinute + dragState.duration)} · ${dragState.appointment.serviceNameSnapshot}`}
        </span>
      </div>
    )}
  </div>;
});

export function agendaRangeLabel(day: string, days: string[], monthOnly: boolean, locale: string) {
  if (monthOnly) return formatAgendaDay(day, locale, { month: "long", year: "numeric" });
  const last = days.at(-1) ?? shiftAgendaDay(day, 0);
  if (days.length < 2) return formatAgendaDay(day, locale, { day: "numeric", month: "long", year: "numeric" });
  return `${formatAgendaDay(days[0], locale, { day: "numeric", month: "short" })} – ${formatAgendaDay(last, locale, { day: "numeric", month: "short", year: "numeric" })}`;
}
