"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquareText,
  Send,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { StatusDot } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import { getAssistantCopy } from "@/lib/i18n/assistant";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  intelligenceApi,
  type ExecuteProactiveInsightResponse,
  type ProactiveInsightItem,
} from "@/lib/intelligence-api";
import { marketingAttributionApi } from "@/lib/marketing-attribution-api";
import {
  whatsappConnectionApi,
  type EvolutionConnectionStatus,
} from "@/lib/whatsapp-connection";
import {
  normalizeBrazilianWhatsAppPhone,
  type NormalizedWhatsAppPhone,
} from "@/lib/whatsapp-phone";

export type InsightCategory = "MESSAGE" | "CREATION" | "OTHER";

export interface InsightRecipient {
  name: string;
  phone: NormalizedWhatsAppPhone;
  reason?: string | null;
}

function interpolateDraftForDisplay(
  rawText: string,
  recipients: InsightRecipient[],
): string {
  const trimmed = rawText.trim();
  if (!trimmed) return "";

  if (recipients.length === 1 && recipients[0]) {
    const fullName = recipients[0].name.trim();
    const firstName = fullName.split(/\s+/)[0] ?? fullName;
    if (firstName && firstName.toLowerCase() !== "cliente") {
      return trimmed
        .replace(/\{\{\s*(?:first_name|primeiro_nome|nome)\s*\}\}/gi, firstName)
        .replace(/\{\{\s*name\s*\}\}/gi, fullName);
    }
  }

  return trimmed
    .replace(/,\s*\{\{\s*(?:first_name|primeiro_nome|nome|name)\s*\}\}/gi, "")
    .replace(/\s+\{\{\s*(?:first_name|primeiro_nome|nome|name)\s*\}\}/gi, "")
    .replace(/\{\{\s*(?:first_name|primeiro_nome|nome|name)\s*\}\}/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([!?.,])/g, "$1")
    .trim();
}

function buildBatchPreview(draft: string, firstRecipientName: string): string {
  const firstName = firstRecipientName.trim().split(/\s+/)[0] ?? "";
  if (!firstName || !draft.trim()) return draft.trim();
  const trimmed = draft.trim();
  if (/^(Oi|Olá|Ola|Hola)([!,.])/i.test(trimmed)) {
    return trimmed.replace(/^(Oi|Olá|Ola|Hola)([!,.])/i, `$1 ${firstName}$2`);
  }
  return trimmed;
}

export function classifyInsight(insight: ProactiveInsightItem): InsightCategory {
  const payload = insight.actionPayload ?? {};
  const actionType =
    typeof payload.actionType === "string" ? payload.actionType : "";

  if (
    actionType === "SEND_APOLOGY_WHATSAPP" ||
    actionType === "SEND_WHATSAPP_MESSAGE" ||
    actionType === "WHATSAPP_BROADCAST" ||
    insight.type === "UNHAPPY_CLIENT_RESCUE" ||
    insight.type === "DETRACTOR_RATING_ALERT" ||
    insight.type === "NEGATIVE_NPS_ALERT" ||
    insight.type === "NEGATIVE_REVIEW_RESCUE" ||
    insight.type === "CANCELED_SLOT_RECOVERY" ||
    insight.type === "VIP_RISK_ALERT" ||
    insight.type === "BIRTHDAY_GREETING" ||
    insight.type === "PIX_REMINDER" ||
    insight.type === "IDLENESS_CAMPAIGN" ||
    insight.type === "TEAM_RETURN_RECOVERY" ||
    insight.type === "INACTIVE_CLIENTS_WINBACK" ||
    typeof payload.clientPhone === "string" ||
    (Array.isArray(payload.recipients) && payload.recipients.length > 0)
  ) {
    return "MESSAGE";
  }

  if (
    actionType === "CREATE_COMBO" ||
    actionType === "CREATE_PACKAGE" ||
    actionType === "CREATE_COUPON" ||
    actionType === "ADJUST_PRICE" ||
    insight.type.includes("COMBO") ||
    insight.type.includes("PACKAGE") ||
    insight.type.includes("COUPON") ||
    insight.type.includes("PRICE")
  ) {
    return "CREATION";
  }

  return "OTHER";
}

