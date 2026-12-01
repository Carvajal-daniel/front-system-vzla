"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  FlaskConical,
  Headset,
  Loader2,
  QrCode,
  ShieldAlert,
  Sparkles,
  UserCheck,
  UserPlus,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiRequest } from "@/lib/api-client";
import { formatPriceFromCents } from "@/lib/format";
import {
  getPaymentChargeStatus,
  paymentError,
  simulatePaymentApproval,
  type ClubSubscription,
} from "@/lib/online-payments";
import type { Appointment } from "@/lib/types/appointment";
import type {
  WhatsAppClientSegment,
  WhatsAppConversationItem,
  WhatsAppMessageItem,
  WhatsAppPendingPayment,
} from "@/lib/whatsapp-inbox";

interface ClientLookupRecord {
  id: string;
  name: string;
  phone: string;
  tags?: string[] | null;
}

function phoneDigits(value?: string | null): string {
  return (value ?? "").replace(/\D/g, "");
}

function phonesMatch(a?: string | null, b?: string | null): boolean {
  const da = phoneDigits(a);
  const db = phoneDigits(b);
  if (!da || !db) return false;
  if (da === db) return true;
  if (da.length >= 10 && db.length >= 10) {
    return da.slice(-10) === db.slice(-10);
  }
  return false;
}

const segmentMeta: Record<
  WhatsAppClientSegment,
  {
    pt: string;
    es: string;
    icon: typeof UserPlus;
    badgeClass: string;
  }
> = {
  NEW_CLIENT: {
    pt: "Novo",
    es: "Nuevo",
    icon: UserPlus,
    badgeClass:
      "border-sky-500/35 bg-sky-500/12 text-sky-800 dark:border-sky-400/35 dark:bg-sky-500/18 dark:text-sky-200",
  },
  RETURNING_ONCE: {
    pt: "Retornante",
    es: "Retornante",
    icon: UserRound,
    badgeClass:
      "border-indigo-500/35 bg-indigo-500/12 text-indigo-800 dark:border-indigo-400/35 dark:bg-indigo-500/18 dark:text-indigo-200",
  },
  FREQUENT_CLIENT: {
    pt: "Frequente",
    es: "Frecuente",
    icon: UserCheck,
    badgeClass:
      "border-emerald-500/35 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/18 dark:text-emerald-200",
  },
  VIP_SUBSCRIBER: {
    pt: "Clube VIP",
    es: "Club VIP",
    icon: Crown,
    badgeClass:
      "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200",
  },
  CLUB_EXPIRED: {
    pt: "Clube Vencido",
    es: "Club Vencido",
    icon: Clock,
    badgeClass:
      "border-orange-500/40 bg-orange-500/12 text-orange-800 dark:border-orange-400/35 dark:bg-orange-500/20 dark:text-orange-200",
  },
  BLOCKED_CLIENT: {
    pt: "Bloqueado",
    es: "Bloqueado",
    icon: ShieldAlert,
    badgeClass:
      "border-rose-500/40 bg-rose-500/12 text-rose-800 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-200",
  },
};

