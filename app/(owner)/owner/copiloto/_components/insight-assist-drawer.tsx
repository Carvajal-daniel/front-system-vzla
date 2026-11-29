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
  Send,
  MessageSquareText,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { StatusDot } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import {
  intelligenceApi,
  type ExecuteProactiveInsightResponse,
  type ProactiveInsightItem,
} from "@/lib/intelligence-api";
import { NAV_LABELS } from "@/lib/nav-labels";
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
}

export function classifyInsight(insight: ProactiveInsightItem): InsightCategory {
  const payload = insight.actionPayload ?? {};
  const actionType =
    typeof payload.actionType === "string" ? payload.actionType : "";

  if (
    actionType === "SEND_APOLOGY_WHATSAPP" ||
    actionType === "WHATSAPP_BROADCAST" ||
    insight.type === "UNHAPPY_CLIENT_RESCUE"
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

  if (typeof payload.clientPhone === "string" && payload.clientPhone.trim()) {
    list.push({
      name:
        typeof payload.clientName === "string" && payload.clientName.trim()
          ? payload.clientName.trim()
          : "Cliente",
      phone: normalizeBrazilianWhatsAppPhone(payload.clientPhone),
    });
  }

  if (Array.isArray(payload.recipients)) {
    for (const raw of payload.recipients) {
      if (!raw || typeof raw !== "object") continue;
      const item = raw as { clientName?: unknown; clientPhone?: unknown };
      if (typeof item.clientPhone === "string" && item.clientPhone.trim()) {
        list.push({
          name:
            typeof item.clientName === "string" && item.clientName.trim()
              ? item.clientName.trim()
              : "Cliente",
          phone: normalizeBrazilianWhatsAppPhone(item.clientPhone),
        });
      }
    }
  }

  return list;
}

function extractInitialDraft(insight: ProactiveInsightItem): string {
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
      return val.trim();
    }
  }
  return "";
}

function buildCreationDraft(insight: ProactiveInsightItem): {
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
      { label: "Nome sugerido", value: comboName },
      { label: "Serviços incluídos", value: `${serviceA} + ${serviceB}` },
      {
        label: "Justificativa",
        value: insight.impactLabel ?? insight.description,
      },
    ];
    return {
      title: "Rascunho do pacote / combo",
      fields,
      copyText: `${comboName}\nServiços: ${serviceA} + ${serviceB}\nMotivo: ${insight.description}`,
      targetHref: "/owner/services/packages",
      targetLabel: "Abrir Pacotes",
    };
  }

  return {
    title: "Rascunho sugerido",
    fields: [
      { label: "Proposta", value: insight.title },
      { label: "Detalhes", value: insight.description },
    ],
    copyText: `${insight.title}\n${insight.description}`,
    targetHref: "/owner/services",
    targetLabel: "Abrir Serviços",
  };
}

function resolveOtherModuleLink(insight: ProactiveInsightItem): {
  href: string;
  label: string;
} {
  switch (insight.module) {
    case "INVENTORY":
      return { href: "/owner/inventory", label: "Abrir Estoque" };
    case "TEAM":
      return { href: "/owner/team", label: "Abrir Equipe" };
    case "FINANCE":
      return { href: "/owner/finance", label: "Abrir Financeiro" };
    case "CLIENTS":
      return { href: "/owner/clients", label: "Abrir Clientes" };
    case "AGENDA":
      return { href: "/owner/appointments", label: "Abrir Agenda" };
    case "SERVICES":
      return { href: "/owner/services", label: "Abrir Serviços" };
    default:
      return { href: "/owner/whatsapp", label: "Abrir Inbox" };
  }
}