function extractRecipients(insight: ProactiveInsightItem): InsightRecipient[] {
  const payload = insight.actionPayload ?? {};
  const list: InsightRecipient[] = [];
  const seen = new Set<string>();

  if (Array.isArray(payload.recipients)) {
    for (const raw of payload.recipients) {
      if (!raw || typeof raw !== "object") continue;
      const item = raw as {
        clientName?: unknown;
        clientPhone?: unknown;
        reason?: unknown;
      };
      if (typeof item.clientPhone === "string" && item.clientPhone.trim()) {
        const phone = normalizeBrazilianWhatsAppPhone(item.clientPhone);
        const key = phone.normalized || phone.raw;
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({
          name:
            typeof item.clientName === "string" && item.clientName.trim()
              ? item.clientName.trim()
              : "Cliente",
          phone,
          reason:
            typeof item.reason === "string" && item.reason.trim()
              ? item.reason.trim()
              : null,
        });
      }
    }
  }

  if (typeof payload.clientPhone === "string" && payload.clientPhone.trim()) {
    const phone = normalizeBrazilianWhatsAppPhone(payload.clientPhone);
    const key = phone.normalized || phone.raw;
    if (!seen.has(key)) {
      seen.add(key);
      list.unshift({
        name:
          typeof payload.clientName === "string" && payload.clientName.trim()
            ? payload.clientName.trim()
            : "Cliente",
        phone,
        reason:
          typeof payload.recipientReason === "string" &&
          payload.recipientReason.trim()
            ? payload.recipientReason.trim()
            : null,
      });
    }
  }

  return list;
}

function extractInitialDraft(
  insight: ProactiveInsightItem,
  recipients: InsightRecipient[],
): string {
  const payload = insight.actionPayload ?? {};
  for (const key of [
    "draftMessage",
    "messageTemplate",
    "message",
    "suggestedMessage",
    "template",
  ]) {
    const val = payload[key];
    if (typeof val === "string" && val.trim()) {
      return interpolateDraftForDisplay(val.trim(), recipients);
    }
  }
  return "";
}

function buildCreationDraft(
  insight: ProactiveInsightItem,
  es: boolean,
): {
  title: string;
  fields: Array<{ label: string; value: string }>;
  copyText: string;
  targetHref: string;
  targetLabel: string;
} {
  const payload = insight.actionPayload ?? {};
  const serviceA =
    typeof payload.serviceA === "string" ? payload.serviceA : null;
  const serviceB =
    typeof payload.serviceB === "string" ? payload.serviceB : null;

  if (serviceA && serviceB) {
    const comboName = `Combo ${serviceA} + ${serviceB}`;
    const fields = [
      { label: es ? "Nombre sugerido" : "Nome sugerido", value: comboName },
      {
        label: es ? "Servicios incluidos" : "Serviços incluídos",
        value: `${serviceA} + ${serviceB}`,
      },
      {
        label: es ? "Justificación" : "Justificativa",
        value: insight.impactLabel ?? insight.description,
      },
    ];
    return {
      title: es ? "Borrador del paquete / combo" : "Rascunho do pacote / combo",
      fields,
      copyText: `${comboName}\n${serviceA} + ${serviceB}\n${insight.description}`,
      targetHref: "/owner/services/packages",
      targetLabel: es ? "Abrir Paquetes" : "Abrir Pacotes",
    };
  }

  return {
    title: es ? "Borrador sugerido" : "Rascunho sugerido",
    fields: [
      { label: es ? "Propuesta" : "Proposta", value: insight.title },
      { label: es ? "Detalles" : "Detalhes", value: insight.description },
    ],
    copyText: `${insight.title}\n${insight.description}`,
    targetHref: "/owner/services",
    targetLabel: es ? "Abrir Servicios" : "Abrir Serviços",
  };
}