export function ClientSegmentBadge({
  segment,
  es = false,
  compact = false,
}: {
  segment: WhatsAppClientSegment;
  es?: boolean;
  compact?: boolean;
}) {
  const meta = segmentMeta[segment];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border font-semibold whitespace-nowrap ${meta.badgeClass} ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[11px]"
      }`}
    >
      <Icon className={compact ? "size-3 shrink-0" : "size-3.5 shrink-0"} aria-hidden="true" />
      <span>{es ? meta.es : meta.pt}</span>
    </span>
  );
}

// Classifica o perfil do cliente usando diretamente `conversation.clientSegment` quando enviado pelo backend,
// ou aplicando a mesma ordem estrita de precedência do backend sobre clientes, assinaturas e histórico de visitas.
export async function resolveClientSegmentFallback(
  conversation: WhatsAppConversationItem,
  messages: WhatsAppMessageItem[],
  signal?: AbortSignal,
): Promise<WhatsAppClientSegment> {
  if (conversation.clientSegment) {
    return conversation.clientSegment;
  }

  // Verifica sinais de bloqueio nos metadados de transbordo antes mesmo de consultar a API.
  const hasBlockedHandoff = messages.some((msg) => {
    const reason = msg.metadata?.handoffRequested?.reason ?? "";
    if (/bloqueado|CLIENT_BLOCKED/i.test(reason)) return true;
    const actions = Array.isArray(msg.metadata?.actions) ? msg.metadata.actions : [];
    return actions.some((action) => {
      const data = action.data && typeof action.data === "object"
        ? (action.data as Record<string, unknown>)
        : null;
      return data?.code === "CLIENT_BLOCKED" || /bloqueado/i.test(String(action.summary ?? ""));
    });
  });

  const cleanDigits = phoneDigits(conversation.phone);
  const [clientRecord, subscriptions, appointments] = await Promise.all([
    (async (): Promise<ClientLookupRecord | null> => {
      try {
        if (conversation.clientId) {
          const res = await apiRequest<{ client: ClientLookupRecord }>(
            `/v1/clients/${encodeURIComponent(conversation.clientId)}`,
            { signal },
          );
          return res.client ?? null;
        }
        if (cleanDigits.length >= 4) {
          const res = await apiRequest<{ clients: ClientLookupRecord[] }>("/v1/clients", {
            query: { search: cleanDigits.slice(-8) },
            signal,
          });
          return (res.clients ?? []).find((c) => phonesMatch(c.phone, conversation.phone)) ?? null;
        }
        return null;
      } catch {
        return null;
      }
    })(),
    apiRequest<ClubSubscription[]>("/client-subscriptions", { signal }).catch(() => [] as ClubSubscription[]),
    apiRequest<Appointment[] | { appointments?: Appointment[] }>("/appointments", { signal })
      .then((res) => (Array.isArray(res) ? res : Array.isArray(res?.appointments) ? res.appointments : []))
      .catch(() => [] as Appointment[]),
  ]);

  const isBlockedTag = (clientRecord?.tags ?? []).some((tag) => tag.trim().toLowerCase() === "blocked");
  if (hasBlockedHandoff || isBlockedTag) {
    return "BLOCKED_CLIENT";
  }

  const targetClientId = clientRecord?.id ?? conversation.clientId;
  const clientSubs = subscriptions.filter((sub) =>
    targetClientId ? sub.clientId === targetClientId : false,
  );

  const nowMs = Date.now();
  const hasActiveVip = clientSubs.some((sub) => {
    if (sub.status !== "ACTIVE") return false;
    if (!sub.currentPeriodEnd) return true;
    const endMs = Date.parse(sub.currentPeriodEnd);
    return Number.isNaN(endMs) || endMs > nowMs;
  });
  if (hasActiveVip) {
    return "VIP_SUBSCRIBER";
  }

  const hasExpiredClub = clientSubs.some((sub) => {
    if (sub.status === "PAST_DUE" || sub.status === "SUSPENDED" || sub.status === "CANCELED") {
      return true;
    }
    if (sub.status === "ACTIVE" && sub.currentPeriodEnd) {
      const endMs = Date.parse(sub.currentPeriodEnd);
      return Number.isFinite(endMs) && endMs <= nowMs;
    }
    return false;
  });
  if (hasExpiredClub) {
    return "CLUB_EXPIRED";
  }

  const completedVisitsCount = appointments.filter(
    (appt) => appt.status === "COMPLETED" && phonesMatch(appt.clientPhone, conversation.phone),
  ).length;

  if (completedVisitsCount >= 2) return "FREQUENT_CLIENT";
  if (completedVisitsCount === 1) return "RETURNING_ONCE";
  return "NEW_CLIENT";
}

// Extrai o motivo mais recente de transbordo humano, se presente na conversa ou nos metadados das mensagens.
export function extractLatestHandoffReason(
  conversation: WhatsAppConversationItem,
  messages: WhatsAppMessageItem[],
): string | null {
  if (conversation.handoffReason?.trim()) {
    return conversation.handoffReason.trim();
  }
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    const reason = msg.metadata?.handoffRequested?.reason;
    if (typeof reason === "string" && reason.trim()) {
      return reason.trim();
    }
    const actions = Array.isArray(msg.metadata?.actions) ? msg.metadata.actions : [];
    for (let j = actions.length - 1; j >= 0; j -= 1) {
      const action = actions[j];
      if (action?.tool === "request_human_handoff") {
        const data = action.data && typeof action.data === "object"
          ? (action.data as Record<string, unknown>)
          : null;
        const actionReason = typeof data?.reason === "string" ? data.reason : action.summary;
        if (actionReason?.trim()) return actionReason.trim();
      }
    }
  }
  return null;
}

// Extrai a cobrança Pix/Clube VIP mais recente da conversa ativa a partir do DTO ou das ações executadas pela IA.
export function extractLatestPendingPaymentFromMessages(
  conversation: WhatsAppConversationItem,
  messages: WhatsAppMessageItem[],
): WhatsAppPendingPayment | null {
  if (conversation.pendingPayment) {
    return conversation.pendingPayment;
  }

  let latestCandidate: WhatsAppPendingPayment | null = null;
  let latestCandidateAt = 0;

  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    const actions = Array.isArray(msg.metadata?.actions) ? msg.metadata.actions : [];
    for (let j = actions.length - 1; j >= 0; j -= 1) {
      const action = actions[j];
      if (!action?.ok || !action.data || typeof action.data !== "object") continue;
      const data = action.data as Record<string, unknown>;
      const payment =
        data.payment && typeof data.payment === "object"
          ? (data.payment as Record<string, unknown>)
          : null;
      if (!payment) continue;

      if (action.tool === "criar_agendamento" && data.requiresDeposit === true) {
        const status = typeof payment.status === "string" ? payment.status : "PENDING";
        const amountCents =
          typeof payment.amountCents === "number"
            ? payment.amountCents
            : typeof data.depositAmountCents === "number"
              ? data.depositAmountCents
              : 0;
        const sentMs = Date.parse(msg.sentAt);
        const defaultExpiresAt = Number.isFinite(sentMs)
          ? new Date(sentMs + 15 * 60_000).toISOString()
          : null;
        latestCandidate = {
          chargeId: typeof payment.paymentId === "string" ? payment.paymentId : null,
          kind: "DEPOSIT",
          amountCents,
          status: (status === "PENDING" || status === "PENDING_PAYMENT" ? "PENDING" : status) as WhatsAppPendingPayment["status"],
          expiresAt: typeof payment.expiresAt === "string" ? payment.expiresAt : defaultExpiresAt,
          pixCopyPaste: typeof payment.pixCopyPaste === "string" ? payment.pixCopyPaste : null,
          checkoutUrl: null,
          referenceId: typeof data.id === "string" ? data.id : null,
          label: typeof data.serviceName === "string" ? data.serviceName : null,
          createdAt: msg.sentAt,
        };
        latestCandidateAt = Number.isFinite(sentMs) ? sentMs : 0;
        break;
      }

      if (action.tool === "gerar_pagamento_clube") {
        const status = typeof payment.status === "string" ? payment.status : "PENDING";
        const amountCents = typeof payment.amountCents === "number" ? payment.amountCents : 0;
        const isCard = typeof payment.checkoutUrl === "string" && payment.checkoutUrl.length > 0;
        const sentMs = Date.parse(msg.sentAt);
        const defaultExpiresAt =
          !isCard && Number.isFinite(sentMs)
            ? new Date(sentMs + 15 * 60_000).toISOString()
            : null;
        latestCandidate = {
          chargeId: typeof payment.paymentId === "string" ? payment.paymentId : null,
          kind: isCard ? "CLUB_CARD" : "CLUB_PIX",
          amountCents,
          status: (status === "PENDING" || status === "PENDING_PAYMENT" ? "PENDING" : status) as WhatsAppPendingPayment["status"],
          expiresAt: typeof payment.expiresAt === "string" ? payment.expiresAt : defaultExpiresAt,
          pixCopyPaste: typeof payment.pixCopyPaste === "string" ? payment.pixCopyPaste : null,
          checkoutUrl: typeof payment.checkoutUrl === "string" ? payment.checkoutUrl : null,
          referenceId: typeof data.subscriptionId === "string" ? data.subscriptionId : null,
          label: "Clube VIP",
          createdAt: msg.sentAt,
        };
        latestCandidateAt = Number.isFinite(sentMs) ? sentMs : 0;
        break;
      }
    }
    if (latestCandidate) break;
  }

  if (!latestCandidate) return null;

  // Se uma mensagem posterior da automação já confirmou ou expirou este pagamento, reflete no estado local.
  for (const msg of messages) {
    const sentMs = Date.parse(msg.sentAt);
    if (!Number.isFinite(sentMs) || sentMs < latestCandidateAt) continue;
    if (msg.direction !== "OUTBOUND") continue;
    if (/Pagamento confirmado e horário garantido|Bem-vindo\(a\) ao Clube VIP/i.test(msg.content)) {
      return { ...latestCandidate, status: "CONFIRMED" };
    }
    if (/pagamento do sinal não foi identificado|voltou a ficar livre na agenda/i.test(msg.content)) {
      return { ...latestCandidate, status: "EXPIRED" };
    }
  }

  return latestCandidate;
}

export function HumanHandoffBanner({
  reason,
  busy,
  es = false,
  onReactivateAi,
}: {
  reason: string | null;
  busy: boolean;
  es?: boolean;
  onReactivateAi: () => void;
}) {
  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-amber-500/30 bg-amber-500/[0.08] px-3.5 py-2 text-xs text-amber-950 dark:border-amber-400/25 dark:bg-amber-500/12 dark:text-amber-100 sm:px-4"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Headset className="size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
        <div className="min-w-0">
          <span className="font-semibold">
            {es ? "Atención Humana activa" : "Atendimento Humano ativo"}
          </span>
          <span className="text-amber-900/80 dark:text-amber-200/80">
            {reason
              ? ` · ${reason}`
              : es
                ? " · La recepcionista IA está silenciada para esta conversación."
                : " · A Recepcionista IA está silenciada nesta conversa."}
          </span>
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={onReactivateAi}
        className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-600/35 bg-surface px-3 py-1 text-xs font-semibold text-ink shadow-2xs transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-55 dark:border-amber-400/35"
      >
        {busy ? (
          <Loader2 className="size-3.5 animate-spin text-accent" aria-hidden="true" />
        ) : (
          <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
        )}
        <span>{es ? "Reactivar Recepcionista IA" : "Reativar Recepcionista IA"}</span>
      </button>
    </div>
  );
}

function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function PendingPaymentConversationCard({
  payment,
  isSandboxMode,
  es = false,
  onSimulatedSuccess,
}: {
  payment: WhatsAppPendingPayment;
  isSandboxMode: boolean;
  es?: boolean;
  onSimulatedSuccess: () => Promise<void> | void;
}) {
  const [liveStatus, setLiveStatus] = useState(payment.status);
  const [liveExpiresAt, setLiveExpiresAt] = useState(payment.expiresAt);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [copiedPix, setCopiedPix] = useState(false);

  useEffect(() => {
    setLiveStatus(payment.status);
    setLiveExpiresAt(payment.expiresAt);
  }, [payment.chargeId, payment.status, payment.expiresAt]);

  // Consulta o status real da cobrança no backend para refletir confirmações/expirações automáticas.
  useEffect(() => {
    if (!payment.chargeId) return;
    const controller = new AbortController();
    void getPaymentChargeStatus(payment.chargeId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setLiveStatus(res.status);
        if (res.expiresAt) setLiveExpiresAt(res.expiresAt);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [payment.chargeId, payment.status]);

  const isPending = liveStatus === "PENDING" || liveStatus === "PENDING_PAYMENT";

  useEffect(() => {
    if (!isPending || !liveExpiresAt) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPending, liveExpiresAt]);

  if (!isPending) {
    return null;
  }

  const expiresMs = liveExpiresAt ? Date.parse(liveExpiresAt) : NaN;
  const remainingMs = Number.isFinite(expiresMs) ? Math.max(0, expiresMs - nowMs) : null;
  const isExpiredCountdown = remainingMs !== null && remainingMs <= 0;
  const isUrgent = remainingMs !== null && remainingMs > 0 && remainingMs <= 3 * 60_000;

  const effectiveSandbox =
    payment.environment === "SANDBOX" ||
    (payment.environment !== "PRODUCTION" && isSandboxMode);

  const isClubCard =
    payment.kind === "CLUB_CARD" ||
    (payment.kind === "CLUB" && Boolean(payment.checkoutUrl) && !payment.pixCopyPaste);

  const title =
    payment.kind === "DEPOSIT"
      ? es
        ? "Señal Pix pendiente"
        : "Sinal Pix pendente"
      : isClubCard
        ? es
          ? "Suscripción Club VIP pendiente (Tarjeta)"
          : "Assinatura Clube VIP pendente (Cartão)"
        : es
          ? "Suscripción Club VIP pendiente (Pix)"
          : "Assinatura Clube VIP pendente (Pix)";

  const formattedAmount = formatPriceFromCents(payment.amountCents, es ? "es" : "pt-BR", "BRL");

  const handleCopyPix = async () => {
    if (!payment.pixCopyPaste) return;
    try {
      await navigator.clipboard.writeText(payment.pixCopyPaste);
      setCopiedPix(true);
      toast.success(es ? "¡Código Pix copiado!" : "Código Pix copiado!");
      window.setTimeout(() => setCopiedPix(false), 2000);
    } catch {
      toast.error(es ? "No se pudo copiar el código." : "Não foi possível copiar o código.");
    }
  };

  const handleConfirmSimulation = async () => {
    if (!payment.chargeId || simulating) return;
    setSimulating(true);
    try {
      const result = await simulatePaymentApproval(payment.chargeId);
      setLiveStatus("CONFIRMED");
      setConfirmOpen(false);
      toast.success(
        result.idempotent
          ? es
            ? "Pago ya confirmado anteriormente."
            : "Pagamento já estava confirmado."
          : es
            ? "¡Pago aprobado en Sandbox y confirmación enviada!"
            : "Pagamento aprovado em Sandbox! Confirmação processada.",
      );
      await onSimulatedSuccess();
    } catch (error) {
      toast.error(
        paymentError(
          error,
          es
            ? "No se pudo simular la aprobación del pago."
            : "Não foi possível simular a aprovação do pagamento.",
        ),
      );
    } finally {
      setSimulating(false);
    }
  };

  return (
    <>
      <div className="mx-3 mt-2.5 shrink-0 rounded-xl border border-amber-500/40 bg-amber-500/[0.08] px-3.5 py-2.5 shadow-2xs dark:border-amber-400/35 dark:bg-amber-500/12 sm:mx-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200">
              <QrCode className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-ink">{title}</span>
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200">
                  PENDING_PAYMENT
                </span>
                <span className="text-xs font-bold text-ink tabular-nums">{formattedAmount}</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-secondary">
                {payment.label && <span className="truncate">{payment.label}</span>}
                {remainingMs !== null && (
                  <span
                    className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                      isExpiredCountdown
                        ? "text-rose-700 dark:text-rose-300"
                        : isUrgent
                          ? "text-amber-800 dark:text-amber-200"
                          : "text-ink-secondary"
                    }`}
                  >
                    <Clock className="size-3 shrink-0" aria-hidden="true" />
                    {isExpiredCountdown
                      ? es
                        ? "Plazo de 15 min expirado"
                        : "Prazo de 15 min expirado"
                      : es
                        ? `Expira en ${formatCountdown(remainingMs)}`
                        : `Expira em ${formatCountdown(remainingMs)}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {payment.pixCopyPaste && (
              <button
                type="button"
                onClick={() => void handleCopyPix()}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
              >
                {copiedPix ? (
                  <Check className="size-3.5 text-[var(--status-success)]" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                <span>{copiedPix ? (es ? "Copiado" : "Copiado") : "Copiar Pix"}</span>
              </button>
            )}

            {payment.checkoutUrl && (
              <a
                href={payment.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span>{es ? "Enlace" : "Link"}</span>
              </a>
            )}

            {effectiveSandbox && payment.chargeId && (
              <button
                type="button"
                disabled={simulating}
                onClick={() => setConfirmOpen(true)}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-amber-700 focus-visible:outline-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-55 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
              >
                <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {es ? "Simular Pago Aprobado" : "Simular Pagamento Aprovado"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={
          es
            ? "Simular aprobación de pago (Sandbox)"
            : "Simular pagamento aprovado (Sandbox)"
        }
        description={
          es
            ? `Esto ejecutará la confirmación de ${formattedAmount} en modo Sandbox, confirmando la reserva o el Club VIP y enviando la notificación automática por WhatsApp.`
            : `Esta ação executará a confirmação de ${formattedAmount} em modo Sandbox, confirmando o agendamento ou a assinatura do Clube VIP e disparando o aviso no WhatsApp.`
        }
        confirmLabel={es ? "Aprobar en Sandbox" : "Simular Aprovação"}
        cancelLabel={es ? "Cancelar" : "Cancelar"}
        variant="warning"
        busy={simulating}
        onCancel={() => {
          if (!simulating) setConfirmOpen(false);
        }}
        onConfirm={() => void handleConfirmSimulation()}
      />
    </>
  );
}

export function AttendanceModeBadge({
  isPaused,
  es = false,
}: {
  isPaused: boolean;
  es?: boolean;
}) {
  if (isPaused) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200">
        <Headset className="size-3 shrink-0" aria-hidden="true" />
        <span>{es ? "Atención Humana" : "Atendimento Humano"}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-200">
      <Bot className="size-3 shrink-0" aria-hidden="true" />
      <span>{es ? "IA Activa" : "IA Ativa"}</span>
    </span>
  );
}

export function PaymentConfirmedPill({ es = false }: { es?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300">
      <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
      <span>{es ? "Pago confirmado" : "Pagamento confirmado"}</span>
    </span>
  );
}
