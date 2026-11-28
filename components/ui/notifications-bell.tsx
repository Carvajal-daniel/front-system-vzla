"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  Clock3,
  Sparkles,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { isUnpaidCompleted } from "@/lib/agenda";
import { formatDateTimeInTimezone } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  INSIGHTS_UPDATED_EVENT,
  intelligenceApi,
  type ProactiveInsightItem,
} from "@/lib/intelligence-api";
import {
  OWNER_ALERTS_UPDATED_EVENT,
  operationsApi,
  type OwnerAlertRecord,
  type OwnerAlertType,
} from "@/lib/operations-api";
import type { Appointment } from "@/lib/types/appointment";
import type { AgendaPayment } from "@/components/ui/agenda-card";
import { useSession } from "@/components/ui/auth-guard";
import { StatusBadge, StatusDot, type StatusTone } from "@/components/ui/status-badge";

const OWNER_ALERT_META: Record<
  OwnerAlertType,
  { label: string; tone: StatusTone }
> = {
  LOW_SURVEY_SCORE: { label: "Nota Retida (1–3★)", tone: "danger" },
  COLLABORATOR_EMERGENCY: { label: "Modo Imprevisto", tone: "warning" },
  CHURN_OPPORTUNITY: { label: "Radar de Churn", tone: "accent" },
  AI_HANDOFF: { label: "Atendimento IA", tone: "accent" },
};

const POLL_INTERVAL_MS = 30_000;
const SOUND_STORAGE_KEY = "atelier_agenda_notification_sound";
const SOUND_CHANGE_EVENT = "atelier:notification-sound-change";

function readSoundPreference() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function subscribeSoundPreference(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener("storage", callback);
  window.addEventListener(SOUND_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SOUND_CHANGE_EVENT, callback);
  };
}