function resolveOtherModuleLink(
  insight: ProactiveInsightItem,
  es: boolean,
): {
  href: string;
  label: string;
} {
  switch (insight.module) {
    case "INVENTORY":
      return {
        href: "/owner/inventory",
        label: es ? "Abrir Inventario" : "Abrir Estoque",
      };
    case "TEAM":
      return {
        href: "/owner/team",
        label: es ? "Abrir Equipo" : "Abrir Equipe",
      };
    case "FINANCE":
      return {
        href: "/owner/finance",
        label: es ? "Abrir Finanzas" : "Abrir Financeiro",
      };
    case "CLIENTS":
      return {
        href: "/owner/clients",
        label: es ? "Abrir Clientes" : "Abrir Clientes",
      };
    case "AGENDA":
      return {
        href: "/owner/appointments",
        label: es ? "Abrir Agenda" : "Abrir Agenda",
      };
    case "SERVICES":
      return {
        href: "/owner/services",
        label: es ? "Abrir Servicios" : "Abrir Serviços",
      };
    default:
      return { href: "/owner/whatsapp", label: "Abrir Inbox" };
  }
}

function mapFriendlyExecutionError(error: unknown, es: boolean): {
  friendly: string;
  technical: string | null;
} {
  if (error instanceof ApiError) {
    if (error.status === 402) {
      return {
        friendly: es
          ? "Cuota mensual del plan excedida (HTTP 402). Actualiza tu plan en Configuración."
          : "Cota mensal do plano excedida (HTTP 402). Faça upgrade em Configurações para liberar novos disparos automáticos.",
        technical: error.message,
      };
    }
    const lower = error.message.toLowerCase();
    if (
      error.status === 400 ||
      lower.includes("400") ||
      lower.includes("evolution") ||
      lower.includes("número") ||
      lower.includes("telefone")
    ) {
      return {
        friendly: es
          ? "No pudimos completar esta acción. Revisa los datos o el número de teléfono."
          : "Não conseguimos concluir esta ação. Confira o número ou os dados do atendimento.",
        technical: `HTTP ${error.status}: ${error.message}`,
      };
    }
    return {
      friendly: error.message,
      technical: `HTTP ${error.status}: ${error.message}`,
    };
  }

  if (error instanceof Error) {
    return {
      friendly: error.message,
      technical: error.message,
    };
  }

  return {
    friendly: es
      ? "No fue posible concluir esta acción ahora."
      : "Não foi possível concluir esta ação agora.",
    technical: null,
  };
}

