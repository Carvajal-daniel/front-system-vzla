"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { Menu } from "@base-ui/react/menu";
import { Popover } from "@base-ui/react/popover";
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, CircleDollarSign, Clock3, Eye, EyeOff, Info, Loader2, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, RotateCw, SlidersHorizontal, Users, X, XCircle } from "lucide-react";
import { toast, Toaster } from "sonner";
import { agendaBoundary, agendaClock, agendaMonth, agendaRange, agendaViews, buildWhatsAppReminderDraft, dispatchInternalWhatsAppMessage, findAppointmentConflict, formatAgendaDay, isAppointmentPaid, isReadyToComplete, isUnpaidCompleted, localDayMinuteToUtcIso, overlapsScheduleBlock, shiftAgendaDay, shiftAgendaMonth } from "@/lib/agenda";
import type { AgendaView } from "@/lib/agenda";
import { ApiError, apiRequest } from "@/lib/api-client";
import { agendaBookingSignal } from "@/lib/agenda-sync";
import { fetchWithTenantCache } from "@/lib/tenant-cache";
import { formatDateTimeInTimezone, formatPriceFromCents, formatTimeInTimezone, getTodayIsoDateInTimezone } from "@/lib/format";
import { agendaStrings } from "@/lib/i18n/agenda";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  notifyOwnerAlertsUpdated,
  operationsApi,
  type CascadeDelayMinutes,
  type CascadeDelayOutput,
  type EmergencyAbsenceOutput,
} from "@/lib/operations-api";
import { useTheme } from "@/lib/theme-context";
import type { Appointment, AppointmentStatus, CreateAppointmentPayload, ScheduleBlock, UpdatableAppointmentStatus } from "@/lib/types/appointment";
import type { MeResponse } from "@/lib/types/auth";
import type { FinanceSummaryResponse } from "@/lib/types/finance";
import type { PublicAvailabilityResponse } from "@/lib/types/public-booking";
import type { Service } from "@/lib/types/service";
import type { Collaborator, CollaboratorsListResponse, WorkScheduleSlot } from "@/lib/types/team";
import { getCanonicalClientId, useClients } from "@/lib/use-clients";
import { useWaitlist, waitlistCandidates, type WaitlistEntry } from "@/lib/use-waitlist";
import { AgendaAppointmentDetails, AgendaCard, AppointmentQuickSheet, WhatsAppLink } from "./agenda-card";
import type { AgendaItemProps, AgendaPayment, HoverCardAnchor } from "./agenda-card";
import { useCompanySettings } from "@/lib/use-company-settings";
import { AgendaMonthGrid, agendaRangeLabel, AgendaTimeGrid } from "./agenda-calendar";
import { AgendaDialog, ProfessionalAvatar, ProfessionalAvatarStack } from "./agenda-controls";
import type { AgendaPerson } from "./agenda-controls";
import { AgendaEditor, type AgendaEditorTab } from "./agenda-editor";
import { AGENDA_CARD_ELEVATION_CLASS, AgendaStatusIcon, AgendaStatusLegend, FitInBadge, getAgendaCardStyle, getAgendaSecondaryInk, getAgendaStatusAccent, isInactiveAppointmentStatus, isRescheduledAppointment, RescheduledBadge } from "./agenda-status";
import { StatusDot, type StatusTone } from "./status-badge";
import { SmartWaitlistDrawer } from "./smart-waitlist-drawer";

type StatusFilter = "" | AppointmentStatus | "CANCELED_OR_ABSENT" | "awaitingClosure";
type AlertFilter = "readyToComplete" | "unpaidCompleted";
type Filter = StatusFilter | AlertFilter;
const SIDEBAR_COLLAPSE_KEY = "atelier_agenda_sidebar_collapsed";
const SHOW_CANCELED_KEY = "atelier_agenda_show_canceled";

function readSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(collapsed));
  } catch {
    // Storage indisponível
  }
}

function readShowCanceled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SHOW_CANCELED_KEY) === "true";
  } catch {
    return false;
  }
}

function writeShowCanceled(show: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SHOW_CANCELED_KEY, String(show));
  } catch {
    // Storage indisponível
  }
}
type EditorTarget =
  | Appointment
  | {
      mode: "new";
      date?: string;
      time?: string;
      endTime?: string;
      personId?: string;
      initialTab?: AgendaEditorTab;
      initialClientName?: string;
      initialClientPhone?: string;
      initialServiceId?: string;
      initialIsFitIn?: boolean;
      fromWaitlistId?: string;
    }
  | "new"
  | null;
const emptyAppointments: Appointment[] = [];
const emptyBlocks: ScheduleBlock[] = [];
const emptyWorkSchedules: WorkScheduleSlot[] = [];
const metricIcons = [CalendarDays, CheckCircle2, Clock3, XCircle];
const metricIconTones = [
  "bg-subtle text-ink",
  "bg-subtle text-[var(--agenda-confirmed-accent)]",
  "bg-subtle text-[var(--agenda-pending-accent)]",
  "bg-subtle text-[var(--agenda-canceled-accent)]",
];
const controlBase = "min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink-secondary transition-colors hover:border-border-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-accent lg:min-h-9 lg:px-2.5";
const control = `inline-flex ${controlBase}`;

// Cache em memória com staleTime + keepPreviousData para evitar refetch bloqueante ao trocar aba/dia.
const AGENDA_RANGE_STALE_TIME_MS = 30_000;
const agendaRangeCache = new Map<string, { rows: unknown[]; fetchedAt: number }>();

function useAgendaRange<T extends { id: string }>(
  path: string, from: string, to: string, timezone: string, refresh: number, empty: T[],
  enabled = true, syncKey?: string, onSyncedRows?: (rows: T[], previousIds?: ReadonlyMap<string, string>) => void,
) {
  const cacheKey = `${path}/${from}/${to}/${timezone}`;
  const key = `${cacheKey}/${refresh}/${syncKey ?? ""}`;
  const cachedEntry = enabled ? agendaRangeCache.get(cacheKey) : undefined;
  const [result, setResult] = useState<{ key: string; rows?: T[]; error?: boolean }>(() =>
    cachedEntry ? { key, rows: cachedEntry.rows as T[] } : { key: "" },
  );
  const [fetching, setFetching] = useState(false);
  const lastValidRowsRef = useRef<T[] | undefined>(
    cachedEntry ? (cachedEntry.rows as T[]) : undefined,
  );
  if (result.rows) {
    lastValidRowsRef.current = result.rows;
  }

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const existingCache = agendaRangeCache.get(cacheKey);
    const initialRows = existingCache ? (existingCache.rows as T[]) : undefined;
    let snapshot: Map<string, string> | undefined = initialRows
      ? new Map(initialRows.map((row) => [row.id, JSON.stringify(row)]))
      : undefined;
    let inFlight = false;
    let revalidateAfterRequest = false;
    let lastSignal: string | undefined;

    if (initialRows) {
      setResult((prev) =>
        prev.key === key && prev.rows === initialRows ? prev : { key, rows: initialRows },
      );
    }

    async function load(background = false) {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      setFetching(true);
      try {
        const response = await apiRequest<T[] | { appointments?: T[]; blocks?: T[]; items?: T[] }>(path, {
          query: { from: agendaBoundary(from, timezone), to: agendaBoundary(to, timezone) },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const rows = Array.isArray(response) ? response
          : Array.isArray(response?.appointments) ? response.appointments
          : Array.isArray(response?.blocks) ? response.blocks
          : Array.isArray(response?.items) ? response.items : [];
        agendaRangeCache.set(cacheKey, { rows, fetchedAt: Date.now() });
        const next = new Map(rows.map((row) => [row.id, JSON.stringify(row)]));
        if (!snapshot || snapshot.size !== next.size || [...next].some(([id, value]) => snapshot?.get(id) !== value)) {
          onSyncedRows?.(rows, snapshot);
          snapshot = next;
          setResult({ key, rows });
        } else {
          setResult((prev) => (prev.key === key ? prev : { key, rows }));
        }
      } catch {
        if (!controller.signal.aborted && !background) setResult({ key, error: true });
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setFetching(false);
        if (revalidateAfterRequest) {
          revalidateAfterRequest = false;
          void load(true);
        }
      }
    }

    const isFresh =
      refresh === 0 &&
      Boolean(existingCache) &&
      Date.now() - (existingCache?.fetchedAt ?? 0) < AGENDA_RANGE_STALE_TIME_MS;

    if (!isFresh) {
      void load(Boolean(existingCache));
    }
    if (!syncKey) return () => controller.abort();

    function revalidate() {
      if (inFlight) revalidateAfterRequest = true;
      else void load(true);
    }
    function onVisibilityChange() {
      if (!document.hidden) revalidate();
    }
    function onBookingSignal(id: unknown) {
      if (typeof id !== "string" || !id || id === lastSignal) return;
      lastSignal = id;
      revalidate();
    }
    function onStorage(event: StorageEvent) {
      if (event.key === syncKey) onBookingSignal(event.newValue);
    }
    let channel: BroadcastChannel | undefined;
    try {
      if (typeof BroadcastChannel !== "undefined") channel = new BroadcastChannel(syncKey);
    } catch {
      // Storage events and polling remain available.
    }
    if (channel) channel.onmessage = (event) => onBookingSignal(event.data);
    const timer = window.setInterval(() => void load(true), 15_000);
    window.addEventListener("focus", revalidate);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      controller.abort();
      channel?.close();
      window.clearInterval(timer);
      window.removeEventListener("focus", revalidate);
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [cacheKey, enabled, from, key, onSyncedRows, path, refresh, syncKey, timezone, to]);

  const activeRows =
    enabled && result.key === key
      ? result.rows ?? empty
      : enabled && cachedEntry
        ? (cachedEntry.rows as T[])
        : enabled && lastValidRowsRef.current
          ? lastValidRowsRef.current
          : empty;
  const hasVisibleData =
    result.key === key || Boolean(cachedEntry) || Boolean(lastValidRowsRef.current);

  return {
    rows: activeRows,
    loading: enabled && !hasVisibleData,
    refreshing: enabled && fetching && hasVisibleData,
    error: enabled && result.key === key && result.error,
  };
}

async function getPaymentSummaries(ids: string[], signal: AbortSignal) {
  if (!ids.length) return new Map<string, AgendaPayment>();
  const batches = Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) => ids.slice(index * 100, (index + 1) * 100).join(","));
  const rows = await Promise.all(batches.map((batch) => apiRequest<AgendaPayment[]>("/finance/appointments/payment-summary", {
    query: { ids: batch }, signal,
  }).then((res) => (Array.isArray(res) ? res : []))));
  return new Map(rows.flat().map((row) => [row.appointmentId, row]));
}

function useGlobalAppointments(path: string, canManagePayments: boolean, refresh: number) {
  const [result, setResult] = useState({
    pending: emptyAppointments, confirmed: emptyAppointments, unpaid: emptyAppointments,
    appointmentsError: false, paymentsError: false,
  });
  useEffect(() => {
    let request: AbortController | undefined;
    function load() {
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const { signal } = controller;
      function list(status: AppointmentStatus) {
        return apiRequest<Appointment[] | { appointments?: Appointment[] }>(path, { query: { status }, signal })
          .then((res) => (Array.isArray(res) ? res : Array.isArray(res?.appointments) ? res.appointments : []));
      }
      void Promise.all([list("PENDING"), list("CONFIRMED")]).then(([pending, confirmed]) => {
        if (!signal.aborted) setResult((old) => ({ ...old, pending, confirmed, appointmentsError: false }));
      }).catch(() => {
        if (!signal.aborted) setResult((old) => ({ ...old, appointmentsError: true }));
      });
      if (canManagePayments) {
        void list("COMPLETED").then(async (rows) => {
          const payments = await getPaymentSummaries(rows.map((row) => row.id), signal);
          if (!signal.aborted) setResult((old) => ({
            ...old, unpaid: rows.filter((row) => isUnpaidCompleted(row, payments.get(row.id))), paymentsError: false,
          }));
        }).catch(() => {
          if (!signal.aborted) setResult((old) => ({ ...old, paymentsError: true }));
        });
      }
    }
    load();
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, 60_000);
    window.addEventListener("focus", load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
      request?.abort();
    };
  }, [canManagePayments, path, refresh]);
  return result;
}

function useAgendaClock(rows: Appointment[], extraEnd?: string) {
  const [now, setNow] = useState(0);
  const endTimes = useMemo(() => [...rows.filter((row) => row.status === "CONFIRMED").map((row) => Date.parse(row.endsAt)),
    ...(extraEnd ? [Date.parse(extraEnd)] : [])], [rows, extraEnd]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timer);
      const next = Date.now();
      setNow(next);
      const minute = Math.min(30_000, 60_000 - next % 60_000);
      const nearest = endTimes.reduce((soonest, end) => end > next ? Math.min(soonest, end - next) : soonest, minute);
      timer = setTimeout(tick, Math.max(nearest, 1));
    }
    timer = setTimeout(tick, 0);
    window.addEventListener("focus", tick);
    return () => { clearTimeout(timer); window.removeEventListener("focus", tick); };
  }, [endTimes]);
  return now;
}

function filterStatus(row: Appointment, filter: StatusFilter) {
  if (!filter) return true;
  if (filter === "awaitingClosure") return row.awaitingClosure === true;
  if (filter === "CANCELED_OR_ABSENT") return row.status === "CANCELED" || row.status === "NO_SHOW";
  return row.status === filter;
}