function readSeenIds(storageKey: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeSeenIds(storageKey: string, ids: Set<string>): void {
  if (typeof window === "undefined") return;
  try {
    const trimmed = Array.from(ids).slice(-200);
    window.localStorage.setItem(storageKey, JSON.stringify(trimmed));
  } catch {
    // Ignora falhas de storage
  }
}

export function NotificationsBell() {
  const router = useRouter();
  const { session } = useSession();
  const { locale, t } = useLocale();
  const storageKey = `atelier_seen_appts_${session.id}`;
  const isOwner = session.role === "OWNER";
  const endpoint = isOwner ? "/appointments" : "/me/appointments";

  const [open, setOpen] = useState(false);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [unpaidCompleted, setUnpaidCompleted] = useState<Appointment[]>([]);
  const [unreadIds, setUnreadIds] = useState<Set<string>>(() => new Set());
  const [aiInsights, setAiInsights] = useState<ProactiveInsightItem[]>([]);
  const [aiPendingCount, setAiPendingCount] = useState(0);
  const [ownerAlerts, setOwnerAlerts] = useState<OwnerAlertRecord[]>([]);
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>(null);
  const [markingAlertId, setMarkingAlertId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const soundEnabled = useSyncExternalStore(
    subscribeSoundPreference,
    readSoundPreference,
    () => true,
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);
  const knownIdsRef = useRef<Set<string>>(new Set());

  const playAlert = useCallback(
    (force = false) => {
      if ((!soundEnabled && !force) || typeof window === "undefined") return;
      try {
        const AudioContextConstructor = window.AudioContext;
        if (!AudioContextConstructor) return;
        const context = new AudioContextConstructor();
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(880, context.currentTime);
        gain.gain.setValueAtTime(0.0001, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.22);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + 0.23);
        oscillator.onended = () => {
          void context.close();
        };
      } catch {
        // Áudio opcional
      }
    },
    [soundEnabled],
  );

  const pollOwnerAlerts = useCallback(async () => {
    if (!isOwner) return;
    try {
      const data = await operationsApi.listOwnerAlerts({ limit: 20 });
      if (Array.isArray(data.alerts)) {
        setOwnerAlerts(data.alerts);
      }
    } catch {
      // Falha silenciosa no polling
    }
  }, [isOwner]);

  const pollAiInsights = useCallback(async () => {
    if (!isOwner) return;
    try {
      const data = await intelligenceApi.listInsights({
        status: "PENDING",
        limit: 5,
      });
      setAiInsights(data.insights);
      setAiPendingCount(data.pendingCount);
    } catch {
      // Falha silenciosa no polling
    }
  }, [isOwner]);

  const pollAppointments = useCallback(async () => {
    try {
      const list = await apiRequest<Appointment[]>(endpoint, { auth: true });
      if (!Array.isArray(list)) return;

      const sorted = [...list].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
      setAppointments(sorted);

      // Consulta resumos reais de pagamento para identificar atendimentos concluídos com saldo em aberto
      if (isOwner) {
        const completedRows = sorted.filter((a) => a.status === "COMPLETED");
        if (completedRows.length === 0) {
          setUnpaidCompleted([]);
        } else {
          try {
            const ids = completedRows.map((row) => row.id);
            const batches = Array.from(
              { length: Math.ceil(ids.length / 100) },
              (_, index) => ids.slice(index * 100, (index + 1) * 100).join(","),
            );
            const summaries = await Promise.all(
              batches.map((batch) =>
                apiRequest<AgendaPayment[]>("/finance/appointments/payment-summary", {
                  query: { ids: batch },
                  auth: true,
                }).then((res) => (Array.isArray(res) ? res : [])),
              ),
            );
            const paymentMap = new Map(
              summaries.flat().map((row) => [row.appointmentId, row]),
            );
            setUnpaidCompleted(
              completedRows.filter((row) =>
                isUnpaidCompleted(row, paymentMap.get(row.id)),
              ),
            );
          } catch {
            // Mantém último estado conhecido em caso de falha transitória
          }
        }
      }

      const seen = readSeenIds(storageKey);

      if (!initializedRef.current) {
        initializedRef.current = true;
        knownIdsRef.current = new Set(sorted.map((a) => a.id));
        if (seen.size === 0 && sorted.length > 0) {
          const allIds = new Set(sorted.map((a) => a.id));
          writeSeenIds(storageKey, allIds);
          setUnreadIds(new Set());
          return;
        }
      } else {
        const newlyArrived = sorted.filter(
          (a) => !knownIdsRef.current.has(a.id),
        );
        if (newlyArrived.length > 0) {
          for (const item of newlyArrived) {
            knownIdsRef.current.add(item.id);
          }
          setToastMessage(
            `${t.notifications.newBookingToast} ${newlyArrived[0].clientName}`,
          );
          playAlert();
          window.setTimeout(() => setToastMessage(null), 5000);
        }
      }

      const nextUnread = new Set<string>();
      for (const item of sorted.slice(0, 20)) {
        if (!seen.has(item.id)) {
          nextUnread.add(item.id);
        }
      }
      setUnreadIds(nextUnread);
    } catch {
      // Falha silenciosa no polling
    }
  }, [endpoint, playAlert, storageKey, t.notifications.newBookingToast]);

  const toggleSound = () => {
    const next = !soundEnabled;
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, String(next));
    } catch {
      // Storage indisponível
    }
    window.dispatchEvent(new CustomEvent(SOUND_CHANGE_EVENT));
    if (next) playAlert(true);
  };

  useEffect(() => {
    let active = true;
    const run = () => {
      if (!active) return;
      void pollAppointments();
      void pollAiInsights();
      void pollOwnerAlerts();
    };
    const initialTimer = window.setTimeout(run, 400);
    const interval = window.setInterval(run, POLL_INTERVAL_MS);
    const onInsightsUpdated = () => {
      if (active) void pollAiInsights();
    };
    const onOwnerAlertsUpdated = () => {
      if (active) void pollOwnerAlerts();
    };
    window.addEventListener(INSIGHTS_UPDATED_EVENT, onInsightsUpdated);
    window.addEventListener(OWNER_ALERTS_UPDATED_EVENT, onOwnerAlertsUpdated);
    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      window.removeEventListener(INSIGHTS_UPDATED_EVENT, onInsightsUpdated);
      window.removeEventListener(OWNER_ALERTS_UPDATED_EVENT, onOwnerAlertsUpdated);
    };
  }, [pollAppointments, pollAiInsights, pollOwnerAlerts]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  // Agrupamento real com base nos dados já buscados pelo sino (sem inventar fontes)
  const pendingConfirmation = useMemo(
    () => appointments.filter((a) => a.status === "PENDING").slice(0, 8),
    [appointments],
  );

  const awaitingConclusion = useMemo(() => {
    const now = Date.now();
    return appointments
      .filter((a) => {
        if (a.awaitingClosure) return false;
        if (a.status !== "CONFIRMED") return false;
        const endTs = Date.parse(a.endsAt);
        return Number.isFinite(endTs) && endTs < now;
      })
      .slice(0, 8);
  }, [appointments]);

  const awaitingClosureOrders = useMemo(
    () => appointments.filter((a) => a.awaitingClosure === true),
    [appointments],
  );

  const openBalancesTotal = isOwner
    ? awaitingClosureOrders.length + unpaidCompleted.length
    : 0;

  const handleMarkAllRead = () => {
    const seen = readSeenIds(storageKey);
    for (const item of appointments) {
      seen.add(item.id);
    }
    writeSeenIds(storageKey, seen);
    setUnreadIds(new Set());
  };

  const handleSelectAppointment = (appointmentId: string) => {
    const seen = readSeenIds(storageKey);
    seen.add(appointmentId);
    writeSeenIds(storageKey, seen);
    setUnreadIds((prev) => {
      const next = new Set(prev);
      next.delete(appointmentId);
      return next;
    });
    setOpen(false);
    const basePath = isOwner ? "/owner/appointments" : "/collaborator";
    router.push(`${basePath}?appointmentId=${encodeURIComponent(appointmentId)}`);
  };

  const handleMarkOwnerAlertRead = async (alertId: string) => {
    setMarkingAlertId(alertId);
    try {
      await operationsApi.markOwnerAlertRead(alertId);
      setOwnerAlerts((prev) =>
        prev.map((item) =>
          item.id === alertId ? { ...item, isRead: true } : item,
        ),
      );
    } catch {
      // Mantém estado atual em caso de falha de rede
    } finally {
      setMarkingAlertId(null);
    }
  };

  const unreadOwnerAlertsCount = isOwner
    ? ownerAlerts.filter((item) => !item.isRead).length
    : 0;
  const insightsTotalCount = isOwner ? aiPendingCount + unreadOwnerAlertsCount : 0;
  const totalBadgeCount =
    pendingConfirmation.length +
    awaitingConclusion.length +
    openBalancesTotal +
    insightsTotalCount;

  const panelContent = (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-3.5 py-2.5">
        <p className="text-sm font-semibold text-ink">{t.notifications.title}</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? t.product.soundOn : t.product.soundOff}
            title={soundEnabled ? t.product.soundOn : t.product.soundOff}
            className="grid min-h-11 min-w-11 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-subtle hover:text-ink cursor-pointer sm:min-h-8 sm:min-w-8"
          >
            {soundEnabled ? (
              <Volume2 className="size-4" aria-hidden="true" />
            ) : (
              <VolumeX className="size-4" aria-hidden="true" />
            )}
          </button>
          {unreadIds.size > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-ink-secondary transition-colors hover:bg-subtle hover:text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-8"
            >
              <CheckCheck className="size-3.5" aria-hidden="true" />
              {t.notifications.markAllRead}
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fechar notificações"
            className="grid min-h-11 min-w-11 place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink cursor-pointer sm:hidden"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-1 divide-y divide-border-subtle overflow-y-auto overscroll-contain sm:max-h-[70dvh]">
        {/* 1. Agendamentos aguardando confirmação */}
        <section aria-label="Agendamentos aguardando confirmação">
          <div className="flex items-center justify-between gap-2 bg-subtle/40 px-3.5 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <CalendarClock className="size-3.5 text-[var(--status-warning)]" aria-hidden="true" />
              Agendamentos aguardando confirmação
            </span>
            <StatusBadge
              tone={pendingConfirmation.length > 0 ? "warning" : "neutral"}
              label={String(pendingConfirmation.length)}
            />
          </div>
          {pendingConfirmation.length === 0 ? (
            <p className="px-3.5 py-2.5 text-xs text-ink-muted">
              Nenhum agendamento pendente de confirmação.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle/60">
              {pendingConfirmation.map((appt) => (
                <li key={appt.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectAppointment(appt.id)}
                    className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-subtle/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{appt.clientName}</p>
                      <p className="truncate text-ink-secondary">{appt.serviceNameSnapshot}</p>
                      <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                        {formatDateTimeInTimezone(appt.startsAt, session.company.timezone, locale)}
                      </p>
                    </div>
                    <ArrowRight className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 2. Atendimentos encerrados aguardando conclusão */}
        <section aria-label="Atendimentos encerrados aguardando conclusão">
          <div className="flex items-center justify-between gap-2 bg-subtle/40 px-3.5 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Clock3 className="size-3.5 text-accent" aria-hidden="true" />
              Atendimentos encerrados aguardando conclusão
            </span>
            <StatusBadge
              tone={awaitingConclusion.length > 0 ? "accent" : "neutral"}
              label={String(awaitingConclusion.length)}
            />
          </div>
          {awaitingConclusion.length === 0 ? (
            <p className="px-3.5 py-2.5 text-xs text-ink-muted">
              Nenhum atendimento encerrado aguardando conclusão.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle/60">
              {awaitingConclusion.map((appt) => (
                <li key={appt.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectAppointment(appt.id)}
                    className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-subtle/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{appt.clientName}</p>
                      <p className="truncate text-ink-secondary">{appt.serviceNameSnapshot}</p>
                      <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                        {formatDateTimeInTimezone(appt.endsAt, session.company.timezone, locale)}
                      </p>
                    </div>
                    <ArrowRight className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 3. Saldos em aberto (comandas aguardando fechamento + concluídos com saldo em aberto) */}
        {isOwner && (
          <section aria-label="Saldos em aberto">
            <div className="flex items-center justify-between gap-2 bg-subtle/40 px-3.5 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Wallet className="size-3.5 text-[var(--status-warning)]" aria-hidden="true" />
                Saldos em aberto
              </span>
              <StatusBadge
                tone={openBalancesTotal > 0 ? "warning" : "neutral"}
                label={String(openBalancesTotal)}
              />
            </div>

            {openBalancesTotal === 0 ? (
              <p className="px-3.5 py-2.5 text-xs text-ink-muted">
                Nenhuma comanda aguardando fechamento ou saldo em aberto.
              </p>
            ) : (
              <div className="divide-y divide-border-subtle/60">
                <div className="flex flex-wrap items-center gap-2 px-3.5 py-2 text-xs text-ink-secondary">
                  <StatusDot
                    tone={awaitingClosureOrders.length > 0 ? "warning" : "neutral"}
                    label={`Comandas aguardando fechamento: ${awaitingClosureOrders.length}`}
                  />
                  <span aria-hidden="true" className="text-ink-muted">·</span>
                  <StatusDot
                    tone={unpaidCompleted.length > 0 ? "danger" : "neutral"}
                    label={`Concluídos com saldo: ${unpaidCompleted.length}`}
                  />
                </div>

                {awaitingClosureOrders.length > 0 && (
                  <ul className="divide-y divide-border-subtle/60" aria-label="Comandas aguardando fechamento">
                    {awaitingClosureOrders.slice(0, 5).map((appt) => (
                      <li key={`closure-${appt.id}`}>
                        <button
                          type="button"
                          onClick={() => handleSelectAppointment(appt.id)}
                          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-subtle/70"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate font-semibold text-ink">{appt.clientName}</p>
                              <StatusDot tone="warning" label="Aguardando fechamento" />
                            </div>
                            <p className="truncate text-ink-secondary">{appt.serviceNameSnapshot}</p>
                            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                              {formatDateTimeInTimezone(appt.startsAt, session.company.timezone, locale)}
                            </p>
                          </div>
                          <ArrowRight className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {unpaidCompleted.length > 0 && (
                  <ul className="divide-y divide-border-subtle/60" aria-label="Atendimentos concluídos com saldo em aberto">
                    {unpaidCompleted.slice(0, 5).map((appt) => (
                      <li key={`unpaid-${appt.id}`}>
                        <button
                          type="button"
                          onClick={() => handleSelectAppointment(appt.id)}
                          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-subtle/70"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate font-semibold text-ink">{appt.clientName}</p>
                              <StatusDot tone="danger" label="Saldo em aberto" />
                            </div>
                            <p className="truncate text-ink-secondary">{appt.serviceNameSnapshot}</p>
                            <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                              {formatDateTimeInTimezone(appt.endsAt, session.company.timezone, locale)}
                            </p>
                          </div>
                          <ArrowRight className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="border-t border-border-subtle/60 px-3.5 py-2">
              <Link
                href="/owner/finance"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border-subtle bg-canvas/40 px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:bg-subtle cursor-pointer sm:min-h-9"
              >
                <span>Abrir Financeiro</span>
                <ArrowRight className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
              </Link>
            </div>
          </section>
        )}

        {/* 4. Insights (Oportunidades IA + Alertas do Dono) */}
        {isOwner && (
          <section aria-label="Insights">
            <div className="flex items-center justify-between gap-2 bg-subtle/40 px-3.5 py-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
                Insights
              </span>
              <div className="flex items-center gap-2">
                <StatusBadge
                  tone={insightsTotalCount > 0 ? "accent" : "neutral"}
                  label={String(insightsTotalCount)}
                />
                <Link
                  href="/owner/copiloto"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline cursor-pointer"
                >
                  <span>Assistente</span>
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {ownerAlerts.length === 0 && aiInsights.length === 0 ? (
              <p className="px-3.5 py-2.5 text-xs text-ink-muted">
                Nenhum insight ou alerta pendente no momento.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle/60">
                {ownerAlerts.slice(0, 5).map((alert) => {
                  const meta = OWNER_ALERT_META[alert.type];
                  const expanded = expandedAlertId === alert.id;
                  const score =
                    typeof alert.metadata?.score === "number"
                      ? alert.metadata.score
                      : null;
                  return (
                    <li
                      key={alert.id}
                      className={
                        alert.isRead
                          ? "bg-surface"
                          : "border-l-[3px] border-l-[var(--status-danger)] bg-surface"
                      }
                    >
                      <div className="px-3.5 py-2.5 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAlertId((prev) =>
                              prev === alert.id ? null : alert.id,
                            )
                          }
                          className="w-full cursor-pointer text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge tone={meta.tone} label={meta.label} />
                            {!alert.isRead && (
                              <StatusDot tone="danger" label="Não lido" />
                            )}
                          </div>
                          <p className="mt-1 font-semibold text-ink">
                            {alert.title}
                          </p>
                          <p
                            className={`mt-0.5 text-ink-secondary ${
                              expanded ? "whitespace-pre-wrap" : "line-clamp-2"
                            }`}
                          >
                            {alert.description}
                          </p>
                        </button>

                        {expanded && (
                          <div className="mt-2 space-y-2 border-t border-border-subtle/60 pt-2">
                            {score !== null && (
                              <p className="text-xs font-semibold text-[var(--status-danger-ink)]">
                                Avaliação retida: ★ {score}/5
                              </p>
                            )}
                            <p className="text-xs text-ink-muted tabular-nums">
                              {formatDateTimeInTimezone(
                                alert.createdAt,
                                session.company.timezone,
                                locale,
                              )}
                            </p>
                            {!alert.isRead && (
                              <button
                                type="button"
                                disabled={markingAlertId === alert.id}
                                onClick={() => void handleMarkOwnerAlertRead(alert.id)}
                                className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-8"
                              >
                                <Check className="size-3.5" aria-hidden="true" />
                                Marcar como lido
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}

                {aiInsights.slice(0, 4).map((insight) => (
                  <li key={insight.id}>
                    <Link
                      href="/owner/copiloto"
                      onClick={() => setOpen(false)}
                      className="flex min-h-11 flex-col justify-center px-3.5 py-2.5 text-xs transition-colors hover:bg-subtle/70 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink truncate">
                          {insight.title}
                        </span>
                        <StatusBadge tone="accent" label={insight.module} />
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-ink-secondary">
                        {insight.description}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </>
  );

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          totalBadgeCount > 0
            ? `${t.notifications.title} (${totalBadgeCount})`
            : t.notifications.title
        }
        title={t.notifications.title}
        className="relative grid min-h-11 min-w-11 place-items-center rounded-lg border border-border-subtle bg-surface text-ink-secondary transition-colors hover:border-border-strong hover:text-ink cursor-pointer sm:size-9 sm:min-h-9 sm:min-w-9"
      >
        <Bell className="size-4" aria-hidden="true" />
        {totalBadgeCount > 0 && (
          <span
            className={`absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-xs leading-none font-semibold tabular-nums ${
              unreadOwnerAlertsCount > 0
                ? "bg-[var(--status-danger)] text-white"
                : "bg-accent text-accent-ink"
            }`}
          >
            {totalBadgeCount > 9 ? "9+" : totalBadgeCount}
          </span>
        )}
      </button>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 rounded-xl border border-border-subtle border-l-[3px] border-l-accent bg-surface px-3.5 py-2.5 text-xs font-semibold text-ink shadow-lg lg:bottom-6"
        >
          <StatusDot tone="accent" label={toastMessage} />
        </div>
      )}

      {open && (
        <>
          {/* Mobile: Drawer lateral; Desktop (sm+): Popover ancorado */}
          <div
            className="fixed inset-0 z-50 flex justify-end sm:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={t.notifications.title}
          >
            <div
              className="motion-overlay fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setOpen(false)}
            />
            <div className="motion-drawer-right relative z-10 flex h-full w-full max-w-sm flex-col border-l border-border-subtle bg-surface shadow-2xl">
              {panelContent}
            </div>
          </div>

          <div
            role="dialog"
            aria-label={t.notifications.title}
            className="motion-popover hidden sm:flex sm:flex-col absolute right-0 top-12 z-50 w-96 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-xl"
          >
            {panelContent}
          </div>
        </>
      )}
    </div>
  );
}