export function InsightAssistDrawer({
  insight,
  moduleLabel,
  companyName,
  onClose,
  onExecuted,
  onDismiss,
}: {
  insight: ProactiveInsightItem;
  moduleLabel: string;
  companyName: string;
  onClose: () => void;
  onExecuted: () => Promise<void>;
  onDismiss: (insight: ProactiveInsightItem) => Promise<void>;
}) {
  const { locale } = useLocale();
  const es = locale === "es";
  const copy = getAssistantCopy(locale).drawer;

  const category = useMemo(() => classifyInsight(insight), [insight]);
  const initialRecipients = useMemo(() => extractRecipients(insight), [insight]);
  const [resolvedRecipients, setResolvedRecipients] =
    useState<InsightRecipient[] | null>(null);
  const recipients = resolvedRecipients ?? initialRecipients;
  const initialDraft = useMemo(
    () => extractInitialDraft(insight, initialRecipients),
    [insight, initialRecipients],
  );
  const creationDraft = useMemo(
    () => buildCreationDraft(insight, es),
    [insight, es],
  );
  const otherLink = useMemo(
    () => resolveOtherModuleLink(insight, es),
    [insight, es],
  );

  const [draft, setDraft] = useState(initialDraft);
  const [loadingInitialDraft, setLoadingInitialDraft] = useState(
    category === "MESSAGE" && initialDraft.trim().length === 0,
  );
  const [previousDraft, setPreviousDraft] = useState<string | null>(null);
  const [adjustPrompt, setAdjustPrompt] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [assistantNote, setAssistantNote] = useState<string | null>(null);

  const [whatsappStatus, setWhatsappStatus] =
    useState<EvolutionConnectionStatus | null>(null);
  const [checkingWhatsapp, setCheckingWhatsapp] = useState(
    category === "MESSAGE",
  );

  const [executing, setExecuting] = useState(false);
  const [executeError, setExecuteError] = useState<{
    friendly: string;
    technical: string | null;
  } | null>(null);
  const [executeResult, setExecuteResult] =
    useState<ExecuteProactiveInsightResponse | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const adjustAbortRef = useRef<AbortController | null>(null);

  // Se for insight de comunicação sem rascunho prévio, carrega a proposta pronta via IA
  // e sincroniza eventuais destinatários resolvidos pelo backend.
  useEffect(() => {
    if (category !== "MESSAGE" || initialDraft.trim().length > 0) return;
    let active = true;
    void intelligenceApi
      .prepareInsightDraft(insight.id)
      .then((res) => {
        if (!active) return;
        const nextRecipients =
          Array.isArray(res.recipients) && res.recipients.length > 0
            ? res.recipients
                .filter((r) => Boolean(r.clientPhone?.trim()))
                .map((r) => ({
                  name: r.clientName?.trim() || "Cliente",
                  phone: normalizeBrazilianWhatsAppPhone(r.clientPhone),
                  reason: r.reason ?? null,
                }))
            : initialRecipients;
        if (Array.isArray(res.recipients) && res.recipients.length > 0) {
          setResolvedRecipients(nextRecipients);
        }
        if (res.draftMessage) {
          setDraft(
            interpolateDraftForDisplay(res.draftMessage, nextRecipients),
          );
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingInitialDraft(false);
      });
    return () => {
      active = false;
    };
  }, [category, initialDraft, initialRecipients, insight.id]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !executing) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      adjustAbortRef.current?.abort();
    };
  }, [executing, onClose]);

  useEffect(() => {
    if (category !== "MESSAGE") return;
    const controller = new AbortController();
    void whatsappConnectionApi
      .getChannelsStatus(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const evolution = res.channels.find((c) => c.provider === "EVOLUTION");
        const official = res.channels.find(
          (c) => c.provider === "META_OFFICIAL",
        );
        const connected =
          evolution?.status === "CONNECTED" || official?.status === "CONNECTED";
        setWhatsappStatus(
          connected ? "CONNECTED" : (evolution?.status ?? "DISCONNECTED"),
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setWhatsappStatus(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingWhatsapp(false);
      });
    return () => controller.abort();
  }, [category, insight.id]);

  const invalidRecipients = useMemo(
    () => recipients.filter((r) => !r.phone.valid),
    [recipients],
  );
  const validRecipients = useMemo(
    () => recipients.filter((r) => r.phone.valid),
    [recipients],
  );
  const whatsappConnected = whatsappStatus === "CONNECTED";

  const canSendMessages =
    category === "MESSAGE" &&
    !checkingWhatsapp &&
    !loadingInitialDraft &&
    whatsappConnected &&
    recipients.length > 0 &&
    invalidRecipients.length === 0 &&
    draft.trim().length > 0 &&
    !executing;

  async function handleAskAssistantToAdjust(instruction: string) {
    const trimmedInstruction = instruction.trim();
    if (!trimmedInstruction || adjusting) return;

    adjustAbortRef.current?.abort();
    const controller = new AbortController();
    adjustAbortRef.current = controller;

    setAdjusting(true);
    setExecuteError(null);

    const prevText = draft;
    const lower = trimmedInstruction.toLowerCase();
    const inferredTone =
      lower.includes("curta") || lower.includes("corta")
        ? "SHORTER"
        : lower.includes("amig")
          ? "FRIENDLIER"
          : lower.includes("agendar") || lower.includes("horário") || lower.includes("horario")
            ? "INVITE_BOOKING"
            : "CUSTOM";

    try {
      const res = await marketingAttributionApi.adjustOpportunity({
        opportunityId: insight.id,
        type: insight.type,
        currentDraft: draft || insight.description,
        tone: inferredTone,
        instruction: trimmedInstruction,
        metricsPayload: {
          module: insight.module,
          impactLabel: insight.impactLabel,
        },
        entityContext: {
          ...(insight.actionPayload ?? {}),
          companyName,
          clientName: recipients[0]?.name ?? "cliente",
          clientPhone: recipients[0]?.phone.normalized ?? undefined,
        },
      });

      if (category === "MESSAGE") {
        setPreviousDraft(prevText);
        setDraft(interpolateDraftForDisplay(res.adjustedMessage, recipients));
      } else {
        setAssistantNote(res.adjustedMessage);
      }
      setAdjustPrompt("");
    } catch {
      if (!controller.signal.aborted) {
        toast.error(
          es
            ? "No fue posible ajustar el borrador ahora."
            : "Não foi possível ajustar o rascunho agora.",
        );
      }
    } finally {
      setAdjusting(false);
    }
  }

  function handleUndoDraft() {
    if (previousDraft === null) return;
    setDraft(previousDraft);
    setPreviousDraft(null);
  }

  async function handleCopyCreationDraft() {
    try {
      await navigator.clipboard.writeText(creationDraft.copyText);
      setCopiedDraft(true);
      toast.success(es ? "Borrador copiado." : "Rascunho copiado.");
      setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      toast.error(
        es ? "No se pudo copiar el borrador." : "Não foi possível copiar o rascunho.",
      );
    }
  }

  async function handleExecute() {
    if (executing) return;
    setExecuting(true);
    setExecuteError(null);
    try {
      const overrideMessage =
        category === "MESSAGE" && draft.trim() ? draft.trim() : undefined;
      const res = await intelligenceApi.executeInsight(insight.id, {
        ...(overrideMessage ? { overrideMessage } : {}),
      });
      setExecuteResult(res);
      toast.success(
        res.dispatchedMessagesCount > 0
          ? `${res.dispatchedMessagesCount} ${es ? "mensaje(s) enviado(s)." : "mensagem(ns) enviada(s)."}`
          : es
            ? "Oportunidad marcada como concluida."
            : "Oportunidade marcada como concluída.",
      );
      await onExecuted();
    } catch (error) {
      setExecuteError(mapFriendlyExecutionError(error, es));
    } finally {
      setExecuting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="insight-assist-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        className="motion-overlay fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={() => {
          if (!executing) onClose();
        }}
      />

      <aside className="motion-drawer-right relative z-10 flex h-full w-full flex-col border-l border-border-subtle bg-surface text-ink shadow-2xl lg:max-w-lg">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusDot tone="neutral" label={moduleLabel} />
              {insight.impactLabel && (
                <span className="rounded-md border border-border-subtle bg-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
                  {insight.impactLabel}
                </span>
              )}
            </div>
            <h2
              id="insight-assist-title"
              className="text-base font-semibold leading-snug text-ink"
            >
              {insight.title}
            </h2>
          </div>

          <button
            type="button"
            disabled={executing}
            onClick={onClose}
            aria-label={copy.close}
            className="grid min-h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-9 sm:min-w-9"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo com scroll */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <p className="text-sm leading-relaxed text-ink-secondary">
            {insight.description}
          </p>

          {/* Resultado após conclusão */}
          {executeResult && (
            <div className="space-y-3 rounded-xl border border-border-strong bg-subtle/60 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <CheckCircle2
                  className="size-4 shrink-0 text-[var(--status-success)]"
                  aria-hidden="true"
                />
                <span>{copy.doneTitle}</span>
              </div>
              {category === "MESSAGE" && (
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg border border-border-subtle bg-surface p-2">
                    <p className="font-semibold text-ink tabular-nums">
                      {executeResult.dispatchedMessagesCount}
                    </p>
                    <p className="text-ink-muted">{copy.sentCount}</p>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-surface p-2">
                    <p className="font-semibold text-ink tabular-nums">
                      {executeResult.skippedQuotaCount}
                    </p>
                    <p className="text-ink-muted">{copy.skippedQuota}</p>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-surface p-2">
                    <p className="font-semibold text-ink tabular-nums">
                      {invalidRecipients.length}
                    </p>
                    <p className="text-ink-muted">{copy.invalidCount}</p>
                  </div>
                </div>
              )}
              <Link
                href="/owner/whatsapp"
                onClick={onClose}
                className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle"
              >
                <span>{copy.viewInbox}</span>
                <ExternalLink className="size-3.5 text-accent" aria-hidden="true" />
              </Link>
            </div>
          )}

          {/* CASO A: Insights que enviam mensagem WhatsApp */}
          {category === "MESSAGE" && !executeResult && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas/50 px-3.5 py-2.5">
                <span className="text-xs font-medium text-ink-secondary">
                  {copy.whatsappInstance}
                </span>
                {checkingWhatsapp ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    {copy.checking}
                  </span>
                ) : (
                  <StatusDot
                    tone={whatsappConnected ? "success" : "danger"}
                    label={whatsappConnected ? copy.connected : copy.disconnected}
                  />
                )}
              </div>

              {!checkingWhatsapp && !whatsappConnected && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-border-subtle bg-subtle/60 p-3 text-xs text-ink"
                >
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0 text-[var(--status-danger)]"
                    aria-hidden="true"
                  />
                  <span>
                    {copy.connectHintPrefix}{" "}
                    <Link
                      href="/owner/settings/whatsapp"
                      className="font-semibold text-accent underline"
                    >
                      {copy.connectHintLink}
                    </Link>{" "}
                    {copy.connectHintSuffix}
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">
                    {copy.recipients} ({recipients.length})
                  </span>
                  <span className="text-ink-muted tabular-nums">
                    {validRecipients.length} {copy.valid}
                    {invalidRecipients.length > 0
                      ? ` · ${invalidRecipients.length} ${copy.invalid}`
                      : ""}
                  </span>
                </div>

                {recipients.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-subtle p-3 text-xs text-ink-muted">
                    {copy.noRecipients}
                  </p>
                ) : (
                  <ul className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-border-subtle bg-canvas/40 p-2.5">
                    {recipients.map((rec, idx) => (
                      <li
                        key={`${rec.phone.raw}-${idx}`}
                        className="flex flex-col gap-0.5 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-ink">
                            {rec.name}
                          </span>
                          <StatusDot
                            tone={rec.phone.valid ? "success" : "danger"}
                            label={rec.phone.valid ? copy.valid : copy.invalid}
                          />
                        </div>
                        <span className="text-ink-secondary tabular-nums">
                          {rec.phone.formatted}
                          {rec.phone.normalized ? ` · ${rec.phone.normalized}` : ""}
                        </span>
                        {rec.reason && (
                          <span className="text-[11px] font-medium text-accent">
                            {rec.reason}
                          </span>
                        )}
                        {rec.phone.issue && (
                          <span className="text-[var(--status-danger-ink)]">
                            {rec.phone.issue}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {invalidRecipients.length > 0 && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-border-subtle bg-subtle/60 p-3 text-xs text-ink"
                  >
                    <AlertCircle
                      className="mt-0.5 size-4 shrink-0 text-[var(--status-warning)]"
                      aria-hidden="true"
                    />
                    <span>{copy.invalidPhoneAlert}</span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="assist-message-draft"
                    className="text-xs font-semibold text-ink"
                  >
                    {copy.messageLabel}
                  </label>
                  {previousDraft !== null && (
                    <button
                      type="button"
                      onClick={handleUndoDraft}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-accent hover:underline"
                    >
                      <Undo2 className="size-3.5" aria-hidden="true" />
                      <span>{copy.undo}</span>
                    </button>
                  )}
                </div>

                {loadingInitialDraft ? (
                  <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas/40 p-4 text-xs text-ink-muted">
                    <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
                    <span>{copy.generatingDraft}</span>
                  </div>
                ) : (
                  <textarea
                    id="assist-message-draft"
                    rows={4}
                    value={draft}
                    disabled={adjusting || executing}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={copy.messagePlaceholder}
                    className="w-full rounded-xl border border-border-strong bg-canvas/50 p-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                  />
                )}

                {!loadingInitialDraft && recipients.length > 1 && recipients[0] && draft.trim() && (
                  <div className="space-y-1 rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-[11px] text-ink-secondary">
                    <p>{copy.batchPersonalizationHint}</p>
                    <p className="text-ink">
                      <span className="font-semibold">
                        {copy.batchPreviewPrefix}{" "}
                        {recipients[0].name.split(/\s+/)[0]}:
                      </span>{" "}
                      {buildBatchPreview(draft, recipients[0].name)}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {copy.quickChips.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={adjusting || executing || loadingInitialDraft}
                      onClick={() => void handleAskAssistantToAdjust(chip)}
                      className="min-h-9 cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-border-strong hover:bg-subtle hover:text-ink disabled:opacity-50"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* CASO C: Insights de criação */}
          {category === "CREATION" && !executeResult && (
            <div className="space-y-4">
              <div className="space-y-2.5 rounded-xl border border-border-subtle bg-canvas/50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">
                    {creationDraft.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyCreationDraft()}
                    className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-semibold text-ink hover:border-border-strong hover:bg-subtle"
                  >
                    {copiedDraft ? (
                      <Check
                        className="size-3.5 text-[var(--status-success)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="size-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedDraft ? (es ? "Copiado" : "Copiado") : (es ? "Copiar" : "Copiar")}</span>
                  </button>
                </div>

                <dl className="space-y-2 text-xs">
                  {creationDraft.fields.map((field) => (
                    <div key={field.label}>
                      <dt className="font-medium text-ink-muted">{field.label}</dt>
                      <dd className="mt-0.5 font-semibold text-ink">{field.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <Link
                href={creationDraft.targetHref}
                onClick={onClose}
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle"
              >
                <span>{creationDraft.targetLabel}</span>
                <ExternalLink className="size-3.5 text-accent" aria-hidden="true" />
              </Link>
            </div>
          )}

          {/* CASO D: Demais insights */}
          {category === "OTHER" && !executeResult && (
            <div className="space-y-3">
              <Link
                href={otherLink.href}
                onClick={onClose}
                className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-strong bg-surface px-4 text-xs font-semibold text-ink transition-colors hover:bg-subtle"
              >
                <span>{otherLink.label}</span>
                <ExternalLink className="size-3.5 text-accent" aria-hidden="true" />
              </Link>
            </div>
          )}

          {/* Campo "Peça ao Assistente para ajustar" */}
          {!executeResult && (
            <div className="space-y-2.5 border-t border-border-subtle pt-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <MessageSquareText className="size-3.5 text-accent" aria-hidden="true" />
                <span>{copy.askAdjustTitle}</span>
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskAssistantToAdjust(adjustPrompt);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={adjustPrompt}
                  disabled={adjusting || executing}
                  onChange={(e) => setAdjustPrompt(e.target.value)}
                  placeholder={copy.askAdjustPlaceholder}
                  className="min-h-10 flex-1 rounded-xl border border-border-subtle bg-canvas/50 px-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={adjusting || !adjustPrompt.trim()}
                  className="min-h-10 shrink-0 cursor-pointer text-xs font-semibold"
                >
                  {adjusting ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <span>{copy.adjustBtn}</span>
                  )}
                </Button>
              </form>

              {assistantNote && (
                <div className="rounded-xl border border-border-subtle bg-canvas/40 p-3">
                  <SafeMarkdown content={assistantNote} className="text-xs" />
                </div>
              )}
            </div>
          )}

          {executeError && (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-border-subtle bg-subtle/60 p-3.5 text-xs text-ink"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0 text-[var(--status-danger)]"
                  aria-hidden="true"
                />
                <span className="font-medium">{executeError.friendly}</span>
              </div>
              {executeError.technical && (
                <details className="pl-6 text-ink-secondary">
                  <summary className="cursor-pointer font-semibold hover:text-ink">
                    {es ? "Detalles técnicos" : "Detalhes técnicos"}
                  </summary>
                  <p className="mt-1 break-words font-mono text-xs text-ink-muted">
                    {executeError.technical}
                  </p>
                </details>
              )}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={executing}
            onClick={() => void onDismiss(insight)}
            className="min-h-10 cursor-pointer rounded-lg px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink disabled:opacity-50"
          >
            {copy.dismiss}
          </button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={executing}
              onClick={onClose}
              className="min-h-10 cursor-pointer text-xs font-semibold"
            >
              {executeResult ? copy.closeBtn : copy.cancel}
            </Button>

            {!executeResult && (
              <Button
                type="button"
                disabled={category === "MESSAGE" ? !canSendMessages : executing}
                onClick={() => void handleExecute()}
                className="min-h-10 cursor-pointer gap-1.5 bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
              >
                {executing ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    <span>{copy.sending}</span>
                  </>
                ) : category === "MESSAGE" ? (
                  <>
                    <Send className="size-3.5" aria-hidden="true" />
                    <span>{copy.approveAndSendWhatsapp}</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>{copy.markAsDone}</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