function mapFriendlyExecutionError(error: unknown): {
  friendly: string;
  technical: string | null;
} {
  if (error instanceof ApiError) {
    if (error.status === 402) {
      return {
        friendly:
          "Cota mensal do plano excedida (HTTP 402). Faça upgrade em Configurações para liberar novos disparos automáticos.",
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
        friendly:
          "Não conseguimos enviar para este número. Confira se tem DDD e 9 dígitos.",
        technical: `HTTP ${error.status}: ${error.message}`,
      };
    }
    return {
      friendly: "Não foi possível concluir o envio agora. Tente novamente.",
      technical: `HTTP ${error.status}: ${error.message}`,
    };
  }

  if (error instanceof Error) {
    return {
      friendly: "Não foi possível concluir esta ação agora. Tente novamente.",
      technical: error.message,
    };
  }

  return {
    friendly: "Não foi possível concluir esta ação agora.",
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
  const category = useMemo(() => classifyInsight(insight), [insight]);
  const recipients = useMemo(() => extractRecipients(insight), [insight]);
  const initialDraft = useMemo(() => extractInitialDraft(insight), [insight]);
  const creationDraft = useMemo(() => buildCreationDraft(insight), [insight]);
  const otherLink = useMemo(() => resolveOtherModuleLink(insight), [insight]);

  const [draft, setDraft] = useState(initialDraft);
  const [previousDraft, setPreviousDraft] = useState<string | null>(null);
  const [adjustPrompt, setAdjustPrompt] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [assistantNote, setAssistantNote] = useState<string | null>(null);

  const [whatsappStatus, setWhatsappStatus] =
    useState<EvolutionConnectionStatus | null>(null);
  const [checkingWhatsapp, setCheckingWhatsapp] = useState(category === "MESSAGE");

  const [executing, setExecuting] = useState(false);
  const [executeError, setExecuteError] = useState<{
    friendly: string;
    technical: string | null;
  } | null>(null);
  const [executeResult, setExecuteResult] =
    useState<ExecuteProactiveInsightResponse | null>(null);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const adjustAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setDraft(initialDraft);
    setPreviousDraft(null);
    setAssistantNote(null);
    setExecuteError(null);
    setExecuteResult(null);
  }, [insight.id, initialDraft]);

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

  // Pré-checagem do status real da instância WhatsApp para insights de mensagem
  useEffect(() => {
    if (category !== "MESSAGE") return;
    const controller = new AbortController();
    setCheckingWhatsapp(true);
    void whatsappConnectionApi
      .getChannelsStatus(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        const evolution = res.channels.find((c) => c.provider === "EVOLUTION");
        setWhatsappStatus(evolution?.status ?? "DISCONNECTED");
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
  const isBroadcast =
    typeof insight.actionPayload?.actionType === "string" &&
    insight.actionPayload.actionType === "WHATSAPP_BROADCAST";

  const canSendMessages =
    category === "MESSAGE" &&
    !checkingWhatsapp &&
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
    const inferredTone = lower.includes("curta")
      ? "SHORTER"
      : lower.includes("amig")
        ? "FRIENDLIER"
        : lower.includes("agendar") || lower.includes("horário")
          ? "INVITE_BOOKING"
          : "CUSTOM";

    try {
      // Etapa 7: envia opportunityId, type, metricsPayload e entityContext restringindo a resposta ao card aberto.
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
        setDraft(res.adjustedMessage);
      } else {
        setAssistantNote(res.adjustedMessage);
      }
      setAdjustPrompt("");
    } catch {
      if (!controller.signal.aborted) {
        toast.error(`Não foi possível ajustar com o ${NAV_LABELS.assistant} agora.`);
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
      toast.success("Rascunho copiado.");
      setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      toast.error("Não foi possível copiar o rascunho.");
    }
  }

  async function handleExecute() {
    if (executing) return;
    setExecuting(true);
    setExecuteError(null);
    try {
      const overrideMessage =
        category === "MESSAGE" && !isBroadcast && draft.trim()
          ? draft.trim()
          : undefined;
      const res = await intelligenceApi.executeInsight(
        insight.id,
        overrideMessage,
      );
      setExecuteResult(res);
      toast.success(
        res.dispatchedMessagesCount > 0
          ? `${res.dispatchedMessagesCount} mensagem(ns) enviada(s).`
          : "Oportunidade marcada como concluída.",
      );
      await onExecuted();
    } catch (error) {
      setExecuteError(mapFriendlyExecutionError(error));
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
              className="text-base font-semibold text-ink leading-snug"
            >
              {insight.title}
            </h2>
          </div>

          <button
            type="button"
            disabled={executing}
            onClick={onClose}
            aria-label="Fechar painel"
            className="grid min-h-11 min-w-11 shrink-0 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-9 sm:min-w-9"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo com scroll */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Resumo */}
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
                <span>Ação concluída</span>
              </div>
              {category === "MESSAGE" && (
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg border border-border-subtle bg-surface p-2">
                    <p className="font-semibold text-ink tabular-nums">
                      {executeResult.dispatchedMessagesCount}
                    </p>
                    <p className="text-ink-muted">Enviadas</p>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-surface p-2">
                    <p className="font-semibold text-ink tabular-nums">
                      {executeResult.skippedQuotaCount}
                    </p>
                    <p className="text-ink-muted">Puladas (cota)</p>
                  </div>
                  <div className="rounded-lg border border-border-subtle bg-surface p-2">
                    <p className="font-semibold text-ink tabular-nums">
                      {invalidRecipients.length}
                    </p>
                    <p className="text-ink-muted">Inválidos</p>
                  </div>
                </div>
              )}
              <Link
                href="/owner/whatsapp"
                onClick={onClose}
                className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle"
              >
                <span>Ver no Inbox</span>
                <ExternalLink className="size-3.5 text-accent" aria-hidden="true" />
              </Link>
            </div>
          )}

          {/* CASO A: Insights que enviam mensagem WhatsApp */}
          {category === "MESSAGE" && !executeResult && (
            <div className="space-y-4">
              {/* Status da instância WhatsApp */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas/50 px-3.5 py-2.5">
                <span className="text-xs font-medium text-ink-secondary">
                  Instância WhatsApp
                </span>
                {checkingWhatsapp ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    Verificando…
                  </span>
                ) : (
                  <StatusDot
                    tone={whatsappConnected ? "success" : "danger"}
                    label={whatsappConnected ? "Conectado" : "Desconectado"}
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
                    Conecte sua instância do WhatsApp em{" "}
                    <Link
                      href="/owner/settings/whatsapp"
                      className="font-semibold text-accent underline"
                    >
                      Config. do WhatsApp
                    </Link>{" "}
                    antes de enviar mensagens.
                  </span>
                </div>
              )}

              {/* Lista de destinatários com validação 55+DDD+9 dígitos */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">
                    Destinatários ({recipients.length})
                  </span>
                  <span className="text-ink-muted tabular-nums">
                    {validRecipients.length} válido(s)
                    {invalidRecipients.length > 0
                      ? ` · ${invalidRecipients.length} inválido(s)`
                      : ""}
                  </span>
                </div>

                {recipients.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border-subtle p-3 text-xs text-ink-muted">
                    Nenhum destinatário informado neste insight.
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
                            label={rec.phone.valid ? "Válido" : "Inválido"}
                          />
                        </div>
                        <span className="text-ink-secondary tabular-nums">
                          {rec.phone.formatted}
                          {rec.phone.normalized ? ` · ${rec.phone.normalized}` : ""}
                        </span>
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
                    <span>
                      Há número(s) sem DDI 55 ou sem o 9º dígito. Corrija o cadastro do cliente antes de enviar para evitar erro na Evolution API.
                    </span>
                  </div>
                )}
              </div>

              {/* Rascunho editável + ajustes rápidos */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="assist-message-draft"
                    className="text-xs font-semibold text-ink"
                  >
                    Mensagem
                  </label>
                  {previousDraft !== null && (
                    <button
                      type="button"
                      onClick={handleUndoDraft}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-accent hover:underline"
                    >
                      <Undo2 className="size-3.5" aria-hidden="true" />
                      <span>Desfazer</span>
                    </button>
                  )}
                </div>
                <textarea
                  id="assist-message-draft"
                  rows={4}
                  value={draft}
                  disabled={adjusting || executing}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Escreva ou ajuste a mensagem antes de enviar…"
                  className="w-full rounded-xl border border-border-strong bg-canvas/50 p-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />

                {isBroadcast && (
                  <p className="text-xs text-ink-muted">
                    Nota: no backend atual, disparos em lote usam o template salvo no insight; edições customizadas em lote dependem de suporte a `overrideMessage` no endpoint.
                  </p>
                )}

                {/* Ajustes rápidos */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    "Mais curta",
                    "Mais amigável",
                    "Convidar para agendar",
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      disabled={adjusting || executing}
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

          {/* CASO B: Insights de criação (combo, pacote, cupom, preço) */}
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
                      <Check className="size-3.5 text-[var(--status-success)]" aria-hidden="true" />
                    ) : (
                      <Copy className="size-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedDraft ? "Copiado" : "Copiar"}</span>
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

          {/* CASO C: Demais insights (estoque, equipe, financeiro) */}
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

          {/* Mini-conversa com o Assistente no contexto do insight */}
          {!executeResult && (
            <div className="space-y-2.5 border-t border-border-subtle pt-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <MessageSquareText className="size-3.5 text-accent" aria-hidden="true" />
                <span>Peça ao {NAV_LABELS.assistant} para ajustar</span>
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
                  placeholder="Ex.: deixe mais direto, sugira preço ou argumentos…"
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
                    <span>Ajustar</span>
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

          {/* Erro amigável com detalhes técnicos expansíveis */}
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
                    Detalhes técnicos
                  </summary>
                  <p className="mt-1 break-words font-mono text-xs text-ink-muted">
                    {executeError.technical}
                  </p>
                </details>
              )}
            </div>
          )}
        </div>

        {/* Rodapé de ações */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={executing}
            onClick={() => void onDismiss(insight)}
            className="min-h-10 cursor-pointer rounded-lg px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink disabled:opacity-50"
          >
            Dispensar
          </button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={executing}
              onClick={onClose}
              className="min-h-10 cursor-pointer text-xs font-semibold"
            >
              {executeResult ? "Fechar" : "Cancelar"}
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
                    <span>Enviando…</span>
                  </>
                ) : category === "MESSAGE" ? (
                  <>
                    <Send className="size-3.5" aria-hidden="true" />
                    <span>Aprovar e enviar</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>Marcar como feito</span>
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