export function AgendaWorkspace({ session, initialDate, renderReceipt }: {
  session: MeResponse;
  initialDate?: string;
  renderReceipt?: (props: {
    appointmentId: string;
    timezone: string;
    onClose: () => void;
    onChanged: () => void;
    closingOrder: boolean;
  }) => ReactNode;
}) {
  const { locale, t } = useLocale();
  const { mode, palette } = useTheme();
  const copy = agendaStrings(locale);
  const searchParams = useSearchParams();
  const targetId = searchParams.get("appointmentId");
  const actionParam = searchParams.get("action");
  const { company } = session;
  const timezone = company?.timezone || "America/Sao_Paulo";
  const isOwner = session.role === "OWNER";
  // Carrega as configurações privadas (incluindo o modelo de lembretes) quando o usuário é OWNER sem gerar 403 para colaboradores.
  const { settings } = useCompanySettings(company?.id ?? "", undefined, !!company, isOwner);
  const currency = company?.currency ?? "BRL";
  const bookingAppUrl = company?.id
    ? (typeof window === "undefined" ? `/book/${company.id}` : new URL(`/book/${company.id}`, window.location.origin).href)
    : undefined;
  const canManagePayments = isOwner && !!renderReceipt;
  const clock = useMemo(() => agendaClock(timezone), [timezone]);
  const [initialToday] = useState(() => getTodayIsoDateInTimezone(timezone));
  const [focus, setFocus] = useState(initialDate ?? initialToday);
  const [miniMonth, setMiniMonth] = useState(initialDate ?? initialToday);
  const [view, setView] = useState<AgendaView>("day");
  const [selectedPersonIds, setSelectedPersonIds] = useState<ReadonlySet<string> | null>(null);
  const [status, setStatus] = useState<Filter>("");
  const [highlightedId, setHighlightedId] = useState("");
  const [agendaFiltersOpen, setAgendaFiltersOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showCanceled, setShowCanceled] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  const [mobilePersonId, setMobilePersonId] = useState<string>("");
  const [quickSheetAppointment, setQuickSheetAppointment] = useState<Appointment | null>(null);
  const [monthDayPopover, setMonthDayPopover] = useState<{
    date: string;
    rows: Appointment[];
    anchor: HoverCardAnchor;
  } | null>(null);
  const lastOpenedTriggerRef = useRef<HTMLElement | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [scrollToNowSignal, setScrollToNowSignal] = useState(0);

  useEffect(() => {
    setSidebarCollapsed(readSidebarCollapsed());
    setShowCanceled(readShowCanceled());

    const mobileMq = window.matchMedia("(max-width: 767px)");
    const coarseMq = window.matchMedia("(pointer: coarse)");
    const syncMedia = () => {
      setIsMobileViewport(mobileMq.matches);
      setIsCoarsePointer(coarseMq.matches);
    };
    syncMedia();
    mobileMq.addEventListener("change", syncMedia);
    coarseMq.addEventListener("change", syncMedia);
    return () => {
      mobileMq.removeEventListener("change", syncMedia);
      coarseMq.removeEventListener("change", syncMedia);
    };
  }, []);

  useEffect(() => {
    if (!monthDayPopover) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMonthDayPopover(null);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest("[data-agenda-month-popover], [data-agenda-month-more]")) {
        setMonthDayPopover(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [monthDayPopover]);

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      writeSidebarCollapsed(next);
      return next;
    });
  }

  function toggleShowCanceled() {
    setShowCanceled((prev) => {
      const next = !prev;
      writeShowCanceled(next);
      return next;
    });
  }
  const [changedPayment, setChangedPayment] = useState(0);
  const [opened, setOpened] = useState<Appointment | null>(null);
  const [openedFromAlert, setOpenedFromAlert] = useState(false);
  const [canceling, setCanceling] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [editor, setEditor] = useState<EditorTarget>(null);
  const waitlist = useWaitlist(company.id);
  const [vacancies, setVacancies] = useState<Appointment[]>([]);
  const [offer, setOffer] = useState<{ vacancy: Appointment; entry: WaitlistEntry; serviceName: string } | null>(null);
  const [offerError, setOfferError] = useState("");
  const [offerRetry, setOfferRetry] = useState(0);
  const [placingWaitlist, setPlacingWaitlist] = useState(false);
  const placementPending = useRef(false);
  const seenCancellations = useRef(new Set<string>());
  const [watchStartedAt] = useState(Date.now);
  const seenBookings = useRef(new Set<string>());
  const onSyncedAppointments = useCallback((rows: Appointment[], previousIds?: ReadonlyMap<string, string>) => {
    let received = false;
    for (const row of rows) {
      if (seenBookings.current.has(row.id)) continue;
      seenBookings.current.add(row.id);
      if (previousIds ? !previousIds.has(row.id) : Date.parse(row.createdAt) >= watchStartedAt) received = true;
    }
    if (received) toast.info(copy.newBookingReceived);
  }, [copy.newBookingReceived, watchStartedAt]);
  const vacancy = vacancies[0];
  // Carrega a base de clientes em modo liviano na Agenda (sem baixar todo o histórico financeiro/agendamentos)
  const {
    clients: clientRecords,
    createClient,
    hasRegisteredClient,
  } = useClients(isOwner ? company.id : "", { includeFinancialHistory: false });
  const [missingPhoneConfirm, setMissingPhoneConfirm] = useState<{
    appointment: Appointment;
    phone: string;
    error: string;
  } | null>(null);
  const firstVisitClientIds = useMemo(() => {
    const ids = new Set<string>();
    for (const client of clientRecords) {
      if (client.totalVisits === 0) ids.add(client.id);
    }
    return ids;
  }, [clientRecords]);
  const [waitlistDrawerOpen, setWaitlistDrawerOpen] = useState(false);
  const [smartWaitlistCount, setSmartWaitlistCount] = useState(0);
  const [cascadeDelayConfirm, setCascadeDelayConfirm] = useState<{
    person: AgendaPerson;
    delayMinutes: CascadeDelayMinutes;
  } | null>(null);
  const [cascadeDelayResult, setCascadeDelayResult] = useState<{
    personName: string;
    result: CascadeDelayOutput;
  } | null>(null);
  const [emergencyConfirm, setEmergencyConfirm] = useState<{
    person: AgendaPerson;
    reason: string;
  } | null>(null);
  const [emergencyResult, setEmergencyResult] = useState<{
    personName: string;
    result: EmergencyAbsenceOutput;
  } | null>(null);
  const [operationsBusy, setOperationsBusy] = useState(false);
  const [pendingReschedule, setPendingReschedule] = useState<{
    appointment: Appointment;
    targetPersonId: string;
    targetStartsAt: string;
    targetEndsAt: string;
  } | null>(null);
  const [receipt, setReceipt] = useState<{ id: string; closingOrder: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const [catalog, setCatalog] = useState<{
    people: Collaborator[];
    services: Service[];
    loading: boolean;
    loaded: boolean;
    error: boolean;
  }>(() => ({
    people: [],
    services: [],
    loading: isOwner,
    loaded: !isOwner,
    error: false,
  }));

  const registerVacancy = useCallback((row: Appointment) => {
    const key = `${row.id}/${row.updatedAt}`;
    if (row.status !== "CANCELED" || Date.parse(row.startsAt) <= Date.now() || seenCancellations.current.has(key)) return false;
    seenCancellations.current.add(key);
    setVacancies((current) => [...current, row]);
    return true;
  }, []);

  const hasWaitlist = waitlist.count > 0;
  useEffect(() => {
    if (!isOwner || !hasWaitlist) return;
    let activeRequest: AbortController | undefined;
    function checkCancellations() {
      if (activeRequest || document.hidden) return;
      const request = new AbortController();
      activeRequest = request;
      void apiRequest<Appointment[]>("/appointments", {
        query: { status: "CANCELED", from: new Date().toISOString() },
        signal: request.signal,
      }).then((rows) => {
        if (request.signal.aborted) return;
        let changed = false;
        const recent = rows.filter((row) => Date.parse(row.updatedAt) >= watchStartedAt)
          .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
        for (const row of recent) if (registerVacancy(row)) changed = true;
        if (changed) setRefresh((current) => current + 1);
      }).catch(() => {
        // The next poll or focus event retries the read.
      }).finally(() => { activeRequest = undefined; });
    }
    checkCancellations();
    const timer = window.setInterval(checkCancellations, 15_000);
    window.addEventListener("focus", checkCancellations);
    document.addEventListener("visibilitychange", checkCancellations);
    return () => {
      activeRequest?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", checkCancellations);
      document.removeEventListener("visibilitychange", checkCancellations);
    };
  }, [company.id, hasWaitlist, isOwner, registerVacancy, watchStartedAt]);

  useEffect(() => {
    if (!vacancy || offer?.vacancy === vacancy && waitlist.entries.some((entry) => entry.id === offer.entry.id)) return;
    const candidates = waitlistCandidates(waitlist.entries, vacancy, timezone);
    const request = new AbortController();
    const startsAt = Date.parse(vacancy.startsAt);
    const endsAt = Date.parse(vacancy.endsAt);
    const date = clock(startsAt).date;

    async function findOffer(opening: Appointment) {
      const availability = new Map<string, boolean>();
      for (const entry of candidates) {
        const clientId = getCanonicalClientId(entry.clientPhone, entry.clientName);
        if (clientRecords.some((client) => client.id === clientId && client.isBlocked)) continue;
        if (!availability.has(entry.serviceId)) {
          try {
            const result = await apiRequest<PublicAvailabilityResponse>("/appointments/availability", {
              query: { serviceId: entry.serviceId, collaboratorId: opening.collaboratorId, date },
              signal: request.signal,
            });
            availability.set(entry.serviceId, result.slots.some((slot) =>
              Date.parse(slot.startsAt) === startsAt && Date.parse(slot.endsAt) <= endsAt,
            ));
          } catch (error) {
            if (!(error instanceof ApiError) || ![400, 403, 404, 409, 422].includes(error.status)) throw error;
            availability.set(entry.serviceId, false);
          }
        }
        if (request.signal.aborted) return;
        if (availability.get(entry.serviceId)) {
          const serviceName = catalog.services.find((service) => service.id === entry.serviceId)?.name
            || entry.serviceName || (opening.serviceId === entry.serviceId ? opening.serviceNameSnapshot : "Serviço");
          setOfferError("");
          setOffer({ vacancy: opening, entry, serviceName });
          return;
        }
      }
      if (!request.signal.aborted) {
        setOfferError("");
        setVacancies((current) => current.filter((row) => row !== opening));
      }
    }
    void findOffer(vacancy).catch(() => {
      if (!request.signal.aborted) setOfferError("Não foi possível verificar a disponibilidade da fila de espera.");
    });
    return () => request.abort();
  }, [catalog.services, clientRecords, clock, offer, offerRetry, timezone, vacancy, waitlist.entries]);

  useEffect(() => {
    if (actionParam === "new-appointment") {
      setEditor({ mode: "new", initialTab: "appointment" });
    } else if (actionParam === "new-block") {
      setEditor({ mode: "new", initialTab: "block" });
    }
  }, [actionParam]);

  const range = useMemo(() => agendaRange(view, focus), [focus, view]);
  const month = useMemo(() => agendaMonth(miniMonth), [miniMonth]);
  const path = isOwner ? "/appointments" : "/me/appointments";
  const bookingSignal = agendaBookingSignal(company.id);
  const sameMonthRange = month.from === range.from && month.to === range.to;
  const main = useAgendaRange(path, range.from, range.to, timezone, refresh, emptyAppointments, true, bookingSignal, onSyncedAppointments);
  const mini = useAgendaRange(path, month.from, month.to, timezone, refresh, emptyAppointments, !sameMonthRange, bookingSignal, onSyncedAppointments);
  const openedAppointment = opened && (main.rows.find((row) => row.id === opened.id) ?? opened);
  const activeQuickSheetAppointment =
    quickSheetAppointment && (main.rows.find((row) => row.id === quickSheetAppointment.id) ?? quickSheetAppointment);
  const schedule = useAgendaRange(isOwner ? "/schedule-blocks" : "/me/schedule-blocks",
    range.from, range.to, timezone, refresh, emptyBlocks, view === "day" || view === "week");
  const global = useGlobalAppointments(path, canManagePayments, refresh + changedPayment);
  const clockRows = useMemo(() => [...main.rows, ...global.confirmed], [main.rows, global.confirmed]);
  const now = useAgendaClock(clockRows, opened?.endsAt);
  const today = now ? clock(now).date : initialToday;

  useEffect(() => {
    if (!isOwner) return;
    const ctl = new AbortController();
    // Mantém os profissionais já carregados visíveis durante recarga manual/segundo plano para evitar piscada de estado vazio.
    const loadingTimer = window.setTimeout(() => {
      if (!ctl.signal.aborted) {
        setCatalog((old) => ({ ...old, loading: true, error: false }));
      }
    }, 0);
    void Promise.all([
      apiRequest<CollaboratorsListResponse | Collaborator[]>("/collaborators", { signal: ctl.signal }),
      apiRequest<{ services?: Service[] } | Service[]>("/services", { signal: ctl.signal }),
    ]).then(async ([staff, services]) => {
      if (ctl.signal.aborted) return;
      const people = Array.isArray(staff)
        ? staff
        : Array.isArray(staff?.collaborators)
          ? staff.collaborators
          : [];
      const serviceList = Array.isArray(services)
        ? services
        : Array.isArray(services?.services)
          ? services.services
          : [];
      setCatalog({ people, services: serviceList, loading: false, loaded: true, error: false });
      // Older collaborator responses omit avatarUrl from their serialized schema.
      if (people.some((person) => person.avatarUrl === undefined)) {
        const profiles = await apiRequest<Pick<FinanceSummaryResponse, "byCollaborator">>("/finance/summary", {
          query: { from: initialToday, to: initialToday }, signal: ctl.signal,
        }).catch(() => null);
        if (!Array.isArray(profiles?.byCollaborator) || ctl.signal.aborted) return;
        const avatars = new Map(profiles.byCollaborator.map((person) => [person.collaboratorId, person.avatarUrl]));
        setCatalog((old) => ({ ...old, people: people.map((person) => ({
          ...person, avatarUrl: person.avatarUrl === undefined ? avatars.get(person.id) : person.avatarUrl,
        })) }));
      }
    }).catch(() => {
      if (!ctl.signal.aborted) setCatalog((old) => ({ ...old, loading: false, loaded: true, error: true }));
    });
    return () => {
      window.clearTimeout(loadingTimer);
      ctl.abort();
    };
  }, [initialToday, isOwner, refresh]);

  useEffect(() => {
    if (!targetId) return;
    const ctl = new AbortController();
    void apiRequest<Appointment>(`/appointments/${encodeURIComponent(targetId)}`, { signal: ctl.signal }).then((row) => {
      if (ctl.signal.aborted) return;
      const date = initialDate ?? clock(row.startsAt).date;
      setFocus(date); setMiniMonth(date); setOpened(row); setSelectedPersonIds(null); setStatus("");
    }).catch((error) => { if (!ctl.signal.aborted) setActionError(error instanceof ApiError && error.status === 404 ? copy.empty : t.errors.networkDescription); });
    return () => ctl.abort();
  }, [clock, copy.empty, initialDate, targetId, t.errors.networkDescription]);

  const staff = useMemo(() => new Map<string, AgendaPerson>((isOwner ? catalog.people : [session]).map((person) => [person.id, person])), [isOwner, catalog.people, session]);
  const activePeople = useMemo(() => isOwner ? catalog.people.filter((person) => person.isActive) : [session], [isOwner, catalog.people, session]);
  const selectedPeople = useMemo(() => selectedPersonIds === null ? activePeople : activePeople.filter(({ id }) => selectedPersonIds.has(id)),
    [activePeople, selectedPersonIds]);
  const isLoadingCollaborators = isOwner && (catalog.loading || !catalog.loaded);
  const isInitialAgendaLoading = main.loading || (isOwner && !catalog.loaded);
  const isAgendaRefreshing = main.loading || main.refreshing || (isOwner && catalog.loading);
  // Abaixo de 768px na visão Dia, exibe um profissional por vez com seletor de avatares
  const effectiveMobilePersonId = useMemo(() => {
    if (!selectedPeople.length) return "";
    return selectedPeople.some((p) => p.id === mobilePersonId) ? mobilePersonId : selectedPeople[0].id;
  }, [mobilePersonId, selectedPeople]);
  const dayGridPeople = useMemo(() => {
    if (view !== "day") return undefined;
    if (isMobileViewport && selectedPeople.length > 1) {
      const active = selectedPeople.find((p) => p.id === effectiveMobilePersonId) ?? selectedPeople[0];
      return active ? [active] : selectedPeople;
    }
    return selectedPeople;
  }, [effectiveMobilePersonId, isMobileViewport, selectedPeople, view]);
  const showTimeGrid = view === "day" || view === "week";
  const [workSchedules, setWorkSchedules] = useState<{
    people: AgendaPerson[];
    slots: WorkScheduleSlot[];
    byPerson: ReadonlyMap<string, WorkScheduleSlot[]>;
  }>();
  useEffect(() => {
    if (!showTimeGrid) return;
    const controller = new AbortController();
    const cacheScope = `${company.id}:${session.id}`;

    async function loadSchedules() {
      if (isOwner) {
        // Busca em lote todas as escalas da empresa em uma única chamada (elimina N+1 por profissional),
        // com fallback seguro por colaborador caso o endpoint batch não esteja disponível.
        const allSlots = await fetchWithTenantCache(
          cacheScope,
          "work-schedules:company",
          5 * 60_000,
          async () => {
            try {
              const response = await apiRequest<{ schedules: WorkScheduleSlot[] } | WorkScheduleSlot[]>(
                "/work-schedules",
                { signal: controller.signal },
              );
              return Array.isArray(response) ? response : response.schedules ?? [];
            } catch {
              const perPerson = await Promise.all(
                selectedPeople.map(({ id }) =>
                  apiRequest<{ schedules: WorkScheduleSlot[] } | WorkScheduleSlot[]>(
                    `/collaborators/${encodeURIComponent(id)}/work-schedules`,
                    { signal: controller.signal },
                  )
                    .then((res) => (Array.isArray(res) ? res : res.schedules ?? []))
                    .catch(() => []),
                ),
              );
              return perPerson.flat();
            }
          },
          refresh > 0,
        );
        if (controller.signal.aborted) return;

        const byPerson = new Map<string, WorkScheduleSlot[]>();
        for (const person of selectedPeople) {
          byPerson.set(person.id, []);
        }
        const selectedSet = new Set(selectedPeople.map((person) => person.id));
        const filteredSlots: WorkScheduleSlot[] = [];
        for (const slot of allSlots) {
          if (!slot.collaboratorId || !selectedSet.has(slot.collaboratorId)) continue;
          filteredSlots.push(slot);
          const list = byPerson.get(slot.collaboratorId) ?? [];
          list.push(slot);
          byPerson.set(slot.collaboratorId, list);
        }
        setWorkSchedules({ people: selectedPeople, slots: filteredSlots, byPerson });
        return;
      }

      const ownSlots = await fetchWithTenantCache(
        cacheScope,
        "work-schedules:me",
        5 * 60_000,
        () =>
          apiRequest<{ schedules: WorkScheduleSlot[] } | WorkScheduleSlot[]>(
            "/me/work-schedules",
            { signal: controller.signal },
          )
            .then((response) => (Array.isArray(response) ? response : response.schedules ?? []))
            .catch(() => []),
        refresh > 0,
      );
      if (controller.signal.aborted) return;
      const byPerson = new Map<string, WorkScheduleSlot[]>();
      if (selectedPeople[0]) {
        byPerson.set(selectedPeople[0].id, ownSlots);
      }
      setWorkSchedules({ people: selectedPeople, slots: ownSlots, byPerson });
    }

    void loadSchedules();
    return () => controller.abort();
  }, [company.id, isOwner, selectedPeople, session.id, showTimeGrid, refresh]);
  const filteredPersonIds = useMemo(() => selectedPersonIds === null ? null : new Set(selectedPeople.map(({ id }) => id)), [selectedPeople, selectedPersonIds]);
  const gridPersonId = selectedPeople.length === 1 ? selectedPeople[0].id : undefined;
  const blocks = useMemo(() => schedule.rows.filter((block) => !filteredPersonIds || !block.collaboratorId || filteredPersonIds.has(block.collaboratorId)),
    [filteredPersonIds, schedule.rows]);
  const periodRows = useMemo(() => main.rows.filter((row) => !filteredPersonIds || filteredPersonIds.has(row.collaboratorId)), [main.rows, filteredPersonIds]);
  const metricRows = view === "month" ? periodRows.filter((row) => clock(row.startsAt).date.slice(0, 7) === focus.slice(0, 7)) : periodRows;
  const miniCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const all = new Map<string, Appointment>();
    for (const row of mini.rows) if (row?.id) all.set(row.id, row);
    for (const row of main.rows) if (row?.id) all.set(row.id, row);
    for (const row of all.values()) {
      if (filteredPersonIds && !filteredPersonIds.has(row.collaboratorId)) continue;
      if (!row.startsAt || Number.isNaN(Date.parse(row.startsAt))) continue;
      const day = clock(row.startsAt).date;
      counts.set(day, (counts.get(day) ?? 0) + 1);
    }
    return counts;
  }, [mini.rows, main.rows, filteredPersonIds, clock]);
  const paymentIds = useMemo(() => canManagePayments ? [...new Set([...periodRows.map((row) => row.id), ...(opened ? [opened.id] : [])])].sort().join(",") : "", [canManagePayments, opened, periodRows]);
  const paymentKey = `${paymentIds}/${changedPayment}/${refresh}`;
  const [pay, setPay] = useState<{ key: string; rows?: Map<string, AgendaPayment>; error?: boolean }>({ key: "" });
  useEffect(() => {
    if (!paymentIds) return;
    const ctl = new AbortController();
    void getPaymentSummaries(paymentIds.split(","), ctl.signal)
      .then((rows) => { if (!ctl.signal.aborted) setPay({ key: paymentKey, rows }); })
      .catch(() => { if (!ctl.signal.aborted) setPay({ key: paymentKey, error: true }); });
    return () => ctl.abort();
  }, [paymentIds, paymentKey]);

  const visiblePayments = pay.key === paymentKey ? pay.rows : undefined;
  const paymentError = pay.key === paymentKey && pay.error;
  const displayedPayments = visiblePayments ?? (pay.key.endsWith(`/${changedPayment}/${refresh}`) ? pay.rows : undefined);
  const paymentLoading = pay.key !== paymentKey && !displayedPayments && periodRows.some((row) => row.status === "COMPLETED");
  const readyToComplete = useMemo(() => global.confirmed.filter((row) => isReadyToComplete(row, now)), [global.confirmed, now]);
  // Pendências de datas anteriores a hoje (em aberto / aguardando fechamento ou pagamento).
  const pastPendingAppointments = useMemo(() => {
    if (!canManagePayments) return [] as Appointment[];
    const seen = new Map<string, Appointment>();
    const unpaidIds = new Set(global.unpaid.map((row) => row.id));
    const candidates = [...global.unpaid, ...global.confirmed, ...global.pending];
    for (const row of candidates) {
      if (!row?.startsAt || Number.isNaN(Date.parse(row.startsAt))) continue;
      const rowDate = clock(row.startsAt).date;
      if (rowDate >= today) continue;
      if (
        row.awaitingClosure === true ||
        row.status === "PENDING" ||
        row.status === "CONFIRMED" ||
        unpaidIds.has(row.id)
      ) {
        seen.set(row.id, row);
      }
    }
    return Array.from(seen.values()).sort(
      (a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt),
    );
  }, [canManagePayments, clock, global.confirmed, global.pending, global.unpaid, today]);
  const [pastPendingModalDismissed, setPastPendingModalDismissed] = useState(false);
  const [viewingPastPending, setViewingPastPending] = useState(false);
  const pastPendingByDay = useMemo(() => {
    const grouped = new Map<string, Appointment[]>();
    for (const row of pastPendingAppointments) {
      const day = clock(row.startsAt).date;
      const list = grouped.get(day) ?? [];
      list.push(row);
      grouped.set(day, list);
    }
    return grouped;
  }, [clock, pastPendingAppointments]);
  // Contadores por estado para os pills da barra lateral (sem banners grandes no topo da grade).
  const statusChipCounts = useMemo(() => {
    let pending = 0;
    let confirmed = 0;
    let pendingPayment = 0;
    let completed = 0;
    let canceled = 0;
    let awaitingClosure = 0;
    for (const row of periodRows) {
      if (row.status === "PENDING") pending += 1;
      else if (row.status === "CONFIRMED") confirmed += 1;
      else if (row.status === "PENDING_PAYMENT") pendingPayment += 1;
      else if (row.status === "COMPLETED") completed += 1;
      else if (row.status === "CANCELED" || row.status === "NO_SHOW") canceled += 1;
      if (
        canManagePayments &&
        (row.awaitingClosure === true ||
          isUnpaidCompleted(row, displayedPayments?.get(row.id)))
      ) {
        awaitingClosure += 1;
      }
    }
    return { pending, confirmed, pendingPayment, completed, canceled, awaitingClosure };
  }, [periodRows, canManagePayments, displayedPayments]);
  const shown = useMemo(() => periodRows.filter((row) => {
    // Quando o toggle "Mostrar cancelados" estiver desligado, oculta cancelados salvo se o filtro explícito de cancelados estiver ativo.
    if (!showCanceled && row.status === "CANCELED" && status !== "CANCELED" && status !== "CANCELED_OR_ABSENT") {
      return false;
    }
    if (status === "readyToComplete") return isReadyToComplete(row, now);
    if (status === "unpaidCompleted" || status === "awaitingClosure") {
      return row.awaitingClosure === true || isUnpaidCompleted(row, displayedPayments?.get(row.id));
    }
    return filterStatus(row, status);
  }), [now, periodRows, showCanceled, status, displayedPayments]);
  const rowsByDay = useMemo(() => {
    const rows = new Map<string, Appointment[]>();
    for (const row of shown) {
      if (!row?.startsAt || Number.isNaN(Date.parse(row.startsAt))) continue;
      const date = clock(row.startsAt).date;
      const startDay = date < range.from ? range.from : date;
      let appointmentDays = [startDay];
      if (showTimeGrid && Number.isFinite(Date.parse(row.endsAt))) {
        const end = clock(row.endsAt);
        appointmentDays = range.days.filter((day) => day >= startDay && (day < end.date || (day === end.date && end.minute > 0)));
      }
      for (const day of appointmentDays) {
        const group = rows.get(day) ?? [];
        group.push(row);
        rows.set(day, group);
      }
    }
    return rows;
  }, [clock, shown, range.days, range.from, showTimeGrid]);
  const monthCounts = useMemo(() => new Map(Array.from(rowsByDay, ([day, rows]) => [day, rows.length])), [rowsByDay]);

  const summaryCounts = useMemo(() => {
    let completed = 0;
    let canceled = 0;
    let onlyCanceled = 0;
    for (const row of metricRows) {
      if (row.status === "COMPLETED") completed += 1;
      else if (row.status === "CANCELED") {
        canceled += 1;
        onlyCanceled += 1;
      } else if (row.status === "NO_SHOW") {
        canceled += 1;
      }
    }
    return { total: metricRows.length, completed, canceled, onlyCanceled };
  }, [metricRows]);

  const metrics: { filter: StatusFilter; label: string; count: number }[] = [
    { filter: "", label: isOwner ? "Total" : copy.total, count: metricRows.length },
    ...([ ["COMPLETED", copy.completed], ["PENDING", copy.pending], ["CANCELED_OR_ABSENT", copy.canceled] ] as const)
      .map(([filter, label]) => ({ filter, label, count: metricRows.filter((row) => filterStatus(row, filter)).length })),
  ];
  const expectedCommission = isOwner ? 0 : metricRows
    .filter((row) => row.status !== "CANCELED" && row.status !== "NO_SHOW")
    .reduce((total, row) => total + Math.round(row.servicePriceInCentsSnapshot * row.commissionPercentageSnapshot / 100), 0);

  function navigate(date: string) { setFocus(date); setMiniMonth(date); setHighlightedId(""); }
  // Garante re-centralização na linha da hora atual mesmo quando a data exibida já for hoje.
  function handleGoToday() {
    navigate(today);
    setScrollToNowSignal((value) => value + 1);
  }
  function handleManualRefresh() {
    setRefresh((value) => value + 1);
    setScrollToNowSignal((value) => value + 1);
  }
  function changeStatus(value: Filter) { setStatus(value); setHighlightedId(""); setOpenedFromAlert(false); }
  function openAppointmentDetails(row: Appointment) {
    lastOpenedTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setActionError("");
    setQuickSheetAppointment(null);
    setOpened(row);
  }
  function handleAppointmentSelect(row: Appointment) {
    // Em dispositivos touch ou mobile (< 768px), o toque abre direto o bottom sheet rápido
    if (isCoarsePointer || isMobileViewport) {
      setActionError("");
      setQuickSheetAppointment(row);
      return;
    }
    openAppointmentDetails(row);
  }
  function closeOpenedDetails() {
    setOpened(null);
    setActionError("");
    if (openedFromAlert) {
      setStatus("");
      setOpenedFromAlert(false);
    }
    const trigger = lastOpenedTriggerRef.current;
    lastOpenedTriggerRef.current = null;
    if (trigger && trigger.isConnected) {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }

  // Restaura o filtro lateral para "Todos os status" quando não restarem pendências no alerta ativo
  useEffect(() => {
    if (status === "readyToComplete" && readyToComplete.length === 0) {
      setStatus("");
      setOpenedFromAlert(false);
    } else if (status === "unpaidCompleted" && global.unpaid.length === 0) {
      setStatus("");
      setOpenedFromAlert(false);
    } else if (openedFromAlert && status === "PENDING" && global.pending.length === 0) {
      setStatus("");
      setOpenedFromAlert(false);
    }
  }, [status, openedFromAlert, readyToComplete.length, global.unpaid.length, global.pending.length]);
  function changePeriod(direction: number) {
    navigate(view === "month" || view === "list" ? shiftAgendaMonth(focus, direction) : shiftAgendaDay(focus, direction * (view === "week" ? 7 : 1)));
  }

  function handleRescheduleDrop(appointment: Appointment, targetDate: string, targetMinute: number, targetPersonId: string) {
    const targetStartsAt = localDayMinuteToUtcIso(targetDate, targetMinute, timezone);
    const durationMs = appointment.serviceDurationMinutesSnapshot * 60_000;
    const targetEndsAt = new Date(Date.parse(targetStartsAt) + durationMs).toISOString();
    if (overlapsScheduleBlock(schedule.rows, Date.parse(targetStartsAt), Date.parse(targetEndsAt), targetPersonId)) return;
    setPendingReschedule({
      appointment,
      targetPersonId,
      targetStartsAt,
      targetEndsAt,
    });
  }

  async function confirmReschedule() {
    if (!pendingReschedule || busy) return;
    const { appointment, targetPersonId, targetStartsAt, targetEndsAt } = pendingReschedule;
    const start = Date.parse(targetStartsAt);
    const end = Date.parse(targetEndsAt);
    if (findAppointmentConflict(main.rows, { id: appointment.id, collaboratorId: targetPersonId }, start, end)) {
      setPendingReschedule(null);
      toast.warning(copy.professionalAlreadyBooked);
      return;
    }
    if (overlapsScheduleBlock(schedule.rows, start, end, targetPersonId)) {
      setPendingReschedule(null);
      toast.error(copy.blockedTime);
      return;
    }
    setBusy(appointment.id);
    setActionError("");
    try {
      await apiRequest<Appointment>(`/appointments/${appointment.id}/reschedule`, {
        method: "PATCH",
        body: { startsAt: targetStartsAt, ...(targetPersonId !== appointment.collaboratorId && { collaboratorId: targetPersonId }) },
      });
      toast.success(copy.rescheduledSuccess);
      setRefresh((value) => value + 1);
      setPendingReschedule(null);
    } catch (error) {
      const message = error instanceof ApiError && error.status === 409
        ? copy.rescheduleConflict
        : t.errors.networkDescription;
      toast.error(message);
      setActionError(message);
      setPendingReschedule(null);
    } finally {
      setBusy("");
    }
  }

  function handleEmptySlotSelect(date: string, minute: number, endMinute?: number, targetPersonId?: string) {
    if (!isOwner) return;
    setEditor({
      mode: "new",
      date,
      time: localDayMinuteToUtcIso(date, minute, timezone),
      endTime: endMinute === undefined ? undefined : localDayMinuteToUtcIso(date, endMinute, timezone),
      personId: targetPersonId,
    });
  }

  function dismissWaitlistOffer() {
    setOffer(null);
    setOfferError("");
    setVacancies((current) => current.slice(1));
  }

  async function confirmWaitlistPlacement() {
    if (!offer || offer.vacancy !== vacancy || placementPending.current) return;
    if (!waitlist.entries.some((entry) => entry.id === offer.entry.id)) return;
    placementPending.current = true;
    setPlacingWaitlist(true);
    setOfferError("");
    const { entry } = offer;
    const payload: CreateAppointmentPayload = {
      serviceId: entry.serviceId,
      collaboratorId: vacancy.collaboratorId,
      startsAt: vacancy.startsAt,
      clientName: entry.clientName,
      clientPhone: entry.clientPhone,
      notes: entry.notes,
      initialStatus: "PENDING",
    };
    async function bookEntry() {
      if (!waitlist.hasEntry(entry.id)) return null;
      const row = await apiRequest<Appointment>("/appointments", { method: "POST", body: payload });
      waitlist.removeEntry(entry.id);
      return row;
    }
    try {
      const row = navigator.locks
        ? await navigator.locks.request(`waitlist-placement/${company.id}/${entry.id}`, bookEntry)
        : await bookEntry();
      dismissWaitlistOffer();
      if (!row) return;
      saved(row);
      const draft = buildWhatsAppReminderDraft(row, locale, timezone, "placement", {
        companyName: company?.companyName,
        professionalName: staff.get(row.collaboratorId)?.name,
        reminders: settings.reminders,
        appUrl: bookingAppUrl,
      });
      toast.success("Encaixe confirmado!", draft ? {
        duration: 15_000,
        action: {
          label: "Enviar WhatsApp",
          onClick: () => {
            void dispatchInternalWhatsAppMessage({
              to: draft.phone,
              content: draft.message,
              originModule: "AGENDA",
              purpose: "REMINDER",
              contactName: row.clientName,
            })
              .then(() => toast.success("Mensagem enviada via WhatsApp interno!"))
              .catch((err) =>
                toast.error(
                  err instanceof ApiError
                    ? err.message
                    : "Não foi possível enviar a mensagem pelo WhatsApp interno.",
                ),
              );
          },
        },
      } : undefined);
    } catch (failure) {
      setOfferError(failure instanceof ApiError && failure.status === 409
        ? "O horário já está ocupado. O cliente continua na fila de espera."
        : "Não foi possível confirmar o encaixe. O cliente continua na fila de espera.");
    } finally {
      placementPending.current = false;
      setPlacingWaitlist(false);
    }
  }

  function saved(row: Appointment) {
    seenBookings.current.add(row.id);
    setEditor(null);
    setActionError("");
    setRefresh((value) => value + 1);
    navigate(clock(row.startsAt).date);
    setSelectedPersonIds(null); setStatus("");
    setOpened(row);
  }

  function openPayments(appointmentId: string, closingOrder = false) {
    setOpened(null);
    if (openedFromAlert) {
      setStatus("");
      setOpenedFromAlert(false);
    }
    setReceipt({ id: appointmentId, closingOrder });
  }

  async function offerPayment(row: Appointment) {
    if (row.usesClubBenefit || row.servicePriceInCentsSnapshot === 0) {
      toast.success(copy.completedSuccess);
      return;
    }
    const [payment] = await apiRequest<AgendaPayment[]>("/finance/appointments/payment-summary", {
      query: { ids: row.id },
    }).catch(() => []);
    toast.success(copy.completedSuccess, isUnpaidCompleted(row, payment) ? {
      action: { label: t.finance.registerReceipt, onClick: () => openPayments(row.id) },
      classNames: { actionButton: "cursor-pointer" },
    } : undefined);
  }

  async function update(
    row: Appointment,
    next: UpdatableAppointmentStatus,
    reason?: string,
    overridePhone?: string,
  ) {
    if (busy) return;
    if (next === "COMPLETED" && Date.now() < Date.parse(row.endsAt)) return;

    const isConfirmingPending = isOwner && row.status === "PENDING" && next === "CONFIRMED";
    const effectivePhone = (overridePhone ?? row.clientPhone ?? "").trim();
    const effectivePhoneDigits = effectivePhone.replace(/\D/g, "");
    const clientAlreadyExists = isConfirmingPending
      ? hasRegisteredClient({
          phone: effectivePhone,
          name: row.clientName,
          excludeAppointmentId: row.id,
        })
      : true;

    // Se o agendamento pendente veio sem telefone e o cliente ainda não está cadastrado, solicita o número antes de concluir
    if (isConfirmingPending && !clientAlreadyExists && effectivePhoneDigits.length < 8) {
      setMissingPhoneConfirm({
        appointment: row,
        phone: row.clientPhone ?? "",
        error: "",
      });
      return;
    }

    setBusy(row.id);
    setActionError("");
    try {
      const updated = await apiRequest<Appointment>(`/appointments/${row.id}/status`, { method: "PATCH", body: { status: next, cancellationReason: reason } });
      setOpened((current) => current?.id === updated.id ? updated : current);
      if (openedFromAlert) {
        setStatus("");
        setOpenedFromAlert(false);
      }
      if (next === "CANCELED") {
        setCanceling(null);
        if (isOwner && hasWaitlist) registerVacancy(updated);
      }
      if (isConfirmingPending) setMissingPhoneConfirm(null);
      setRefresh((value) => value + 1);

      // Cadastra automaticamente o novo cliente na base ao confirmar um agendamento pendente
      if (isConfirmingPending && updated.status === "CONFIRMED" && !clientAlreadyExists && effectivePhoneDigits.length >= 8) {
        createClient({
          name: updated.clientName,
          phone: effectivePhone,
        });
        toast.success("Novo cliente cadastrado automaticamente na base");
      }

      if (updated.status === "COMPLETED") {
        if (canManagePayments) void offerPayment(updated);
        else toast.success(copy.completedSuccess);
      }
    } catch (error) {
      setActionError(error instanceof ApiError && error.message === "Cannot complete an appointment before it ends."
        ? copy.endHint(formatTimeInTimezone(row.endsAt, timezone, locale)) : t.errors.networkDescription);
    } finally { setBusy(""); }
  }

  function submitMissingPhoneConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!missingPhoneConfirm) return;
    const trimmedPhone = missingPhoneConfirm.phone.trim();
    const digits = trimmedPhone.replace(/\D/g, "");
    if (digits.length < 8) {
      setMissingPhoneConfirm((prev) =>
        prev ? { ...prev, error: "Informe um telefone válido com DDD para concluir o cadastro do cliente." } : null,
      );
      return;
    }
    void update(missingPhoneConfirm.appointment, "CONFIRMED", undefined, trimmedPhone);
  }

  function submitCancellation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = cancelReason.trim();
    if (!reason) { setActionError(t.common.cancelReasonRequired); return; }
    if (canceling) void update(canceling, "CANCELED", reason);
  }

  function itemProps(row: Appointment): AgendaItemProps {
    return {
      appointment: row, currency, timezone, now, person: staff.get(row.collaboratorId), busy: !!busy,
      isOwner,
      companyName: company?.companyName, reminders: settings.reminders, bookingAppUrl,
      isFirstVisit: firstVisitClientIds.has(getCanonicalClientId(row.clientPhone, row.clientName)),
      ...(canManagePayments ? {
        payment: displayedPayments?.get(row.id),
        paymentError,
        onPayments: () => openPayments(row.id),
        onCloseOrder: row.awaitingClosure === true ? () => openPayments(row.id, true) : undefined,
      } : {}),
      commissionLabel: isOwner ? undefined : `+${formatPriceFromCents(Math.round(row.servicePriceInCentsSnapshot * row.commissionPercentageSnapshot / 100), locale, currency)}`,
      actions: {
        onStatusChange: (value) => void update(row, value),
        onCancel: () => { setOpened(null); setCanceling(row); setCancelReason(""); setActionError(""); },
        onReschedule: isOwner ? () => { setOpened(null); setEditor(row); } : undefined,
      },
    };
  }

  async function revertCompletedAppointment(
    row: Appointment,
    reason: string,
    ownerPassword: string,
  ): Promise<{ ok: true } | { ok: false; code: string }> {
    setBusy(row.id);
    setActionError("");
    try {
      const result = await apiRequest<{ appointment: Appointment }>(
        `/appointments/${encodeURIComponent(row.id)}/revert-completion`,
        {
          method: "POST",
          body: { reason, ownerPassword },
        },
      );
      setOpened(result.appointment);
      setRefresh((value) => value + 1);
      toast.success(
        locale === "es"
          ? "Atención revertida a Confirmado y registrada en auditoría."
          : "Atendimento revertido para Confirmado e registrado na auditoria.",
      );
      return { ok: true };
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "UNKNOWN_ERROR";
      return { ok: false, code: message };
    } finally {
      setBusy("");
    }
  }

  function renderEvent(
    row: Appointment,
    compact: boolean,
    showAlertActions = true,
    variant: "day" | "week" | "month" = "day",
    layout?: { narrow: boolean; short: boolean; durationMinutes: number; heightPx?: number },
  ) {
    const person = staff.get(row.collaboratorId);
    const start = formatTimeInTimezone(row.startsAt, timezone, locale);
    const end = formatTimeInTimezone(row.endsAt, timezone, locale);
    const payment = displayedPayments?.get(row.id);
    const paid = isAppointmentPaid(payment);
    const awaitingClosure = row.awaitingClosure === true;
    const unpaidCompleted = showAlertActions && isUnpaidCompleted(row, payment);
    const isCanceled = row.status === "CANCELED";
    const isInactive = isInactiveAppointmentStatus(row.status);
    const needsCompletion =
      row.status === "CONFIRMED" &&
      !Number.isNaN(Date.parse(row.endsAt)) &&
      (now || Date.now()) >= Date.parse(row.endsAt);
    // Regra estrita de selos verdes:
    // 1) Horário encerrado e ainda não concluído -> selo "Concluir" (mesmo se já estiver pago).
    // 2) Concluído sem pagamento registrado (e com canManagePayments) -> selo "Cobrar".
    // 3) Concluído e pago -> nenhum selo. Nunca exibir "Cobrar" antes de concluir.
    const needsCompleteBadge =
      showAlertActions &&
      row.status !== "COMPLETED" &&
      !isInactive &&
      (needsCompletion || awaitingClosure);
    const needsChargeBadge =
      showAlertActions &&
      canManagePayments &&
      row.status === "COMPLETED" &&
      !paid &&
      (unpaidCompleted || awaitingClosure);
    const hasActionBadge = needsCompleteBadge || needsChargeBadge;
    const isFitIn = Boolean(row.isFitIn);
    const isRescheduled = isRescheduledAppointment(row);
    const fitInLabel = "Encaixe";
    const rescheduledLabel = locale === "es" ? "Reprogramado" : "Reagendado";
    const statusLabel = needsCompleteBadge
      ? "Aguardando fech."
      : row.status === "PENDING" || row.status === "PENDING_PAYMENT"
        ? "Por confirmar"
        : row.status === "COMPLETED"
          ? "Finalizado"
          : row.status === "NO_SHOW"
            ? "Faltou"
            : t.status[row.status];
    const firstName = row.clientName.trim().split(/\s+/)[0] || row.clientName;
    const statusAccent = getAgendaStatusAccent(row.status, isFitIn, isRescheduled);
    const secondaryInk = getAgendaSecondaryInk(row.status, isFitIn, isRescheduled);
    const description = [
      isFitIn ? fitInLabel : null,
      isRescheduled ? rescheduledLabel : null,
      row.clientName,
      row.serviceNameSnapshot,
      `${start} – ${end}`,
      person?.name,
      statusLabel,
      unpaidCompleted ? copy.unpaidCompleted : paid ? copy.paid : null,
    ]
      .filter(Boolean)
      .join(" · ");

    const cardStyle = getAgendaCardStyle(row, mode === "dark");
    const durationMinutes = layout?.durationMinutes ?? row.serviceDurationMinutesSnapshot ?? 30;
    const isShort30 = durationMinutes <= 30;
    const isMedium31to44 = durationMinutes > 30 && durationMinutes < 45;
    const isNarrow = Boolean(layout?.narrow);
    const canceledStrike = isCanceled ? "line-through decoration-current/60" : "";

    // Visão Mês: pílula de uma linha (altura 24px): [avatar profissional 16px] [ícone] horário + nome
    if (variant === "month") {
      return (
        <div
          data-agenda-status={row.status}
          data-agenda-fit-in={isFitIn || undefined}
          data-agenda-rescheduled={isRescheduled || undefined}
          data-agenda-event
          data-agenda-highlighted={row.id === highlightedId || undefined}
          style={cardStyle}
          className={`relative flex h-6 w-full min-w-0 items-center overflow-hidden rounded-[7px] border border-l-[3px] px-1.5 shadow-xs hover:shadow-sm transition-all duration-150 ${
            isCanceled ? "opacity-75" : ""
          } ${row.id === highlightedId ? "ring-2 ring-inset ring-accent" : ""}`}
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleAppointmentSelect(row);
            }}
            title={`${isFitIn ? `${fitInLabel} · ` : ""}${isRescheduled ? `${rescheduledLabel} · ` : ""}${start}–${end} · ${row.clientName} · ${row.serviceNameSnapshot} · ${statusLabel}`}
            aria-label={`${copy.openDetails} · ${description}`}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 overflow-hidden text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            {person && (
              <ProfessionalAvatar
                person={person}
                className="size-4 text-[8px]"
                ringColor={statusAccent}
              />
            )}
            <span style={{ color: statusAccent }} className="inline-flex shrink-0 items-center">
              <AgendaStatusIcon
                status={row.status}
                isFitIn={isFitIn}
                isRescheduled={isRescheduled}
                className="size-2.5 shrink-0"
              />
            </span>
            <span style={{ color: secondaryInk }} className="shrink-0 text-[11px] font-medium tabular-nums">
              {start}
            </span>
            <span className={`min-w-0 flex-1 truncate text-[11px] font-semibold ${canceledStrike}`}>
              {firstName}
            </span>
            {isFitIn && <FitInBadge iconOnly label={fitInLabel} />}
            {!isFitIn && isRescheduled && !isCanceled && (
              <RescheduledBadge iconOnly label={rescheduledLabel} />
            )}
          </button>
        </div>
      );
    }

    // Visão Semana: card da grade com avatar do profissional (18px) no canto superior direito
    if (variant === "week") {
      return (
        <div
          data-agenda-status={row.status}
          data-agenda-fit-in={isFitIn || undefined}
          data-agenda-rescheduled={isRescheduled || undefined}
          data-agenda-event
          data-agenda-highlighted={row.id === highlightedId || undefined}
          style={cardStyle}
          className={`relative flex size-full min-w-0 overflow-visible rounded-[10px] ${AGENDA_CARD_ELEVATION_CLASS} ${
            isCanceled ? "opacity-75" : ""
          } ${row.id === highlightedId ? "ring-2 ring-inset ring-accent" : ""}`}
        >
          <button
            type="button"
            onClick={() => handleAppointmentSelect(row)}
            title={`${isFitIn ? `${fitInLabel} · ` : ""}${isRescheduled ? `${rescheduledLabel} · ` : ""}${start}–${end} · ${row.clientName} · ${row.serviceNameSnapshot} · ${person?.name ?? ""} · ${statusLabel}`}
            aria-label={`${copy.openDetails} · ${description}`}
            className={`flex min-w-0 flex-1 cursor-pointer flex-col items-start overflow-hidden pl-2 pr-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent group-active/agenda-drag:cursor-grabbing ${
              isShort30 || isNarrow ? "justify-center py-0.5" : "justify-start gap-0.5 py-1.5"
            }`}
          >
            {isShort30 ? (
              <span className="flex w-full min-w-0 items-center gap-1 leading-tight">
                <span style={{ color: statusAccent }} className="inline-flex shrink-0 items-center">
                  <AgendaStatusIcon
                    status={row.status}
                    isFitIn={isFitIn}
                    isRescheduled={isRescheduled}
                    className="size-2.5 shrink-0"
                  />
                </span>
                <span style={{ color: secondaryInk }} className="shrink-0 text-[11px] font-medium tabular-nums">
                  {start}
                </span>
                <span data-agenda-week-name className={`min-w-0 flex-1 truncate text-[12px] font-semibold ${canceledStrike}`}>
                  {firstName}
                </span>
                {isFitIn && <FitInBadge iconOnly label={fitInLabel} />}
                {person && (
                  <ProfessionalAvatar
                    person={person}
                    className="size-[18px] text-[8px]"
                    ringColor={statusAccent}
                  />
                )}
              </span>
            ) : (
              <>
                <span className="flex w-full min-w-0 items-center justify-between gap-1 leading-tight">
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <span style={{ color: statusAccent }} className="inline-flex shrink-0 items-center">
                      <AgendaStatusIcon
                        status={row.status}
                        isFitIn={isFitIn}
                        isRescheduled={isRescheduled}
                        className="size-3 shrink-0"
                      />
                    </span>
                    <span style={{ color: secondaryInk }} className="truncate text-[11px] font-medium tabular-nums">
                      {start}
                    </span>
                    {isFitIn && <FitInBadge iconOnly label={fitInLabel} />}
                  </span>
                  {person && (
                    <ProfessionalAvatar
                      person={person}
                      className="size-[18px] text-[8px]"
                      ringColor={statusAccent}
                    />
                  )}
                </span>
                <span data-agenda-week-name className={`w-full truncate text-[12px] font-semibold leading-tight ${canceledStrike}`}>
                  {row.clientName}
                </span>
                {!isMedium31to44 && !isNarrow && (
                  <span style={{ color: secondaryInk }} className={`w-full truncate text-[11px] leading-tight ${canceledStrike}`}>
                    {row.serviceNameSnapshot}
                  </span>
                )}
              </>
            )}
          </button>
        </div>
      );
    }

    // Visão Dia: layout guiado pela ALTURA em pixels (heightPx), fundo encorpado, barra lateral 4px
    const heightPx = layout?.heightPx ?? durationMinutes * 2.8;
    const isTinyHeight = heightPx < 40;
    const isCompactHeight = heightPx >= 40 && heightPx < 56;
    const isNoShow = row.status === "NO_SHOW";
    const hasRoomForFooter = isNoShow ? heightPx >= 56 : hasActionBadge ? heightPx >= 90 : heightPx >= 76;

    if (isCanceled) {
      return (
        <div
          data-agenda-status={row.status}
          data-agenda-fit-in={isFitIn || undefined}
          data-agenda-event
          data-agenda-highlighted={row.id === highlightedId || undefined}
          style={cardStyle}
          className={`relative flex h-full w-full min-w-0 items-center overflow-visible rounded-[8px] opacity-75 ${AGENDA_CARD_ELEVATION_CLASS} ${
            row.id === highlightedId ? "ring-2 ring-inset ring-accent" : ""
          }`}
        >
          <button
            type="button"
            onClick={() => handleAppointmentSelect(row)}
            aria-label={`${copy.openDetails} · ${description}`}
            className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 overflow-hidden px-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
          >
            <span style={{ color: "var(--agenda-canceled-accent)" }} className="inline-flex shrink-0 items-center">
              <AgendaStatusIcon status="CANCELED" className="size-3.5 shrink-0" />
            </span>
            <span
              style={{ color: secondaryInk }}
              className="shrink-0 text-[12px] font-medium tabular-nums"
            >
              {start}
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold line-through decoration-current/60">
              {row.clientName}
            </span>
            <span
              style={{ color: secondaryInk }}
              className="shrink-0 text-[11px] font-medium"
            >
              Cancelado
            </span>
          </button>
        </div>
      );
    }

    return (
      <div
        data-agenda-status={row.status}
        data-agenda-fit-in={isFitIn || undefined}
        data-agenda-event
        data-agenda-highlighted={row.id === highlightedId || undefined}
        style={cardStyle}
        className={`relative flex size-full min-w-0 overflow-visible rounded-[8px] ${AGENDA_CARD_ELEVATION_CLASS} ${
          row.id === highlightedId ? "ring-2 ring-inset ring-accent" : ""
        }`}
      >
        <button
          type="button"
          onClick={() => handleAppointmentSelect(row)}
          aria-label={`${copy.openDetails} · ${description}`}
          className={`flex min-w-0 flex-1 cursor-pointer flex-col items-start overflow-hidden px-2.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent group-active/agenda-drag:cursor-grabbing ${
            isTinyHeight
              ? "justify-center py-0.5"
              : isCompactHeight
                ? "justify-center gap-0.5 py-1"
                : "justify-start gap-0.5 py-[8px]"
          }`}
        >
          {isTinyHeight ? (
            /* altura < 40px: uma linha — "17:45  Nome" (serviço apenas no hover) */
            <span className="flex w-full min-w-0 items-center gap-2 leading-tight">
              <span
                style={{ color: secondaryInk }}
                className="shrink-0 text-[12px] font-medium tabular-nums"
              >
                {start}
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                {row.clientName}
              </span>
              {isFitIn && <FitInBadge iconOnly label={fitInLabel} />}
            </span>
          ) : isCompactHeight ? (
            /* altura 40–55px: linha 1 nome; linha 2 "17:45 · Serviço" (serviço trunca) */
            <>
              <span className="w-full truncate text-[13px] font-semibold leading-tight">
                {row.clientName}
              </span>
              <span className="flex w-full min-w-0 items-center gap-1.5 leading-tight">
                <span
                  style={{ color: secondaryInk }}
                  className="min-w-0 flex-1 truncate text-[12px] tabular-nums"
                >
                  {start} · {row.serviceNameSnapshot}
                </span>
                {isFitIn && <FitInBadge compact label={fitInLabel} />}
              </span>
            </>
          ) : (
            /* altura >= 56px: 3 linhas — linha 1 nome; linha 2 horário; linha 3 serviço em linha própria (até 2 linhas); rodapé status só se sobrar altura */
            <>
              <span className="line-clamp-2 w-full break-words text-[13px] font-semibold leading-snug">
                {row.clientName}
              </span>

              <span
                style={{ color: secondaryInk }}
                className="w-full whitespace-nowrap text-[12px] font-medium leading-snug tabular-nums"
              >
                {start} – {end}
              </span>

              <span className="flex w-full min-w-0 items-start gap-1.5 leading-snug">
                <span
                  style={{ color: secondaryInk }}
                  className={`${isNarrow ? "truncate" : "line-clamp-2 break-words"} min-w-0 flex-1 text-[12px]`}
                >
                  {row.serviceNameSnapshot}
                </span>
                {isFitIn && <FitInBadge compact label={fitInLabel} />}
              </span>

              {hasRoomForFooter && (
                <span className="mt-auto flex w-full min-w-0 items-center gap-1.5 pt-1 leading-none">
                  <span style={{ color: statusAccent }} className="inline-flex shrink-0 items-center">
                    <AgendaStatusIcon
                      status={row.status}
                      isFitIn={isFitIn}
                      isRescheduled={isRescheduled}
                      className="size-3 shrink-0"
                    />
                  </span>
                  {!(isNarrow && hasActionBadge) && (
                    <span
                      style={{ color: isNoShow ? "currentColor" : secondaryInk }}
                      className={`min-w-0 truncate text-[11px] ${isNoShow ? "font-semibold" : "font-medium"}`}
                    >
                      {statusLabel}
                    </span>
                  )}
                  {needsCompleteBadge && (
                    <span
                      role="button"
                      tabIndex={0}
                      data-agenda-quick-action
                      data-agenda-complete-badge
                      onClick={(event) => {
                        event.stopPropagation();
                        if (row.status === "CONFIRMED") {
                          void update(row, "COMPLETED");
                        } else {
                          handleAppointmentSelect(row);
                        }
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          if (row.status === "CONFIRMED") {
                            void update(row, "COMPLETED");
                          } else {
                            handleAppointmentSelect(row);
                          }
                        }
                      }}
                      style={{
                        backgroundColor: "var(--agenda-action-bg)",
                        borderColor: "var(--agenda-action-border)",
                        color: "var(--agenda-action-ink)",
                      }}
                      className="ml-auto inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
                    >
                      <CheckCircle2 size={11} aria-hidden="true" />
                      <span>Concluir</span>
                    </span>
                  )}
                  {needsChargeBadge && (
                    <span
                      role="button"
                      tabIndex={0}
                      data-agenda-quick-action
                      data-agenda-charge-badge
                      onClick={(event) => {
                        event.stopPropagation();
                        openPayments(row.id, awaitingClosure);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          openPayments(row.id, awaitingClosure);
                        }
                      }}
                      style={{
                        backgroundColor: "var(--agenda-action-bg)",
                        borderColor: "var(--agenda-action-border)",
                        color: "var(--agenda-action-ink)",
                      }}
                      className="ml-auto inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
                    >
                      <CircleDollarSign size={11} aria-hidden="true" />
                      <span>Cobrar</span>
                    </span>
                  )}
                </span>
              )}
            </>
          )}
        </button>

        {/* Canto superior direito: ícone verde de ação (quando não há espaço no rodapé) + ícone WhatsApp */}
        {showAlertActions && !compact && (!isTinyHeight || hasActionBadge) && (
          <div className="flex shrink-0 items-start gap-1 pr-[8px] pt-[7px] [&:empty]:hidden">
            {needsCompleteBadge && !hasRoomForFooter && (
              <button
                type="button"
                data-agenda-quick-action
                data-agenda-complete-badge
                aria-label="Concluir"
                onClick={(event) => {
                  event.stopPropagation();
                  if (row.status === "CONFIRMED") {
                    void update(row, "COMPLETED");
                  } else {
                    handleAppointmentSelect(row);
                  }
                }}
                style={{
                  backgroundColor: "var(--agenda-action-bg)",
                  borderColor: "var(--agenda-action-border)",
                  color: "var(--agenda-action-ink)",
                }}
                className="inline-grid size-5 shrink-0 cursor-pointer place-items-center rounded-full border transition-opacity hover:opacity-90"
              >
                <CheckCircle2 size={12} aria-hidden="true" />
              </button>
            )}
            {needsChargeBadge && !hasRoomForFooter && (
              <button
                type="button"
                data-agenda-quick-action
                data-agenda-charge-badge
                aria-label="Cobrar"
                onClick={(event) => {
                  event.stopPropagation();
                  openPayments(row.id, awaitingClosure);
                }}
                style={{
                  backgroundColor: "var(--agenda-action-bg)",
                  borderColor: "var(--agenda-action-border)",
                  color: "var(--agenda-action-ink)",
                }}
                className="inline-grid size-5 shrink-0 cursor-pointer place-items-center rounded-full border transition-opacity hover:opacity-90"
              >
                <CircleDollarSign size={12} aria-hidden="true" />
              </button>
            )}
            {!isTinyHeight && (
              <WhatsAppLink
                appointment={row}
                timezone={timezone}
                person={person}
                companyName={company?.companyName}
                reminders={settings.reminders}
                bookingAppUrl={bookingAppUrl}
                glyphOnly
              />
            )}
          </div>
        )}
      </div>
    );
  }

  const visibleDateLabel = agendaRangeLabel(focus, range.days, view === "list" || view === "month", locale);
  const refreshButton = (
    <button
      type="button"
      aria-label={t.common.retry}
      title={t.common.retry}
      onClick={handleManualRefresh}
      className={`${control} min-w-11 px-0 lg:min-w-9 lg:w-9`}
    >
      <RotateCw size={15} className={isAgendaRefreshing ? "animate-spin" : ""} aria-hidden="true" />
    </button>
  );
  const metricCards = !isOwner ? (
    <section aria-label={copy.appointments} className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
      {metrics.map((metric, index) => {
        const active = status === metric.filter;
        const Icon = metricIcons[index];
        return (
          <button
            key={metric.filter}
            type="button"
            aria-pressed={active}
            onClick={() => changeStatus(active ? "" : metric.filter)}
            className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border bg-surface px-2.5 py-2 text-left transition-colors hover:border-accent sm:gap-2.5 sm:px-3 ${
              active ? "border-accent/65" : "border-border-subtle"
            }`}
          >
            <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${metricIconTones[index]}`}>
              <Icon size={15} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-medium leading-tight text-ink-secondary">{metric.label}</span>
              <strong className="block text-lg font-semibold leading-tight text-ink tabular-nums">
                {main.loading ? "—" : metric.count}
              </strong>
            </span>
          </button>
        );
      })}
    </section>
  ) : null;

    // Carrega contador de clientes ativos na Fila de Espera Inteligente para a data selecionada
  useEffect(() => {
    if (!isOwner) return;
    const controller = new AbortController();
    void operationsApi
      .listWaitlist({ date: focus }, controller.signal)
      .then(({ entries }) => {
        if (controller.signal.aborted) return;
        setSmartWaitlistCount(
          entries.filter((item) => item.status === "WAITING" || item.status === "NOTIFIED").length,
        );
      })
      .catch(() => {
        // Silencioso para não bloquear a agenda
      });
    return () => controller.abort();
  }, [focus, isOwner, refresh]);

  async function confirmCascadeDelay() {
    if (!cascadeDelayConfirm || operationsBusy) return;
    setOperationsBusy(true);
    try {
      const result = await operationsApi.cascadeDelay({
        collaboratorId: cascadeDelayConfirm.person.id,
        date: focus,
        delayMinutes: cascadeDelayConfirm.delayMinutes,
      });
      const personName = cascadeDelayConfirm.person.name;
      setCascadeDelayConfirm(null);
      setCascadeDelayResult({ personName, result });
      setRefresh((v) => v + 1);
      toast.success(
        `Agenda de ${personName} atrasada em +${result.delayMinutes}m (${result.notifiedCount} cliente(s) notificado(s) via WhatsApp).`,
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível aplicar o atraso em cascata.",
      );
    } finally {
      setOperationsBusy(false);
    }
  }

  async function confirmEmergencyAbsence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!emergencyConfirm || operationsBusy) return;
    setOperationsBusy(true);
    try {
      const result = await operationsApi.emergencyAbsence(
        emergencyConfirm.person.id,
        {
          date: focus,
          reason: emergencyConfirm.reason.trim() || undefined,
        },
      );
      const personName = emergencyConfirm.person.name;
      setEmergencyConfirm(null);
      setEmergencyResult({ personName, result });
      setRefresh((v) => v + 1);
      notifyOwnerAlertsUpdated();
      toast.success(
        `Modo Imprevisto ativado para ${personName}. ${result.notifiedCount} cliente(s) notificado(s) via WhatsApp.`,
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível ativar o Modo Imprevisto.",
      );
    } finally {
      setOperationsBusy(false);
    }
  }

  const activeFilterCount =
    (isOwner && selectedPersonIds !== null ? 1 : 0) + (status !== "" ? 1 : 0);

  function toggleProfessionalChip(personId: string) {
    if (selectedPersonIds === null) {
      setSelectedPersonIds(new Set([personId]));
      return;
    }
    const next = new Set(selectedPersonIds);
    if (next.has(personId)) {
      next.delete(personId);
    } else {
      next.add(personId);
    }
    setSelectedPersonIds(next.size === 0 || next.size === activePeople.length ? null : next);
  }

  function clearAllFilters() {
    setSelectedPersonIds(null);
    changeStatus("");
  }

  const statusChips: {
    value: StatusFilter;
    label: string;
    count: number;
    tone: StatusTone;
    requiresAttention?: boolean;
  }[] = useMemo(
    () => [
      { value: "PENDING", label: t.status.PENDING, count: statusChipCounts.pending, tone: "pending" },
      { value: "CONFIRMED", label: t.status.CONFIRMED, count: statusChipCounts.confirmed, tone: "confirmed" },
      {
        value: "PENDING_PAYMENT",
        label: t.status.PENDING_PAYMENT,
        count: statusChipCounts.pendingPayment,
        tone: "pending",
        requiresAttention: statusChipCounts.pendingPayment > 0,
      },
      { value: "COMPLETED", label: t.status.COMPLETED, count: statusChipCounts.completed, tone: "completed" },
      { value: "CANCELED_OR_ABSENT", label: copy.canceled, count: statusChipCounts.canceled, tone: "canceled" },
      ...(canManagePayments
        ? [
            {
              value: "awaitingClosure" as const,
              label: copy.awaitingClosure,
              count: statusChipCounts.awaitingClosure,
              tone: "warning" as const,
              requiresAttention: statusChipCounts.awaitingClosure > 0,
            },
          ]
        : []),
    ],
    [canManagePayments, copy.awaitingClosure, copy.canceled, statusChipCounts, t.status.COMPLETED, t.status.CONFIRMED, t.status.PENDING, t.status.PENDING_PAYMENT],
  );

  const sidebar = (
    <div className="divide-y divide-border-subtle">
      {/* Resumo e ação Atualizar no drawer abaixo de md */}
      {isOwner && (
        <div className="flex items-center justify-between gap-2 pb-3 md:hidden">
          {!main.loading ? (
            <p className="min-w-0 text-xs text-ink-secondary tabular-nums">
              {summaryCounts.total} total · {summaryCounts.completed} concluídos · {summaryCounts.canceled} cancelados
            </p>
          ) : (
            <span className="text-xs text-ink-muted">{t.common.loading}</span>
          )}
          <button
            type="button"
            onClick={() => setRefresh((value) => value + 1)}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
          >
            <RotateCw size={14} className={isAgendaRefreshing ? "animate-spin" : ""} aria-hidden="true" />
            <span>{t.common.retry}</span>
          </button>
        </div>
      )}

      {/* a) Mini-calendário do mês */}
      <div className="py-3 first:pt-0">
        <AgendaMonthGrid
          company={company}
          month={miniMonth}
          selected={focus}
          today={today}
          counts={miniCounts}
          onMonth={setMiniMonth}
          onSelect={(date) => {
            navigate(date);
            setAgendaFiltersOpen(false);
            if (view === "month") setView("day");
          }}
        />
      </div>

      {/* b) Fila de Espera: uma única linha com ícone, contagem e ação Abrir */}
      {isOwner && (
        <div className="flex items-center justify-between gap-2 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Users className="size-4 shrink-0 text-ink-secondary" aria-hidden="true" />
            <span className="truncate text-xs font-semibold text-ink">
              {locale === "es" ? "Lista de espera" : "Fila de Espera"}
            </span>
            <span className="rounded-full border border-border-subtle bg-subtle px-2 py-0.5 text-xs font-semibold text-ink tabular-nums">
              {smartWaitlistCount}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setAgendaFiltersOpen(false);
              setWaitlistDrawerOpen(true);
            }}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent lg:min-h-8"
          >
            {locale === "es" ? "Abrir" : "Abrir"}
          </button>
        </div>
      )}

      {/* c) Filtros: Profissionais (chips com avatar) + Status (chips com StatusDot) + Limpar */}
      <div className="space-y-3 pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-secondary">
            {locale === "es" ? "Filtros" : "Filtros"}
          </span>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-accent hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"
            >
              {locale === "es" ? "Limpiar" : "Limpar"}
            </button>
          )}
        </div>

        {isOwner && activePeople.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-ink-muted">
              {locale === "es" ? "Profesionales" : "Profissionais"}
            </p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Profissionais">
              <button
                type="button"
                aria-pressed={selectedPersonIds === null}
                onClick={() => setSelectedPersonIds(null)}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  selectedPersonIds === null
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                {locale === "es" ? "Todos" : "Todos"}
              </button>
              {activePeople.map((person) => {
                const active = selectedPersonIds !== null && selectedPersonIds.has(person.id);
                return (
                  <button
                    key={person.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleProfessionalChip(person.id)}
                    className={`inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      active
                        ? "border-accent bg-accent-soft text-ink font-semibold"
                        : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                    }`}
                  >
                    <ProfessionalAvatar person={person} className="size-6" />
                    <span className="max-w-28 truncate">{person.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-muted">{copy.status}</p>
            {(status !== "" || viewingPastPending) && (
              <button
                type="button"
                onClick={() => {
                  changeStatus("");
                  setViewingPastPending(false);
                }}
                className="cursor-pointer text-xs font-medium text-accent hover:underline"
              >
                {locale === "es" ? "Limpiar" : "Limpar"}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={copy.status}>
            {statusChips.map((chip) => {
              const active = !viewingPastPending && status === chip.value;
              const attention = Boolean(chip.requiresAttention);
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setViewingPastPending(false);
                    changeStatus(active ? "" : chip.value);
                  }}
                  className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    active
                      ? "border-accent bg-accent-soft font-semibold text-ink"
                      : attention
                        ? "animate-pulse border-[var(--agenda-pending-border)] bg-[var(--agenda-pending-bg)] font-semibold text-[var(--agenda-pending-ink)] hover:opacity-90"
                        : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                  }`}
                >
                  <StatusDot tone={chip.tone} label={`${chip.label} (${chip.count})`} />
                  {attention && (
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-[var(--agenda-pending-accent)]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  const handleGridQuickCancel = useCallback((row: Appointment) => {
    setOpened(null);
    setQuickSheetAppointment(null);
    setCanceling(row);
    setCancelReason("");
    setActionError("");
  }, []);
  const handleGridQuickReschedule = useCallback((row: Appointment) => {
    setEditor(row);
  }, []);
  const handleGridSelectDay = useCallback((date: string) => {
    setFocus(date);
    setMiniMonth(date);
    setHighlightedId("");
    setView("day");
  }, []);
  const handleGridRescheduleConflict = useCallback(() => {
    toast.warning(copy.professionalAlreadyBooked);
  }, [copy.professionalAlreadyBooked]);
  const handleGridCascadeDelay = useCallback((person: AgendaPerson, delayMinutes: CascadeDelayMinutes) => {
    setCascadeDelayConfirm({ person, delayMinutes });
  }, []);
  const handleGridEmergencyAbsence = useCallback((person: AgendaPerson) => {
    setEmergencyConfirm({ person, reason: "" });
  }, []);
  const handleGridBlockSchedule = useCallback((person: AgendaPerson) => {
    setEditor({ mode: "new", initialTab: "block", personId: person.id, date: focus });
  }, [focus]);
  const handleGridDeleteBlock = useCallback(async (block: ScheduleBlock, person: AgendaPerson) => {
    setOperationsBusy(true);
    try {
      await apiRequest<void>(`/schedule-blocks/${encodeURIComponent(block.id)}`, {
        method: "DELETE",
      });
      toast.success(`Bloqueio de ${person.name} removido com sucesso!`);
      setRefresh((count) => count + 1);
    } catch (err) {
      toast.error(
        err instanceof ApiError && err.message
          ? err.message
          : "Não foi possível remover o bloqueio.",
      );
    } finally {
      setOperationsBusy(false);
    }
  }, []);

  const gridSkeleton = (
    <div
      aria-busy="true"
      aria-label={t.common.loading}
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface"
    >
      <div className="grid grid-cols-[3.5rem_repeat(3,minmax(0,1fr))] border-b border-border-subtle p-2.5 gap-3">
        <div className="h-7 rounded bg-subtle animate-pulse" />
        <div className="h-7 rounded-lg bg-subtle animate-pulse" />
        <div className="h-7 rounded-lg bg-subtle animate-pulse" />
        <div className="h-7 rounded-lg bg-subtle animate-pulse" />
      </div>
      <div className="flex-1 space-y-4 p-4">
        {[1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="grid grid-cols-[3rem_repeat(3,minmax(0,1fr))] gap-3">
            <div className="h-4 w-10 rounded bg-subtle animate-pulse" />
            <div className="h-12 rounded-lg bg-subtle/70 animate-pulse" />
            <div className="h-12 rounded-lg bg-subtle/45 animate-pulse" />
            <div className="h-12 rounded-lg bg-subtle/70 animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );

  return <div data-slot="agenda-workspace" className={`min-w-0 max-w-full overflow-x-hidden [&_button:not(:disabled)]:cursor-pointer ${isOwner ? "flex h-full min-h-0 flex-col gap-3 overflow-hidden" : "space-y-4 sm:space-y-5"}`}>
    {!isOwner && <>
      <Toaster theme={mode} richColors position="bottom-right" />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold leading-tight tracking-tight text-ink sm:text-2xl">{t.collaborator.agendaTitle}</h2>
          <p className="mt-1 text-xs text-ink-secondary">{t.owner.commissions} <span className="font-semibold text-accent">{formatPriceFromCents(expectedCommission, locale, currency)}</span></p>
        </div>
        {refreshButton}
      </header>
      {metricCards}
    </>}

    {(actionError && !canceling && !opened || catalog.error || mini.error || schedule.error || global.appointmentsError) && <p role="alert" className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-sm text-[var(--status-danger-ink)]">{actionError || t.errors.networkDescription}</p>}

    <div className={`flex min-w-0 flex-col gap-3 lg:flex-row ${isOwner
      ? "min-h-0 flex-1"
      : "items-start"}`}>
      {/* Painel lateral único neutro com divisores (largura fixa ~288px, recolhível em >=lg) */}
      {(!isOwner || !sidebarCollapsed) && (
        <aside
          className={`min-w-0 self-start rounded-2xl border border-border-subtle bg-surface p-3.5 lg:w-72 lg:flex-none ${
            isOwner
              ? "hidden max-h-full overflow-y-auto overscroll-contain [scrollbar-width:thin] lg:block"
              : "w-full block"
          }`}
          aria-label={copy.calendar}
        >
          {sidebar}
        </aside>
      )}

      <section className={`min-w-0 flex-1 ${isOwner ? "flex min-h-0 flex-col gap-3" : "w-full space-y-3"}`} aria-label={copy.appointments} aria-busy={main.loading || (status === "unpaidCompleted" && paymentLoading)}>
        {/* Barra da agenda responsiva sem corte (flex-wrap + menu "⋯" para ações secundárias) */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-surface px-2.5 py-2 sm:px-3 sm:py-2.5">
          {/* Bloco 1: Sidebar toggle, Hoje, ‹ › e título da data */}
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-1.5">
            {isOwner && (
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                aria-label={sidebarCollapsed ? "Mostrar calendário e filtros" : "Recolher calendário e filtros"}
                title={sidebarCollapsed ? "Mostrar calendário e filtros" : "Recolher calendário e filtros"}
                className={`${controlBase} hidden min-w-9 px-0 lg:inline-flex lg:w-9`}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={16} aria-hidden="true" /> : <PanelLeftClose size={16} aria-hidden="true" />}
              </button>
            )}
            <button type="button" onClick={handleGoToday} className={`${control} px-2.5 sm:px-3`}>{copy.today}</button>
            <button type="button" onClick={() => changePeriod(-1)} aria-label={copy.previous} className={`${control} min-w-9 w-9 px-0`}><ChevronLeft size={16} /></button>
            <button type="button" onClick={() => changePeriod(1)} aria-label={copy.next} className={`${control} min-w-9 w-9 px-0`}><ChevronRight size={16} /></button>
            <h3 className="min-w-[140px] flex-1 truncate px-1 text-sm font-semibold text-ink first-letter:uppercase sm:text-base" title={visibleDateLabel} aria-live="polite">{visibleDateLabel}</h3>
          </div>

          {/* Bloco 2: Seletor de visão, ações principais e menu "⋯" para telas menores */}
          <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto lg:gap-2">
            {isOwner && !main.loading && (
              <p className="hidden text-xs text-ink-muted tabular-nums 2xl:block" aria-live="polite">
                {summaryCounts.total} total · {summaryCounts.completed} concluídos · {summaryCounts.canceled} cancelados
              </p>
            )}

            {/* Toggle "Mostrar cancelados" (desligado por padrão, com contador e persistência em localStorage) — visível em >= lg */}
            <button
              type="button"
              role="switch"
              aria-checked={showCanceled}
              onClick={toggleShowCanceled}
              title={showCanceled ? "Ocultar agendamentos cancelados" : "Mostrar agendamentos cancelados"}
              className={`${controlBase} hidden shrink-0 px-2.5 lg:inline-flex ${
                showCanceled
                  ? "border-border-strong bg-subtle text-ink"
                  : "border-border-subtle bg-surface text-ink-muted"
              }`}
            >
              {showCanceled ? (
                <Eye size={14} aria-hidden="true" />
              ) : (
                <EyeOff size={14} aria-hidden="true" />
              )}
              <span>Cancelados</span>
              <span className="rounded-full bg-subtle px-1.5 py-0 text-[10px] font-semibold text-ink-secondary tabular-nums">
                {summaryCounts.onlyCanceled}
              </span>
            </button>

            {/* Botão compacto "Legenda" ao lado de "Cancelados" abrindo popover com cores/ícones no tema claro e escuro */}
            <Popover.Root>
              <Popover.Trigger
                aria-label="Abrir legenda de status"
                title="Legenda de status"
                className={`${controlBase} hidden shrink-0 px-2.5 lg:inline-flex`}
              >
                <Info size={14} aria-hidden="true" />
                <span>Legenda</span>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner align="start" sideOffset={6} className="z-80">
                  <Popover.Popup
                    data-palette={palette}
                    data-theme={mode}
                    className={`${mode === "dark" ? "dark" : ""} w-52 rounded-xl border border-border-subtle bg-surface p-3 text-ink shadow-xl outline-none`}
                  >
                    <Popover.Title className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Legenda de status
                    </Popover.Title>
                    <AgendaStatusLegend vertical label="Legenda de status" />
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>

            <div className="grid min-w-0 flex-1 grid-cols-4 gap-0.5 rounded-xl bg-subtle p-1 sm:flex sm:flex-none" role="group" aria-label={copy.calendar}>
              {agendaViews.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={value === view}
                  onClick={() => setView(value)}
                  className={`min-h-9 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent sm:px-2.5 lg:min-h-8 ${
                    value === view ? "bg-surface text-ink shadow-xs" : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {copy.views[value]}
                </button>
              ))}
            </div>

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => setAgendaFiltersOpen(true)}
                  aria-label="Calendário e filtros"
                  title="Calendário e filtros"
                  className={`${controlBase} relative inline-flex min-w-9 shrink-0 px-2.5 lg:hidden`}
                >
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  {activeFilterCount > 0 && (
                    <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-ink tabular-nums">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {/* Menu "⋯" para ações secundárias em telas < lg sem cortar a barra superior */}
                <Menu.Root>
                  <Menu.Trigger
                    aria-label="Mais ações da agenda"
                    title="Mais ações"
                    className={`${controlBase} inline-flex min-w-9 w-9 shrink-0 px-0 lg:hidden`}
                  >
                    <MoreHorizontal size={16} aria-hidden="true" />
                  </Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Positioner align="end" sideOffset={6} className="z-80">
                      <Menu.Popup
                        data-palette={palette}
                        data-theme={mode}
                        className={`${mode === "dark" ? "dark" : ""} w-56 rounded-xl border border-border-subtle bg-surface p-1.5 text-ink shadow-xl outline-none`}
                      >
                        <Menu.Item
                          onClick={toggleShowCanceled}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium outline-none data-highlighted:bg-accent-soft"
                        >
                          <span className="inline-flex items-center gap-2">
                            {showCanceled ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
                            <span>{showCanceled ? "Ocultar cancelados" : "Mostrar cancelados"}</span>
                          </span>
                          <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary tabular-nums">
                            {summaryCounts.onlyCanceled}
                          </span>
                        </Menu.Item>
                        <Menu.Item
                          onClick={() => setEditor({ mode: "new", date: focus, initialIsFitIn: true })}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium outline-none data-highlighted:bg-accent-soft"
                        >
                          <Plus size={14} aria-hidden="true" />
                          <span>Novo encaixe</span>
                        </Menu.Item>
                        <Menu.Item
                          onClick={() => setWaitlistDrawerOpen(true)}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium outline-none data-highlighted:bg-accent-soft"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Users size={14} aria-hidden="true" />
                            <span>Fila de Espera</span>
                          </span>
                          <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary tabular-nums">
                            {smartWaitlistCount}
                          </span>
                        </Menu.Item>
                        <Menu.Item
                          onClick={handleManualRefresh}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium outline-none data-highlighted:bg-accent-soft"
                        >
                          <RotateCw size={14} className={isAgendaRefreshing ? "animate-spin" : ""} aria-hidden="true" />
                          <span>Atualizar agenda</span>
                        </Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>

                {/* Botões diretos em >= lg */}
                <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
                  {refreshButton}
                  <button
                    type="button"
                    onClick={() => setEditor({ mode: "new", date: focus, initialIsFitIn: true })}
                    style={{
                      backgroundColor: "var(--agenda-fit-in-bg)",
                      borderColor: "var(--agenda-fit-in-border)",
                      color: "var(--agenda-fit-in-ink)",
                    }}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span aria-hidden="true">⚡</span>
                    <span>Encaixe</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditor("new")}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Plus size={16} aria-hidden="true" />
                    <span>{t.owner.newAppointment}</span>
                  </button>
                </div>

                {/* Em 768px..1023px (md sem lg), mantém botão Novo acessível na barra */}
                <button
                  type="button"
                  onClick={() => setEditor("new")}
                  aria-label={t.owner.newAppointment}
                  className="hidden min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3 text-xs font-semibold text-accent-ink shadow-xs transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:inline-flex lg:hidden"
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>Novo</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Seletor de profissionais com avatares abaixo de 768px na visão Dia (1 profissional por vez) */}
        {isOwner && view === "day" && isMobileViewport && selectedPeople.length > 1 && (
          <div
            role="tablist"
            aria-label="Selecionar profissional"
            className="flex shrink-0 items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] md:hidden"
          >
            {selectedPeople.map((person) => {
              const isSelected = person.id === effectiveMobilePersonId;
              return (
                <button
                  key={person.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setMobilePersonId(person.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    isSelected
                      ? "border-accent bg-accent-soft text-ink"
                      : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong"
                  }`}
                >
                  <ProfessionalAvatar
                    person={person}
                    className="size-6 text-[10px]"
                    ringColor={isSelected ? "var(--accent-primary)" : undefined}
                  />
                  <span className="max-w-28 truncate">{person.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {(status !== "" || viewingPastPending) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/30 bg-accent-soft/60 px-3.5 py-2 text-xs text-ink">
            <div className="flex items-center gap-2 font-medium">
              <span>
                {viewingPastPending
                  ? locale === "es"
                    ? `⏰ Pendientes de días anteriores (${pastPendingAppointments.length})`
                    : `⏰ Pendências de dias anteriores (${pastPendingAppointments.length})`
                  : locale === "es"
                    ? `Mostrando solo: ${statusChips.find((c) => c.value === status)?.label ?? status} (${shown.length})`
                    : `Exibindo somente: ${statusChips.find((c) => c.value === status)?.label ?? status} (${shown.length})`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                changeStatus("");
                setViewingPastPending(false);
              }}
              className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-border-strong"
            >
              {locale === "es" ? "Limpiar filtro y ver todos" : "Limpar filtro e ver todos"}
            </button>
          </div>
        )}

        {viewingPastPending ? (
          <div className="min-h-0 flex-1 space-y-4 overflow-auto overscroll-contain">
            {pastPendingAppointments.length === 0 ? (
              <div className="rounded-xl border border-border-subtle bg-surface p-5 text-sm text-ink-secondary">
                {locale === "es"
                  ? "No hay citas pendientes de días anteriores."
                  : "Nenhuma pendência de dias anteriores encontrada."}
              </div>
            ) : (
              Array.from(pastPendingByDay).map(([day, rows]) => (
                <section key={day} className="space-y-2">
                  <h4 className="text-sm font-semibold text-ink first-letter:uppercase">
                    {formatAgendaDay(day, locale, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </h4>
                  <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {rows.map((row) => (
                      <AgendaCard
                        key={row.id}
                        {...itemProps(row)}
                        onDetails={() => openAppointmentDetails(row)}
                      />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        ) : main.error ? <div className="rounded-xl border border-border-subtle bg-surface p-5 text-sm text-ink-secondary" role="alert">{t.errors.networkDescription}</div>
          : view === "list" ? <div className="min-h-0 flex-1 space-y-4 overflow-auto overscroll-contain">
            {main.loading || (status === "unpaidCompleted" && paymentLoading) ? <p className="rounded-xl bg-surface p-4 text-sm text-ink-secondary" role="status">{t.common.loading}</p>
              : status === "unpaidCompleted" && paymentError ? null
              : !shown.length && <p className="rounded-xl border border-border-subtle bg-surface p-5 text-sm text-ink-secondary">{copy.empty}</p>}
            {Array.from(rowsByDay).map(([day, rows]) => <section key={day} className="space-y-2">
              <h4 className="text-sm font-semibold text-ink first-letter:uppercase">{formatAgendaDay(day, locale, { weekday: "long", day: "numeric", month: "long" })}</h4>
              <div className="space-y-2">{rows.map((row) => <AgendaCard key={row.id} {...itemProps(row)} onDetails={() => handleAppointmentSelect(row)} />)}</div>
            </section>)}
          </div> : view === "month" ? <div className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-x-contain"><AgendaMonthGrid company={company} month={focus} selected={focus} today={today} counts={monthCounts}
            onSelect={(date) => { navigate(date); setView("day"); }} renderDay={(date) => {
              const rows = rowsByDay.get(date) ?? [];
              if (!rows.length) return null;
              const overflowRows = rows.slice(3);
              const overflowPeople = Array.from(
                new Map(
                  overflowRows
                    .map((item) => staff.get(item.collaboratorId))
                    .filter((p): p is AgendaPerson => Boolean(p))
                    .map((p) => [p.id, p]),
                ).values(),
              );
              return (
                <>
                  {/* Abaixo de md: pontos de status + contador clicável para abrir popover do dia */}
                  <button
                    type="button"
                    data-agenda-month-more
                    onClick={(event) => {
                      event.stopPropagation();
                      const rect = event.currentTarget.getBoundingClientRect();
                      setMonthDayPopover({
                        date,
                        rows,
                        anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
                      });
                    }}
                    className="mt-1 flex w-full cursor-pointer items-center gap-1 rounded-md px-0.5 py-0.5 hover:bg-subtle md:hidden"
                  >
                    <span className="flex items-center gap-0.5" aria-hidden="true">
                      {rows.slice(0, 3).map((row) => (
                        <span
                          key={row.id}
                          style={{
                            backgroundColor: getAgendaStatusAccent(
                              row.status,
                              Boolean(row.isFitIn),
                              isRescheduledAppointment(row),
                            ),
                          }}
                          className="size-1.5 rounded-full"
                        />
                      ))}
                    </span>
                    <span className="text-[11px] font-semibold text-ink-secondary tabular-nums">
                      {rows.length}
                    </span>
                  </button>

                  {/* A partir de md: máx. 3 pílulas (altura 24px) + chip "+N" que abre popover */}
                  <div className="mt-1.5 hidden space-y-1 md:block">
                    {rows.slice(0, 3).map((row) => (
                      <div key={row.id} className="h-6">
                        {renderEvent(row, true, false, "month")}
                      </div>
                    ))}
                    {overflowRows.length > 0 && (
                      <button
                        type="button"
                        data-agenda-month-more
                        aria-label={`Ver mais ${overflowRows.length} agendamentos`}
                        className="inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-subtle/75 px-2 text-[11px] font-semibold text-ink-secondary transition-colors hover:border-border-strong hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                        onClick={(event) => {
                          event.stopPropagation();
                          const rect = event.currentTarget.getBoundingClientRect();
                          setMonthDayPopover({
                            date,
                            rows,
                            anchor: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
                          });
                        }}
                      >
                        {overflowPeople.length > 1 && (
                          <ProfessionalAvatarStack people={overflowPeople} sizeClass="size-4 text-[8px]" max={2} />
                        )}
                        <span>+{overflowRows.length}</span>
                      </button>
                    )}
                  </div>
                </>
              );
            }} /></div> : isInitialAgendaLoading || (main.loading && main.rows.length === 0) ? (
              gridSkeleton
            ) : !isLoadingCollaborators && view === "day" && !selectedPeople.length ? (
              <p className="rounded-xl border border-border-subtle bg-surface p-5 text-sm text-ink-secondary" role="status">
                {activePeople.length ? copy.noSelectedProfessionals : copy.noActiveProfessionals}
              </p>
            ) : <AgendaTimeGrid days={range.days} dayPeople={dayGridPeople} company={company} selected={focus} today={today} now={now} byDay={rowsByDay} slotInterval={settings.agendaInterval} scrollToNowSignal={scrollToNowSignal}
              workSchedules={workSchedules?.people === selectedPeople ? workSchedules.slots : emptyWorkSchedules}
              workSchedulesByPerson={workSchedules?.people === selectedPeople ? workSchedules.byPerson : undefined}
              appointments={status ? shown : main.rows} blocks={blocks} blocksReady={!schedule.loading && !schedule.error && !main.loading && !main.error} staff={staff}
              payments={displayedPayments} firstVisitClientIds={firstVisitClientIds}
              currency={currency} actionBusy={!!busy}
              onQuickConfirm={(row) => void update(row, "CONFIRMED")}
              onQuickReschedule={isOwner ? handleGridQuickReschedule : undefined}
              onQuickCancel={handleGridQuickCancel}
              onQuickCharge={canManagePayments ? (row) => openPayments(row.id, row.awaitingClosure === true) : undefined}
              onOpenDetails={openAppointmentDetails}
              isOwner={isOwner} onSelect={handleGridSelectDay} renderBlock={(row, compact, layout) => renderEvent(row, compact, true, view === "week" ? "week" : "day", layout)}
              onInspectCanceled={handleAppointmentSelect}
              onRescheduleDrop={handleRescheduleDrop} onRescheduleConflict={handleGridRescheduleConflict}
              collaboratorId={gridPersonId} onEmptySlotSelect={handleEmptySlotSelect}
              onCascadeDelay={isOwner ? handleGridCascadeDelay : undefined}
              onEmergencyAbsence={isOwner ? handleGridEmergencyAbsence : undefined}
              onBlockSchedule={isOwner ? handleGridBlockSchedule : undefined}
              onDeleteBlock={isOwner ? handleGridDeleteBlock : undefined}
              operationsBusy={operationsBusy} />}
      </section>
    </div>

    {agendaFiltersOpen && <AgendaDialog title={locale === "es" ? "Calendario y filtros" : "Calendário e filtros"} onClose={() => setAgendaFiltersOpen(false)}>
      <div className="grid gap-3">{sidebar}</div>
    </AgendaDialog>}
    {/* Botão flutuante "+" abaixo de 768px para novo agendamento */}
    {isOwner && (
      <button
        type="button"
        onClick={() => setEditor({ mode: "new", date: focus, personId: effectiveMobilePersonId || undefined })}
        aria-label={t.owner.newAppointment}
        title={t.owner.newAppointment}
        className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-35 grid size-12 cursor-pointer place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:hidden"
      >
        <Plus size={22} aria-hidden="true" />
      </button>
    )}
    {/* Popover do chip "+N" da visão Mês listando todos os agendamentos do dia */}
    {monthDayPopover && typeof document !== "undefined" && createPortal(
      (() => {
        const popoverWidth = 296;
        const margin = 12;
        const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
        const vh = typeof window !== "undefined" ? window.innerHeight : 800;
        let left = monthDayPopover.anchor.left;
        if (left + popoverWidth > vw - margin) {
          left = vw - popoverWidth - margin;
        }
        left = Math.max(margin, left);
        const top = Math.max(margin, Math.min(monthDayPopover.anchor.bottom + 6, vh - 320));
        return (
          <div
            role="dialog"
            aria-label={`Agendamentos de ${formatAgendaDay(monthDayPopover.date, locale, { day: "numeric", month: "long" })}`}
            data-agenda-month-popover
            data-palette={palette}
            data-theme={mode}
            className={`${mode === "dark" ? "dark" : ""} w-[296px] overflow-hidden rounded-[12px] border border-border-strong bg-surface text-xs shadow-2xl`}
            style={{ position: "fixed", zIndex: 9999, top, left }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border-subtle bg-subtle/55 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink first-letter:uppercase">
                  {formatAgendaDay(monthDayPopover.date, locale, { weekday: "short", day: "numeric", month: "short" })}
                </p>
                <p className="text-[11px] text-ink-muted tabular-nums">
                  {monthDayPopover.rows.length} agendamento{monthDayPopover.rows.length === 1 ? "" : "s"}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar lista do dia"
                onClick={() => setMonthDayPopover(null)}
                className="grid size-7 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="max-h-64 space-y-1 overflow-y-auto p-2">
              {monthDayPopover.rows.map((row) => (
                <div
                  key={row.id}
                  onClick={() => setMonthDayPopover(null)}
                >
                  {renderEvent(row, true, false, "month")}
                </div>
              ))}
            </div>
            <div className="border-t border-border-subtle bg-subtle/35 p-2">
              <button
                type="button"
                onClick={() => {
                  const targetDate = monthDayPopover.date;
                  setMonthDayPopover(null);
                  navigate(targetDate);
                  setView("day");
                }}
                className="w-full cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-center text-xs font-semibold text-ink transition-colors hover:bg-subtle"
              >
                Ver dia completo na grade
              </button>
            </div>
          </div>
        );
      })(),
      document.body,
    )}
    {/* Bottom sheet rápido em dispositivos móveis / touch */}
    {activeQuickSheetAppointment && !openedAppointment && (
      <AppointmentQuickSheet
        {...itemProps(activeQuickSheetAppointment)}
        onClose={() => setQuickSheetAppointment(null)}
        onOpenFullDetails={() => openAppointmentDetails(activeQuickSheetAppointment)}
      />
    )}
    {openedAppointment && (
      <AgendaAppointmentDetails
        {...itemProps(openedAppointment)}
        error={actionError}
        onClose={closeOpenedDetails}
        {...(isOwner
          ? {
              // Verifica estritamente na base oficial de clientes (supplements), ignorando agendamentos públicos não salvos
              isRegisteredClient: hasRegisteredClient({
                phone: openedAppointment.clientPhone,
                name: openedAppointment.clientName,
                onlySupplements: true,
              }),
              onRegisterNewClient: (data) => {
                createClient(data);
                toast.success("Cliente cadastrado com sucesso!");
              },
              onRevertCompleted: (reason, ownerPassword) =>
                revertCompletedAppointment(openedAppointment, reason, ownerPassword),
            }
          : {})}
      />
    )}
    {editor && <AgendaEditor
      key={
        typeof editor === "object" && !("mode" in editor)
          ? editor.id
          : typeof editor === "object" && "mode" in editor && editor.initialIsFitIn
            ? "new-fit-in"
            : "new"
      }
      company={company}
      today={today}
      focusDate={typeof editor === "object" && !("mode" in editor) ? clock(editor.startsAt).date : typeof editor === "object" && "mode" in editor && editor.date ? editor.date : focus}
      initialDate={typeof editor === "object" && "mode" in editor ? editor.date : undefined}
      initialTime={typeof editor === "object" && "mode" in editor ? editor.time : undefined}
      initialEndTime={typeof editor === "object" && "mode" in editor ? editor.endTime : undefined}
      initialPersonId={typeof editor === "object" && "mode" in editor ? editor.personId : undefined}
      initialTab={typeof editor === "object" && "mode" in editor ? editor.initialTab : "appointment"}
      initialClientName={typeof editor === "object" && "mode" in editor ? editor.initialClientName : undefined}
      initialClientPhone={typeof editor === "object" && "mode" in editor ? editor.initialClientPhone : undefined}
      initialServiceId={typeof editor === "object" && "mode" in editor ? editor.initialServiceId : undefined}
      initialIsFitIn={typeof editor === "object" && "mode" in editor ? Boolean(editor.initialIsFitIn) : false}
      appointment={typeof editor === "object" && !("mode" in editor) ? editor : undefined}
      collaborators={catalog.people}
      services={catalog.services}
      onClose={() => setEditor(null)}
      onSaved={(row) => {
        if (typeof editor === "object" && "mode" in editor && editor.fromWaitlistId) {
          waitlist.removeEntry(editor.fromWaitlistId);
        }
        saved(row);
      }}
      onBlockSaved={() => {
        setRefresh((v) => v + 1);
      }}
    />}
    {vacancy && !editor && !opened && !canceling && !waitlistDrawerOpen && !pendingReschedule && !missingPhoneConfirm && !receipt &&
      (offer?.vacancy === vacancy || offerError) && (
        <AgendaDialog centered title="Encaixe Automático da Fila de Espera" closeDisabled={placingWaitlist} onClose={dismissWaitlistOffer}>
          <div className="space-y-4">
            <div className="rounded-xl border border-border-subtle bg-subtle/40 p-3 text-sm">
              <p className="font-semibold text-ink">Horário liberado</p>
              <p className="text-ink-secondary">
                {formatDateTimeInTimezone(vacancy.startsAt, timezone, locale)}–{formatTimeInTimezone(vacancy.endsAt, timezone, locale)}
              </p>
              {staff.get(vacancy.collaboratorId)?.name && <p className="text-ink-secondary">{staff.get(vacancy.collaboratorId)?.name}</p>}
            </div>
            {offer?.vacancy === vacancy && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-ink-secondary">Cliente</dt><dd className="font-medium text-ink">{offer.entry.clientName}</dd>
                <dt className="text-ink-secondary">WhatsApp</dt><dd className="text-ink">{offer.entry.clientPhone}</dd>
                <dt className="text-ink-secondary">Serviço desejado</dt><dd className="text-ink">{offer.serviceName}</dd>
              </dl>
            )}
            {offerError && <p role="alert" className="text-sm text-[var(--status-danger-ink)]">{offerError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" disabled={placingWaitlist} onClick={dismissWaitlistOffer} className={control}>
                Manter Horário Livre
              </button>
              {offer?.vacancy === vacancy ? (
                <button type="button" disabled={placingWaitlist || !waitlist.entries.some((entry) => entry.id === offer.entry.id)}
                  onClick={() => void confirmWaitlistPlacement()}
                  className="min-h-9 cursor-pointer rounded-lg bg-accent px-3 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50">
                  {placingWaitlist ? "Confirmando…" : "Confirmar Encaixe Agora"}
                </button>
              ) : (
                <button type="button" className={control} onClick={() => { setOfferError(""); setOfferRetry((current) => current + 1); }}>
                  {t.common.retry}
                </button>
              )}
            </div>
          </div>
        </AgendaDialog>
      )}

    {isOwner && (
      <SmartWaitlistDrawer
        open={waitlistDrawerOpen}
        date={focus}
        collaborators={activePeople}
        onClose={() => setWaitlistDrawerOpen(false)}
        onCountChange={setSmartWaitlistCount}
      />
    )}

    {cascadeDelayConfirm && (
      <AgendaDialog
        centered
        title={`Atrasar agenda em +${cascadeDelayConfirm.delayMinutes}m`}
        closeDisabled={operationsBusy}
        onClose={() => setCascadeDelayConfirm(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-secondary">
            Os agendamentos futuros pendentes ou confirmados de{" "}
            <strong className="text-ink">{cascadeDelayConfirm.person.name}</strong> em{" "}
            <strong className="text-ink">{focus}</strong> serão deslocados em{" "}
            <strong className="text-accent">+{cascadeDelayConfirm.delayMinutes} minutos</strong> e os
            clientes impactados serão avisados automaticamente via WhatsApp.
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={operationsBusy}
              onClick={() => setCascadeDelayConfirm(null)}
              className="min-h-10 cursor-pointer rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-55"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={operationsBusy}
              onClick={() => void confirmCascadeDelay()}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {operationsBusy && <Loader2 className="size-4 animate-spin" />}
              Confirmar atraso (+{cascadeDelayConfirm.delayMinutes}m)
            </button>
          </div>
        </div>
      </AgendaDialog>
    )}

    {cascadeDelayResult && (
      <AgendaDialog
        centered
        title="Atraso em Cascata Aplicado"
        onClose={() => setCascadeDelayResult(null)}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3.5 text-sm text-[var(--status-success-ink)]">
            <p className="font-semibold">
              {cascadeDelayResult.personName} · +{cascadeDelayResult.result.delayMinutes} minutos
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              <strong>{cascadeDelayResult.result.affectedCount}</strong> agendamento(s) deslocado(s) e{" "}
              <strong>{cascadeDelayResult.result.notifiedCount}</strong> cliente(s) notificado(s) via WhatsApp.
            </p>
          </div>
          {cascadeDelayResult.result.appointments.length > 0 && (
            <ul className="max-h-56 divide-y divide-border-subtle overflow-y-auto rounded-xl border border-border-subtle">
              {cascadeDelayResult.result.appointments.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                  <span className="truncate font-semibold text-ink">{item.clientName}</span>
                  <span className="shrink-0 font-mono text-ink-secondary tabular-nums">
                    {formatTimeInTimezone(item.previousStartsAt, timezone, locale)} →{" "}
                    <strong className="text-accent">
                      {formatTimeInTimezone(item.newStartsAt, timezone, locale)}
                    </strong>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCascadeDelayResult(null)}
              className="min-h-9 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
            >
              Entendi
            </button>
          </div>
        </div>
      </AgendaDialog>
    )}

    {emergencyConfirm && (
      <AgendaDialog
        centered
        title={`Modo Imprevisto · ${emergencyConfirm.person.name}`}
        closeDisabled={operationsBusy}
        onClose={() => setEmergencyConfirm(null)}
      >
        <form onSubmit={confirmEmergencyAbsence} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-xs text-[var(--status-danger-ink)]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-bold">A agenda do dia ({focus}) será bloqueada imediatamente.</p>
              <p>
                Todos os clientes com horário marcado com <strong>{emergencyConfirm.person.name}</strong>{" "}
                receberão automaticamente via WhatsApp uma oferta de encaixe com outros barbeiros disponíveis.
              </p>
            </div>
          </div>

          <label className="block space-y-1.5 text-xs font-semibold text-ink">
            <span>Motivo da ausência (opcional)</span>
            <input
              type="text"
              maxLength={500}
              value={emergencyConfirm.reason}
              onChange={(event) =>
                setEmergencyConfirm((prev) =>
                  prev ? { ...prev, reason: event.target.value } : null,
                )
              }
              placeholder="Ex.: Emergência médica / imprevisto pessoal"
              className="min-h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm font-normal text-ink outline-none focus-visible:border-accent"
            />
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={operationsBusy}
              onClick={() => setEmergencyConfirm(null)}
              className="min-h-10 cursor-pointer rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-55"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={operationsBusy}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--status-danger)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {operationsBusy && <Loader2 className="size-4 animate-spin" />}
              Bloquear dia e acionar clientes
            </button>
          </div>
        </form>
      </AgendaDialog>
    )}

    {emergencyResult && (
      <AgendaDialog
        centered
        title="Modo Imprevisto Ativado"
        onClose={() => setEmergencyResult(null)}
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3.5 text-sm text-[var(--status-warning-ink)]">
            <p className="font-semibold">
              Agenda de {emergencyResult.personName} bloqueada em {emergencyResult.result.date}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              <strong>{emergencyResult.result.affectedCount}</strong> atendimento(s) impactado(s) ·{" "}
              <strong>{emergencyResult.result.notifiedCount}</strong> cliente(s) notificado(s) via WhatsApp com opções de encaixe.
            </p>
          </div>
          {emergencyResult.result.affectedAppointments.length > 0 && (
            <ul className="max-h-56 divide-y divide-border-subtle overflow-y-auto rounded-xl border border-border-subtle">
              {emergencyResult.result.affectedAppointments.map((item) => (
                <li key={item.appointmentId} className="space-y-0.5 px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-ink">{item.clientName}</span>
                    <span className="shrink-0 font-mono text-ink-muted tabular-nums">
                      {formatTimeInTimezone(item.originalStartsAt, timezone, locale)}
                    </span>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {item.suggestedAlternative
                      ? `Encaixe sugerido: ${item.suggestedAlternative.collaboratorName} às ${formatTimeInTimezone(item.suggestedAlternative.startsAt, timezone, locale)}`
                      : "Sem encaixe automático compatível — cliente convidado a remarcar."}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setEmergencyResult(null)}
              className="min-h-9 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover"
            >
              Fechar
            </button>
          </div>
        </div>
      </AgendaDialog>
    )}
    {pendingReschedule && (
      <AgendaDialog
        centered
        title={copy.confirmRescheduleTitle}
        closeDisabled={!!busy}
        onClose={() => setPendingReschedule(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-secondary">{copy.confirmRescheduleSubtitle}</p>
          <div className="space-y-3 rounded-2xl border border-border-subtle bg-subtle/50 p-4">
            <div>
              <span className="text-xs font-semibold text-ink-secondary">{copy.client}</span>
              <p className="text-sm font-semibold text-ink">{pendingReschedule.appointment.clientName}</p>
            </div>
            <div>
              <span className="text-xs font-semibold text-ink-secondary">{t.booking.stepService}</span>
              <p className="text-sm font-semibold text-ink">{pendingReschedule.appointment.serviceNameSnapshot}</p>
            </div>
            <div className="grid gap-3 border-t border-border-subtle pt-2 sm:grid-cols-2">
              <div>
                <span className="text-xs font-semibold text-ink-secondary">{copy.currentSchedule}</span>
                <p className="text-xs font-medium text-ink tabular-nums">
                  {formatDateTimeInTimezone(pendingReschedule.appointment.startsAt, timezone, locale)} – {formatTimeInTimezone(pendingReschedule.appointment.endsAt, timezone, locale)}
                </p>
                {pendingReschedule.targetPersonId !== pendingReschedule.appointment.collaboratorId && (
                  <p className="text-xs text-ink-secondary">{staff.get(pendingReschedule.appointment.collaboratorId)?.name}</p>
                )}
              </div>
              <div>
                <span className="text-xs font-semibold text-accent">{copy.newSchedule}</span>
                <p className="text-xs font-semibold text-accent tabular-nums">
                  {formatDateTimeInTimezone(pendingReschedule.targetStartsAt, timezone, locale)} – {formatTimeInTimezone(pendingReschedule.targetEndsAt, timezone, locale)}
                </p>
                {pendingReschedule.targetPersonId !== pendingReschedule.appointment.collaboratorId && (
                  <p className="text-xs font-semibold text-accent">{staff.get(pendingReschedule.targetPersonId)?.name}</p>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={!!busy}
              onClick={() => setPendingReschedule(null)}
              className="min-h-10 cursor-pointer rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-55"
            >
              {copy.cancel}
            </button>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void confirmReschedule()}
              className="min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              {copy.confirmReschedule}
            </button>
          </div>
        </div>
      </AgendaDialog>
    )}
    {missingPhoneConfirm && (
      <AgendaDialog
        centered
        title="Informar telefone do cliente"
        closeDisabled={!!busy}
        onClose={() => setMissingPhoneConfirm(null)}
      >
        <form onSubmit={submitMissingPhoneConfirm} className="space-y-4">
          <p className="text-sm text-ink-secondary">
            O agendamento de <strong className="text-ink">{missingPhoneConfirm.appointment.clientName}</strong> não possui telefone registrado. Informe o número para confirmar o agendamento e cadastrar o cliente na base.
          </p>
          <label className="block space-y-1.5 text-sm font-medium text-ink">
            <span>Telefone (WhatsApp)</span>
            <input
              type="tel"
              required
              autoFocus
              value={missingPhoneConfirm.phone}
              onChange={(event) =>
                setMissingPhoneConfirm((prev) =>
                  prev ? { ...prev, phone: event.target.value, error: "" } : null,
                )
              }
              placeholder="+55 11 99999-9999"
              className="block min-h-11 w-full rounded-xl border border-border-subtle bg-surface px-3.5 text-sm text-ink outline-none focus-visible:border-accent"
            />
          </label>
          {missingPhoneConfirm.error && (
            <p role="alert" className="text-xs text-[var(--status-danger-ink)]">
              {missingPhoneConfirm.error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={!!busy}
              onClick={() => setMissingPhoneConfirm(null)}
              className="min-h-10 cursor-pointer rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-55"
            >
              {copy.cancel}
            </button>
            <button
              type="submit"
              disabled={!!busy}
              className="min-h-10 cursor-pointer rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-55"
            >
              Confirmar e cadastrar
            </button>
          </div>
        </form>
      </AgendaDialog>
    )}
    {canceling && <AgendaDialog title={t.common.cancelModalTitle} closeDisabled={!!busy} onClose={() => { setCanceling(null); setActionError(""); }}>
      <form onSubmit={submitCancellation} className="space-y-3">
        <p className="text-sm text-ink-secondary">{t.common.cancelModalSubtitle}</p>
        <label className="block text-sm font-medium text-ink">{t.common.cancelReasonLabel}
          <textarea required maxLength={500} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder={t.common.cancelReasonPlaceholder}
            className="mt-1 block min-h-20 w-full rounded-xl border border-border-subtle bg-surface p-3 text-sm text-ink outline-none focus-visible:border-accent" />
        </label>
        {actionError && <p role="alert" className="text-xs text-[var(--status-danger-ink)]">{actionError}</p>}
        <button type="submit" disabled={!!busy} className="min-h-10 cursor-pointer rounded-xl bg-[var(--status-danger-bg)] px-4 text-sm font-semibold text-[var(--status-danger-ink)] disabled:cursor-not-allowed disabled:opacity-55">{t.common.actionCancel}</button>
      </form>
    </AgendaDialog>}
    {receipt && renderReceipt?.({
      appointmentId: receipt.id,
      timezone,
      onClose: () => setReceipt(null),
      closingOrder: receipt.closingOrder,
      onChanged: () => {
        setChangedPayment((value) => value + 1);
        if (receipt.closingOrder) setRefresh((value) => value + 1);
      },
    })}
    {canManagePayments &&
      !pastPendingModalDismissed &&
      !viewingPastPending &&
      pastPendingAppointments.length > 0 && (
        <div
          role="dialog"
          aria-live="polite"
          aria-label={
            locale === "es"
              ? "Pendientes de días anteriores"
              : "Pendências de dias anteriores"
          }
          className="fixed right-4 bottom-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-[var(--agenda-pending-border)] bg-surface p-4 shadow-xl"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-xl leading-none" aria-hidden="true">
              ⏰
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold text-ink">
                {locale === "es"
                  ? `Tienes ${pastPendingAppointments.length} pendiente(s) de días anteriores`
                  : `Você tem ${pastPendingAppointments.length} pendência(s) de dias anteriores`}
              </p>
              <p className="text-xs text-ink-secondary">
                {locale === "es"
                  ? "Hay citas pasadas pendientes de cierre o pago."
                  : "Existem atendimentos de datas passadas aguardando fechamento ou pagamento."}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPastPendingModalDismissed(true);
                    setViewingPastPending(true);
                    changeStatus("");
                  }}
                  className="cursor-pointer rounded-xl bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
                >
                  {locale === "es" ? "Ver pendientes" : "Ver pendências"}
                </button>
                <button
                  type="button"
                  onClick={() => setPastPendingModalDismissed(true)}
                  className="cursor-pointer rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
                >
                  {locale === "es" ? "Ahora no" : "Agora não"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
  </div>;
}
