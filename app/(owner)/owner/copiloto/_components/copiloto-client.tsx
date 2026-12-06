"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BarChart3,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Database,
  Lightbulb,
  Loader2,
  MessageSquareText,
  PackagePlus,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Square,
  SquarePen,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { StatusBadge, StatusDot } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import { getAssistantCopy } from "@/lib/i18n/assistant";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  intelligenceApi,
  notifyIntelligenceInsightsUpdated,
  OPEN_COPILOT_EVENT,
  type OpenCopilotEventDetail,
  type PendingCopilotAction,
  type ProactiveInsightItem,
  type ProactiveInsightModule,
  type StrategicDiagnosticsResponse,
} from "@/lib/intelligence-api";
import { getNavLabels } from "@/lib/nav-labels";
import { type CopilotHistoryMessage } from "@/lib/whatsapp-intelligence";
import { InsightAssistDrawer } from "./insight-assist-drawer";

type CopilotTab = "ask" | "create" | "analyze";
type ModuleFilter = "ALL" | ProactiveInsightModule;

interface ChatPendingAction extends PendingCopilotAction {
  resolution?: "CONFIRMED" | "CANCELED";
  resolutionMessage?: string;
}

interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  promptForRegenerate?: string;
  pendingAction?: ChatPendingAction;
}

const MAX_PROMPT_LENGTH = 2000;

// Estado em memória por empresa para preservar o histórico do Assistente ao navegar entre telas
const assistantMessagesByCompany = new Map<string, ChatMessage[]>();

function formatCurrencyCents(cents: number, locale: string, currency = "BRL"): string {
  return new Intl.NumberFormat(locale === "es" ? "es-ES" : "pt-BR", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export function CopilotoClient() {
  const { locale } = useLocale();
  const es = locale === "es";
  const copy = useMemo(() => getAssistantCopy(locale), [locale]);
  const navLabels = useMemo(() => getNavLabels(locale), [locale]);

  const { session } = useSession();
  const searchParams = useSearchParams();
  const companyId = session.company.id;
  const companyName = session.company.companyName?.trim() || "sua empresa";

  const initialTabParam = searchParams.get("tab");
  const resolvedInitialTab: CopilotTab =
    initialTabParam === "create" || initialTabParam === "analyze"
      ? initialTabParam
      : "ask";

  const [activeTab, setActiveTab] = useState<CopilotTab>(resolvedInitialTab);
  const [prevTabParam, setPrevTabParam] = useState(initialTabParam);
  if (initialTabParam !== prevTabParam) {
    setPrevTabParam(initialTabParam);
    if (
      initialTabParam === "ask" ||
      initialTabParam === "create" ||
      initialTabParam === "analyze"
    ) {
      setActiveTab(initialTabParam);
    }
  }
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    return assistantMessagesByCompany.get(companyId) ?? [];
  });
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [resolvingActionId, setResolvingActionId] = useState<string | null>(
    null,
  );

  // Auto-scroll inteligente na conversa
  const [userScrolledUp, setUserScrolledUp] = useState(false);

  // Aba Criar: Radar proativo (/v1/intelligence/insights)
  const [insights, setInsights] = useState<ProactiveInsightItem[]>([]);
  const [loadingInsights, setLoadingInsights] = useState(true);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [refreshingInsights, setRefreshingInsights] = useState(false);
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>("ALL");
  const [activeInsight, setActiveInsight] =
    useState<ProactiveInsightItem | null>(null);

  // Aba Analisar: Diagnósticos Estratégicos Acionáveis (/v1/intelligence/diagnostics)
  const [diagnostics, setDiagnostics] =
    useState<StrategicDiagnosticsResponse | null>(null);
  const [loadingDiagnostics, setLoadingDiagnostics] = useState(
    resolvedInitialTab === "analyze",
  );
  const [diagnosticsError, setDiagnosticsError] = useState<string | null>(null);
  const [creatingFromDiagnostic, setCreatingFromDiagnostic] = useState<
    string | null
  >(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const inConversation = messages.length > 0;

  useEffect(() => {
    assistantMessagesByCompany.set(companyId, messages);
  }, [companyId, messages]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 192)}px`;
  }, [input, inConversation]);

  useEffect(() => {
    if (!inConversation || userScrolledUp) return;
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming, inConversation, userScrolledUp]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const loadInsights = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingInsights(true);
      setInsightsError(null);
      try {
        const res = await intelligenceApi.listInsights({
          status: "PENDING",
          scope: "ACTIONABLE",
          limit: 50,
        });
        setInsights(res.insights);
      } catch (error) {
        setInsightsError(
          error instanceof ApiError ? error.message : copy.create.loadError,
        );
      } finally {
        if (!silent) setLoadingInsights(false);
      }
    },
    [copy.create.loadError],
  );

  useEffect(() => {
    const controller = new AbortController();
    void intelligenceApi
      .listInsights(
        { status: "PENDING", scope: "ACTIONABLE", limit: 50 },
        controller.signal,
      )
      .then((res) => {
        if (!controller.signal.aborted) {
          setInsights(res.insights);
          setInsightsError(null);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setInsightsError(
            error instanceof ApiError ? error.message : copy.create.loadError,
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingInsights(false);
        }
      });
    return () => controller.abort();
  }, [copy.create.loadError]);

  const loadDiagnostics = useCallback(
    async (force = false) => {
      if (loadingDiagnostics && !force) return;
      if (diagnostics && !force) return;
      setLoadingDiagnostics(true);
      setDiagnosticsError(null);
      try {
        const data = await intelligenceApi.getDiagnostics();
        setDiagnostics(data);
      } catch (error) {
        setDiagnosticsError(
          error instanceof ApiError ? error.message : copy.analyze.error,
        );
      } finally {
        setLoadingDiagnostics(false);
      }
    },
    [copy.analyze.error, diagnostics, loadingDiagnostics],
  );

  useEffect(() => {
    if (activeTab !== "analyze" || diagnostics) return;
    const controller = new AbortController();
    void intelligenceApi
      .getDiagnostics(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setDiagnostics(data);
          setDiagnosticsError(null);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setDiagnosticsError(
            error instanceof ApiError ? error.message : copy.analyze.error,
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingDiagnostics(false);
        }
      });
    return () => controller.abort();
  }, [activeTab, copy.analyze.error, diagnostics]);

  function handleSelectTab(tabId: CopilotTab) {
    setActiveTab(tabId);
    if (tabId === "analyze" && !diagnostics) {
      setLoadingDiagnostics(true);
    }
  }

  const moduleCounts = useMemo(() => {
    const counts: Partial<Record<ProactiveInsightModule, number>> = {};
    for (const item of insights) {
      counts[item.module] = (counts[item.module] ?? 0) + 1;
    }
    return counts;
  }, [insights]);

  const availableModules = useMemo(() => {
    return (Object.keys(copy.modules) as ProactiveInsightModule[]).filter(
      (mod) => (moduleCounts[mod] ?? 0) > 0,
    );
  }, [copy.modules, moduleCounts]);

  const filteredInsights = useMemo(() => {
    if (moduleFilter === "ALL") return insights;
    return insights.filter((item) => item.module === moduleFilter);
  }, [insights, moduleFilter]);

  function handleMessagesScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    setUserScrolledUp(distanceFromBottom > 64);
  }

  function scrollToBottom() {
    setUserScrolledUp(false);
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  const handleSendPrompt = useCallback(
    async (promptText?: string, replaceBotMsgId?: string) => {
      const q = (promptText ?? input).trim().slice(0, MAX_PROMPT_LENGTH);
      if (!q || streaming) return;

      setActiveTab("ask");
      setChatError(null);
      setLastFailedPrompt(null);
      setConfirmClear(false);
      setUserScrolledUp(false);

      const baseMessages = replaceBotMsgId
        ? messages.filter((m) => m.id !== replaceBotMsgId)
        : messages;

      const historyPayload: CopilotHistoryMessage[] = baseMessages
        .slice(-10)
        .filter((item) => item.text.trim().length > 0)
        .map((item) => ({
          role: item.sender === "user" ? "user" : "assistant",
          content: item.text,
        }));

      const userMsgId = `u-${Date.now()}`;
      const botMsgId = replaceBotMsgId ?? `b-${Date.now() + 1}`;

      if (replaceBotMsgId) {
        setMessages((prev) =>
          prev.map((item) =>
            item.id === replaceBotMsgId
              ? {
                  ...item,
                  text: "",
                  pendingAction: undefined,
                  promptForRegenerate: q,
                }
              : item,
          ),
        );
      } else {
        setMessages((prev) => [
          ...prev,
          { id: userMsgId, sender: "user", text: q },
          { id: botMsgId, sender: "bot", text: "", promptForRegenerate: q },
        ]);
        setInput("");
      }

      setStreaming(true);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      let receivedAnyChunk = false;

      try {
        await intelligenceApi.streamCopilot({
          message: q,
          language: es ? "es" : "pt",
          history: historyPayload,
          signal: controller.signal,
          onChunk: (chunk) => {
            receivedAnyChunk = true;
            setMessages((prev) =>
              prev.map((item) =>
                item.id === botMsgId
                  ? { ...item, text: `${item.text}${chunk}` }
                  : item,
              ),
            );
          },
          onPendingAction: (action) => {
            setMessages((prev) =>
              prev.map((item) =>
                item.id === botMsgId ? { ...item, pendingAction: action } : item,
              ),
            );
          },
        });

        if (!receivedAnyChunk) {
          setMessages((prev) =>
            prev.map((item) =>
              item.id === botMsgId && !item.text
                ? {
                    ...item,
                    text: es
                      ? `No recibí respuesta de ${navLabels.assistant} ahora. Intenta reformular tu pregunta.`
                      : `Não recebi conteúdo do ${navLabels.assistant} agora. Tente reformular sua pergunta.`,
                  }
                : item,
            ),
          );
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        const errMsg =
          error instanceof ApiError && error.status === 402
            ? es
              ? "Has alcanzado la cuota mensual de IA de tu plan. Accede a Configuración para actualizar."
              : "Você atingiu a cota mensal de atendimentos IA do seu plano. Acesse Configurações para fazer upgrade."
            : es
              ? `No pude consultar al ${navLabels.assistant} ahora. Inténtalo nuevamente en unos instantes.`
              : `Não consegui consultar o ${navLabels.assistant} agora. Tente novamente em alguns instantes.`;
        setChatError(errMsg);
        setLastFailedPrompt(q);
        setMessages((prev) =>
          prev.filter((item) => !(item.id === botMsgId && !item.text)),
        );
      } finally {
        setStreaming(false);
      }
    },
    [es, input, messages, navLabels.assistant, streaming],
  );

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<OpenCopilotEventDetail>).detail;
      if (detail?.prompt) {
        void handleSendPrompt(detail.prompt);
      }
    };
    window.addEventListener(OPEN_COPILOT_EVENT, handler);
    return () => window.removeEventListener(OPEN_COPILOT_EVENT, handler);
  }, [handleSendPrompt]);

  function handleStopStreaming() {
    abortRef.current?.abort();
    setStreaming(false);
  }

  function handleClearConversation() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    abortRef.current?.abort();
    setStreaming(false);
    setChatError(null);
    setLastFailedPrompt(null);
    setConfirmClear(false);
    setMessages([]);
    assistantMessagesByCompany.set(companyId, []);
  }

  async function handleCopyMessage(msg: ChatMessage) {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedMsgId(msg.id);
      toast.success(es ? "Respuesta copiada." : "Resposta copiada.");
      setTimeout(() => setCopiedMsgId(null), 2000);
    } catch {
      toast.error(
        es
          ? "No fue posible copiar la respuesta."
          : "Não foi possível copiar a resposta.",
      );
    }
  }

  async function handleConfirmPendingAction(
    msgId: string,
    action: ChatPendingAction,
  ) {
    if (resolvingActionId) return;
    setResolvingActionId(action.id);
    try {
      await intelligenceApi.confirmCopilotAction(action.id);
      toast.success(copy.confirmationCard.confirmToast);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.pendingAction
            ? {
                ...m,
                pendingAction: {
                  ...m.pendingAction,
                  status: "EXECUTED",
                  resolution: "CONFIRMED",
                  resolutionMessage: copy.confirmationCard.confirmedLabel,
                },
              }
            : m,
        ),
      );
      await loadInsights(true);
      notifyIntelligenceInsightsUpdated();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible ejecutar la acción."
            : "Não foi possível executar esta ação.",
      );
    } finally {
      setResolvingActionId(null);
    }
  }

  async function handleCancelPendingAction(
    msgId: string,
    action: ChatPendingAction,
  ) {
    if (resolvingActionId) return;
    setResolvingActionId(action.id);
    try {
      await intelligenceApi.cancelCopilotAction(action.id);
      toast.info(copy.confirmationCard.cancelToast);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.pendingAction
            ? {
                ...m,
                pendingAction: {
                  ...m.pendingAction,
                  status: "CANCELED",
                  resolution: "CANCELED",
                  resolutionMessage: copy.confirmationCard.canceledLabel,
                },
              }
            : m,
        ),
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible cancelar la acción."
            : "Não foi possível cancelar esta ação.",
      );
    } finally {
      setResolvingActionId(null);
    }
  }

  async function handleRefreshInsights() {
    if (refreshingInsights) return;
    setRefreshingInsights(true);
    try {
      const res = await intelligenceApi.refreshInsights();
      toast.success(
        res.createdCount > 0
          ? `${res.createdCount} ${copy.create.refreshedCreated}`
          : copy.create.refreshedNone,
      );
      await loadInsights(true);
      notifyIntelligenceInsightsUpdated();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : copy.create.loadError,
      );
    } finally {
      setRefreshingInsights(false);
    }
  }

  async function handleDismissInsight(insight: ProactiveInsightItem) {
    if (dismissingId) return;
    setDismissingId(insight.id);
    try {
      await intelligenceApi.dismissInsight(insight.id);
      toast.success(
        es ? "Oportunidad descartada." : "Oportunidade dispensada.",
      );
      if (activeInsight?.id === insight.id) {
        setActiveInsight(null);
      }
      await loadInsights(true);
      notifyIntelligenceInsightsUpdated();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible descartar esta oportunidad."
            : "Não foi possível dispensar esta oportunidade.",
      );
    } finally {
      setDismissingId(null);
    }
  }

  async function handleTransformDiagnosticToAction(input: {
    key: string;
    diagnosticType: "IDLENESS_MAP" | "VIP_RISK" | "TEAM_RETURN";
    collaboratorId?: string;
    dayOfWeek?: number;
    shift?: "MORNING" | "AFTERNOON" | "EVENING";
  }) {
    if (creatingFromDiagnostic) return;
    setCreatingFromDiagnostic(input.key);
    try {
      const res = await intelligenceApi.createOpportunityFromDiagnostic({
        diagnosticType: input.diagnosticType,
        ...(input.collaboratorId ? { collaboratorId: input.collaboratorId } : {}),
        ...(input.dayOfWeek !== undefined ? { dayOfWeek: input.dayOfWeek } : {}),
        ...(input.shift ? { shift: input.shift } : {}),
      });
      await loadInsights(true);
      notifyIntelligenceInsightsUpdated();
      setActiveTab("create");
      setActiveInsight(res.insight);
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : es
            ? "No fue posible crear la oportunidad ahora."
            : "Não foi possível criar a oportunidade agora.",
      );
    } finally {
      setCreatingFromDiagnostic(null);
    }
  }

  const tabs: Array<{
    id: CopilotTab;
    label: string;
    icon: typeof BookOpen;
    count?: number;
  }> = [
    { id: "ask", label: copy.tabs.ask, icon: BookOpen },
    { id: "create", label: copy.tabs.create, icon: Lightbulb, count: insights.length },
    { id: "analyze", label: copy.tabs.analyze, icon: BarChart3 },
  ];

  const shortcutIcons = [Receipt, CalendarDays, Crown] as const;
  const canSend = input.trim().length > 0 && !streaming;

  function renderConfirmationCard(
    msgId: string,
    action: ChatPendingAction,
  ) {
    const isResolved =
      action.resolution === "CONFIRMED" ||
      action.resolution === "CANCELED" ||
      action.status !== "PENDING";
    const isBusy = resolvingActionId === action.id;
    const purchase = action.toolName === "registerStockPurchaseBatch"
      ? action.payloadJson.stockPurchaseSummary
      : undefined;
    const stockCopy = copy.confirmationCard.stockPurchase;
    const groups = [
      { category: "RESALE_PRODUCT", label: stockCopy.resale },
      { category: "INTERNAL_SUPPLY", label: stockCopy.supplies },
    ];

    return (
      <div className="mt-3 space-y-3 rounded-xl border border-border-strong bg-subtle/60 p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StatusBadge
            tone={
              action.resolution === "CONFIRMED"
                ? "success"
                : action.resolution === "CANCELED"
                  ? "neutral"
                  : "warning"
            }
            label={
              action.resolution === "CONFIRMED"
                ? copy.confirmationCard.confirmedLabel
                : action.resolution === "CANCELED"
                  ? copy.confirmationCard.canceledLabel
                  : copy.confirmationCard.badge
            }
          />
          {!isResolved && (
            <span className="text-[11px] font-medium text-ink-muted">
              {copy.confirmationCard.expiresPrefix}
            </span>
          )}
        </div>

        {purchase ? (
          <div className="space-y-3 text-sm text-ink">
            <h3 className="font-semibold">{stockCopy.title}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {groups.map(({ category, label }) => {
                const items = purchase.items.filter((item) => item.category === category);
                if (items.length === 0) return null;
                return (
                  <div key={category}>
                    <h4 className="mb-1 font-medium text-ink-secondary">{label}</h4>
                    <ul className="space-y-2">
                      {items.map((item, index) => (
                        <li key={index} className="wrap-break-word">
                          {item.previewText ? (
                            <>
                              <span className="block font-medium tabular-nums">{item.previewText}</span>
                              {item.priceText && (
                                <span className="block text-xs leading-relaxed text-ink-secondary tabular-nums">
                                  {item.priceText}
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <span className="font-medium tabular-nums">
                                {item.quantity}{item.unit === "BOX" ? ` ${stockCopy.boxes(item.quantity)}` : ""}
                              </span>{" × "}{item.name}
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            <dl className="space-y-1.5 border-t border-border-subtle pt-3">
              <div className="flex flex-wrap justify-between gap-x-4">
                <dt className="text-ink-secondary">{stockCopy.total}</dt>
                <dd className="font-semibold tabular-nums">
                  {formatCurrencyCents(purchase.amountCents, locale, purchase.currency)}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-4">
                <dt className="text-ink-secondary">{stockCopy.payment}</dt>
                <dd className="font-medium">{purchase.payment}</dd>
              </div>
              {purchase.dueDate && (
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-ink-secondary">{stockCopy.dueDate}</dt>
                  <dd><time dateTime={purchase.dueDate}>{purchase.dueDate.split("-").reverse().join("/")}</time></dd>
                </div>
              )}
              {purchase.supplierName && (
                <div className="flex flex-wrap justify-between gap-x-4">
                  <dt className="text-ink-secondary">{stockCopy.supplier}</dt>
                  <dd className="min-w-0 wrap-break-word">{purchase.supplierName}</dd>
                </div>
              )}
            </dl>
          </div>
        ) : (
          <p className="whitespace-pre-line text-sm font-medium leading-snug text-ink">
            {action.previewText}
          </p>
        )}

        {!isResolved && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              disabled={isBusy}
              onClick={() => void handleConfirmPendingAction(msgId, action)}
              className="min-h-10 cursor-pointer gap-1.5 bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
            >
              {isBusy ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
              )}
              <span>
                {isBusy
                  ? copy.confirmationCard.confirming
                  : copy.confirmationCard.confirm}
              </span>
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => void handleCancelPendingAction(msgId, action)}
              className="min-h-10 cursor-pointer gap-1.5 text-xs font-semibold"
            >
              <XCircle className="size-3.5" aria-hidden="true" />
              <span>{copy.confirmationCard.cancel}</span>
            </Button>
          </div>
        )}
      </div>
    );
  }

  function renderComposer() {
    return (
      <div className="group w-full">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleSendPrompt();
          }}
          className="copilot-composer rounded-[20px] border border-border-subtle bg-surface px-4 pt-3.5 pb-3"
        >
          <textarea
            ref={textareaRef}
            data-composer-input
            rows={2}
            maxLength={MAX_PROMPT_LENGTH}
            value={input}
            disabled={streaming}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSendPrompt();
              }
            }}
            aria-label={`${copy.header.placeholder} ${companyName}`}
            placeholder={`${copy.header.placeholder} ${companyName}…`}
            className="max-h-48 min-h-12 w-full resize-none bg-transparent text-[15px] leading-6 text-ink placeholder:text-ink-muted outline-none focus:outline-none focus-visible:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
              <Database className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{copy.header.companyData}</span>
            </span>

            <div className="flex shrink-0 items-center gap-2.5">
              {input.length > 0 && (
                <span className="text-xs text-ink-muted tabular-nums">
                  {input.length}/{MAX_PROMPT_LENGTH}
                </span>
              )}

              {streaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  aria-label={copy.header.stop}
                  title={copy.header.stop}
                  className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border-strong bg-subtle text-ink transition-[background-color,transform] duration-150 hover:bg-canvas active:scale-[0.97]"
                >
                  <Square className="size-4 fill-current" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label={copy.header.send}
                  title={copy.header.send}
                  className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-accent text-accent-ink transition-[background-color,color,transform] duration-150 hover:bg-accent-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted disabled:hover:bg-subtle"
                >
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </form>

        <p className="mt-2 text-center text-xs text-ink-muted opacity-0 transition-opacity duration-150 group-focus-within:opacity-100">
          {copy.header.enterHint}
        </p>
      </div>
    );
  }

  function renderCreateSection() {
    return (
      <section aria-label={copy.create.title} className="w-full space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {copy.create.title}
            </h2>
            <p className="text-xs text-ink-secondary">
              {copy.create.subtitle}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={refreshingInsights}
            onClick={() => void handleRefreshInsights()}
            className="min-h-11 shrink-0 cursor-pointer gap-1.5 text-xs font-semibold sm:min-h-9"
          >
            {refreshingInsights ? (
              <Loader2 className="size-3.5 animate-spin text-accent" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-3.5 text-accent" aria-hidden="true" />
            )}
            <span>{copy.create.refresh}</span>
          </Button>
        </div>

        {insights.length > 0 && (
          <div
            role="group"
            aria-label={copy.create.title}
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setModuleFilter("ALL")}
              aria-pressed={moduleFilter === "ALL"}
              className={`min-h-11 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors tabular-nums sm:min-h-9 ${
                moduleFilter === "ALL"
                  ? "border-border-strong bg-subtle text-ink shadow-xs"
                  : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle/60 hover:text-ink"
              }`}
            >
              {copy.create.all} ({insights.length})
            </button>
            {availableModules.map((mod) => {
              const selected = moduleFilter === mod;
              return (
                <button
                  key={mod}
                  type="button"
                  onClick={() => setModuleFilter(mod)}
                  aria-pressed={selected}
                  className={`min-h-11 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors tabular-nums sm:min-h-9 ${
                    selected
                      ? "border-border-strong bg-subtle text-ink shadow-xs"
                      : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle/60 hover:text-ink"
                  }`}
                >
                  {copy.modules[mod]} ({moduleCounts[mod] ?? 0})
                </button>
              );
            })}
          </div>
        )}

        {insightsError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-4 text-xs text-ink shadow-xs"
          >
            <span>{insightsError}</span>
            <Button
              type="button"
              variant="outline"
              onClick={() => void loadInsights(false)}
              className="min-h-11 cursor-pointer text-xs font-semibold sm:min-h-9"
            >
              {copy.create.retry}
            </Button>
          </div>
        )}

        {loadingInsights ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-ink-muted">
            <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
            <span>{copy.create.loading}</span>
          </div>
        ) : filteredInsights.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-subtle bg-surface/60 px-5 py-10 text-center">
            <p className="text-sm font-semibold text-ink">
              {copy.create.emptyTitle}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {copy.create.emptySubtitle}
            </p>
          </div>
        ) : (
          <div data-motion="stagger" className="grid gap-3 md:grid-cols-2">
            {filteredInsights.map((insight) => {
              const isDismissing = dismissingId === insight.id;
              return (
                <article
                  key={insight.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusDot
                        tone="neutral"
                        label={copy.modules[insight.module] ?? insight.module}
                      />
                      {insight.impactLabel && (
                        <span className="text-xs font-medium text-ink-secondary tabular-nums">
                          {insight.impactLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold leading-snug text-ink">
                      {insight.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-ink-secondary">
                      {insight.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
                    <button
                      type="button"
                      disabled={isDismissing}
                      onClick={() => void handleDismissInsight(insight)}
                      className="min-h-11 cursor-pointer rounded-lg px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink disabled:opacity-50 sm:min-h-9"
                    >
                      {isDismissing
                        ? copy.create.dismissing
                        : copy.create.dismiss}
                    </button>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActiveInsight(insight)}
                      className="min-h-11 cursor-pointer gap-1.5 text-xs font-semibold sm:min-h-9"
                    >
                      <MessageSquareText className="size-3.5 text-accent" aria-hidden="true" />
                      <span>{copy.create.openWithAssistant}</span>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  function renderAnalyzeSection() {
    const worstSlot = diagnostics?.worstIdlenessSlot ?? null;
    const topIdleCells = [...(diagnostics?.idlenessHeatmap ?? [])]
      .sort((a, b) => b.idlenessPercent - a.idlenessPercent)
      .slice(0, 6);

    return (
      <section aria-label={copy.analyze.title} className="w-full space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {copy.analyze.title}
            </h2>
            <p className="text-xs text-ink-secondary">
              {copy.analyze.subtitle}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={loadingDiagnostics}
            onClick={() => void loadDiagnostics(true)}
            className="min-h-11 shrink-0 cursor-pointer gap-1.5 text-xs font-semibold sm:min-h-9"
          >
            {loadingDiagnostics ? (
              <Loader2 className="size-3.5 animate-spin text-accent" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-3.5 text-accent" aria-hidden="true" />
            )}
            <span>{copy.analyze.refresh}</span>
          </Button>
        </div>

        {diagnosticsError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-xs text-ink shadow-xs"
          >
            <span className="flex items-center gap-2">
              <AlertCircle
                className="size-4 shrink-0 text-[var(--status-danger)]"
                aria-hidden="true"
              />
              <span>{diagnosticsError}</span>
            </span>
            <button
              type="button"
              onClick={() => void loadDiagnostics(true)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 font-semibold text-ink hover:underline"
            >
              <RotateCcw className="size-3.5 text-accent" aria-hidden="true" />
              <span>{copy.analyze.retry}</span>
            </button>
          </div>
        )}

        {loadingDiagnostics && !diagnostics ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-ink-muted">
            <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
            <span>{copy.analyze.loading}</span>
          </div>
        ) : diagnostics ? (
          <div className="space-y-4">
            {/* Diagnóstico 1: Mapa de Ociosidade por Dia e Turno */}
            <article className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Clock className="size-4 text-accent" aria-hidden="true" />
                    <span>{copy.analyze.idlenessTitle}</span>
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    {copy.analyze.idlenessSubtitle}
                  </p>
                </div>

                <Button
                  type="button"
                  disabled={creatingFromDiagnostic !== null}
                  onClick={() =>
                    void handleTransformDiagnosticToAction({
                      key: "IDLENESS_MAP",
                      diagnosticType: "IDLENESS_MAP",
                      ...(worstSlot
                        ? {
                            dayOfWeek: worstSlot.dayOfWeek,
                            shift: worstSlot.shift,
                          }
                        : {}),
                    })
                  }
                  className="min-h-9 shrink-0 cursor-pointer gap-1.5 bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                >
                  {creatingFromDiagnostic === "IDLENESS_MAP" ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {creatingFromDiagnostic === "IDLENESS_MAP"
                      ? copy.analyze.creatingAction
                      : copy.analyze.transformToAction}
                  </span>
                </Button>
              </div>

              {topIdleCells.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-subtle bg-canvas/40 px-4 py-3 text-xs text-ink-muted">
                  {copy.analyze.idlenessEmpty}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {topIdleCells.map((cell) => (
                    <div
                      key={`${cell.dayOfWeek}-${cell.shift}`}
                      className="space-y-1.5 rounded-xl border border-border-subtle bg-canvas/40 p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">
                          {copy.analyze.daysShort[cell.dayOfWeek]} ·{" "}
                          {copy.analyze.shifts[cell.shift]}
                        </span>
                        <span className="font-semibold text-ink-secondary tabular-nums">
                          {cell.idlenessPercent}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${cell.idlenessPercent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            {/* Diagnóstico 2: Previsibilidade do Clube VIP & Risco */}
            <article className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Crown className="size-4 text-accent" aria-hidden="true" />
                    <span>{copy.analyze.vipTitle}</span>
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    {copy.analyze.vipSubtitle}
                  </p>
                </div>

                <Button
                  type="button"
                  disabled={
                    creatingFromDiagnostic !== null ||
                    diagnostics.vipClubPredictability.atRiskCount === 0
                  }
                  onClick={() =>
                    void handleTransformDiagnosticToAction({
                      key: "VIP_RISK",
                      diagnosticType: "VIP_RISK",
                    })
                  }
                  className="min-h-9 shrink-0 cursor-pointer gap-1.5 bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                >
                  {creatingFromDiagnostic === "VIP_RISK" ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {creatingFromDiagnostic === "VIP_RISK"
                      ? copy.analyze.creatingAction
                      : copy.analyze.transformToAction}
                  </span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-border-subtle bg-canvas/40 p-3">
                  <p className="text-[11px] font-medium text-ink-muted">
                    {copy.analyze.vipActiveLabel}
                  </p>
                  <p className="mt-1 text-lg font-bold text-ink tabular-nums">
                    {diagnostics.vipClubPredictability.activeSubscribers}
                  </p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-canvas/40 p-3">
                  <p className="text-[11px] font-medium text-ink-muted">
                    {copy.analyze.vipMrrLabel}
                  </p>
                  <p className="mt-1 text-lg font-bold text-ink tabular-nums">
                    {formatCurrencyCents(
                      diagnostics.vipClubPredictability.mrrCents,
                      locale,
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-border-subtle bg-canvas/40 p-3">
                  <p className="text-[11px] font-medium text-ink-muted">
                    {copy.analyze.vipRiskLabel}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-lg font-bold text-ink tabular-nums">
                    <ShieldAlert
                      className="size-4 text-[var(--status-warning)]"
                      aria-hidden="true"
                    />
                    <span>{diagnostics.vipClubPredictability.atRiskCount}</span>
                  </p>
                </div>
              </div>

              {diagnostics.vipClubPredictability.atRiskSubscribers.length ===
              0 ? (
                <p className="text-xs text-ink-muted">{copy.analyze.vipNoRisk}</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {diagnostics.vipClubPredictability.atRiskSubscribers
                    .slice(0, 4)
                    .map((sub) => (
                      <li
                        key={sub.clientId}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-canvas/40 px-3 py-2"
                      >
                        <span className="truncate font-semibold text-ink">
                          {sub.clientName} ·{" "}
                          <span className="font-normal text-ink-secondary">
                            {sub.planName}
                          </span>
                        </span>
                        <span className="shrink-0 font-medium text-ink-secondary tabular-nums">
                          {sub.daysSinceLastVisit} {copy.analyze.vipRiskDays}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </article>

            {/* Diagnóstico 3: Taxa de Retorno por Profissional */}
            <article className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Users className="size-4 text-accent" aria-hidden="true" />
                    <span>{copy.analyze.teamTitle}</span>
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    {copy.analyze.teamSubtitle}
                  </p>
                </div>

                <Button
                  type="button"
                  disabled={creatingFromDiagnostic !== null}
                  onClick={() =>
                    void handleTransformDiagnosticToAction({
                      key: "TEAM_RETURN",
                      diagnosticType: "TEAM_RETURN",
                    })
                  }
                  className="min-h-9 shrink-0 cursor-pointer gap-1.5 bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
                >
                  {creatingFromDiagnostic === "TEAM_RETURN" ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {creatingFromDiagnostic === "TEAM_RETURN"
                      ? copy.analyze.creatingAction
                      : copy.analyze.transformToAction}
                  </span>
                </Button>
              </div>

              {diagnostics.teamReturnRates.length === 0 ? (
                <p className="text-xs text-ink-muted">{copy.analyze.teamEmpty}</p>
              ) : (
                <div className="space-y-2.5">
                  {diagnostics.teamReturnRates.map((member) => (
                    <div
                      key={member.collaboratorId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas/40 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">
                          {member.collaboratorName}
                        </p>
                        <p className="text-ink-muted tabular-nums">
                          {member.completedAppointments60d}{" "}
                          {copy.analyze.teamCompletedLabel}
                          {member.averageRating !== null
                            ? ` · ★ ${member.averageRating}/5`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusDot
                          tone={
                            member.returnRatePercent >= 50
                              ? "success"
                              : member.returnRatePercent >= 25
                                ? "warning"
                                : "neutral"
                          }
                          label={`${member.returnRatePercent}% ${copy.analyze.teamReturnLabel}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            {/* Diagnóstico 4: Destaques Analíticos (Financeiro, Equipe, Serviços & Estoque) */}
            {diagnostics.analyticalHighlights &&
              diagnostics.analyticalHighlights.length > 0 && (
                <article className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
                  <div className="space-y-0.5">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <Lightbulb className="size-4 text-accent" aria-hidden="true" />
                      <span>{copy.analyze.highlightsTitle}</span>
                    </h3>
                    <p className="text-xs text-ink-secondary">
                      {copy.analyze.highlightsSubtitle}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {diagnostics.analyticalHighlights.map((item) => {
                      const modLabel =
                        copy.modules[
                          item.module as keyof typeof copy.modules
                        ] ?? item.module;
                      return (
                        <div
                          key={item.id}
                          className="space-y-1.5 rounded-xl border border-border-subtle bg-canvas/40 p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <StatusDot tone="neutral" label={modLabel} />
                            {item.impactLabel && (
                              <span className="rounded-md border border-border-subtle bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                                {item.impactLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-ink">
                            {item.title}
                          </p>
                          <p className="text-xs leading-relaxed text-ink-secondary">
                            {item.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </article>
              )}
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 px-0.5 sm:px-0">
      {!inConversation ? (
        <div
          className={`mx-auto flex w-full max-w-[720px] flex-col items-center gap-6 ${
            activeTab === "create" || activeTab === "analyze"
              ? "min-h-[calc(100dvh-10rem)] pt-4 pb-8 lg:min-h-[calc(100dvh-8rem)]"
              : "min-h-[calc(100dvh-10rem)] justify-center pb-[10dvh] sm:pb-[12dvh] lg:min-h-[calc(100dvh-8rem)]"
          }`}
        >
          <header className="w-full space-y-3 text-center">
            <div className="relative mx-auto flex size-14 items-center justify-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 rounded-full bg-accent/8 blur-xl"
              />
              <span className="relative grid size-14 place-items-center rounded-2xl border border-border-subtle bg-surface text-accent shadow-xs">
                <MessageSquareText className="size-6" aria-hidden="true" />
              </span>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[30px] sm:leading-[1.2]">
              {copy.header.greetingPrefix}{" "}
              <span className="font-normal">{companyName}</span>{" "}
              {copy.header.greetingSuffix}
            </h1>

            <p className="mx-auto max-w-xl text-[15px] leading-snug text-ink-secondary">
              {copy.header.subtitle}
            </p>
          </header>

          {renderComposer()}

          <div
            role="tablist"
            aria-label={navLabels.assistant}
            className="inline-flex h-10 max-w-full items-center gap-0.5 rounded-xl border border-border-subtle bg-subtle p-1"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-[background-color,color,box-shadow] duration-150 active:scale-[0.98] ${
                    selected
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  <Icon
                    className={`size-3.5 shrink-0 ${selected ? "text-accent" : "text-ink-muted"}`}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && tab.count > 0 && (
                    <span className="rounded-full border border-border-subtle bg-canvas px-1.5 py-0.5 text-xs font-semibold leading-none text-ink-secondary tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeTab === "ask" && (
            <section
              data-motion="stagger"
              aria-label={copy.tabs.ask}
              className="flex w-full flex-col gap-2"
            >
              {copy.askShortcuts.map((item, idx) => {
                if (item.id === "stock-purchase") {
                  return (
                    <Button
                      key={item.id}
                      type="button"
                      variant="outline"
                      onClick={() => void handleSendPrompt(item.prompt)}
                      className="h-auto min-h-10 max-w-full self-start rounded-full px-4 py-2 text-left whitespace-normal"
                    >
                      <PackagePlus className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      <span>{item.title}</span>
                    </Button>
                  );
                }

                const Icon = shortcutIcons[idx % shortcutIcons.length];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleSendPrompt(item.prompt)}
                    className="copilot-row-hover group/row flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-4 text-left shadow-xs active:scale-[0.99] sm:min-h-12"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon
                        className="size-[18px] shrink-0 text-ink-secondary"
                        aria-hidden="true"
                      />
                      <span className="truncate text-sm font-medium text-ink">
                        {item.title}
                      </span>
                    </span>
                    <ArrowRight
                      className="size-4 shrink-0 text-ink-muted transition-[transform,color] duration-150 group-hover/row:translate-x-0.5 group-hover/row:text-accent"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </section>
          )}

          {activeTab === "create" && renderCreateSection()}
          {activeTab === "analyze" && renderAnalyzeSection()}
        </div>
      ) : (
        <section
          aria-label={navLabels.assistant}
          className="mx-auto flex min-h-[calc(100dvh-10rem)] w-full max-w-[740px] flex-col lg:min-h-[calc(100dvh-8rem)]"
        >
          <header className="sticky top-14 z-20 flex items-center justify-between gap-3 border-b border-border-subtle bg-canvas/90 py-2.5 backdrop-blur-md">
            <h1 className="text-sm font-semibold text-ink">
              {navLabels.assistant}
            </h1>

            <button
              type="button"
              onClick={handleClearConversation}
              onBlur={() => setConfirmClear(false)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink shadow-xs transition-[background-color,border-color,transform] duration-150 hover:border-border-strong hover:bg-subtle active:scale-[0.97] sm:min-h-9"
            >
              <SquarePen className="size-3.5 text-accent" aria-hidden="true" />
              <span>
                {confirmClear
                  ? copy.header.confirmClear
                  : copy.header.newConversation}
              </span>
            </button>
          </header>

          <div className="relative flex-1">
            {activeTab === "ask" ? (
              <div
                ref={scrollContainerRef}
                onScroll={handleMessagesScroll}
                aria-live="polite"
                className="space-y-6 py-6"
              >
                {messages.map((msg) => {
                  if (msg.sender === "user") {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[80%] rounded-[18px] border border-border-subtle bg-surface px-4 py-3 text-[15px] leading-[1.6] text-ink shadow-xs">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className="group/msg flex items-start gap-3"
                    >
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border border-border-subtle bg-surface text-accent shadow-xs">
                        <MessageSquareText className="size-3.5" aria-hidden="true" />
                      </span>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <p className="text-[13px] font-semibold text-ink">
                            {navLabels.assistant}
                          </p>
                          {!msg.text && (
                            <span
                              className="inline-flex items-center gap-1"
                              aria-label={copy.header.typing}
                            >
                              <span className="motion-typing-dot size-1.5 rounded-full bg-ink-muted" />
                              <span
                                className="motion-typing-dot size-1.5 rounded-full bg-ink-muted"
                                style={{ animationDelay: "180ms" }}
                              />
                              <span
                                className="motion-typing-dot size-1.5 rounded-full bg-ink-muted"
                                style={{ animationDelay: "360ms" }}
                              />
                            </span>
                          )}
                        </div>

                        {msg.text && (
                          <SafeMarkdown
                            content={msg.text}
                            className="text-[15px] leading-[1.6]"
                          />
                        )}

                        {msg.pendingAction &&
                          renderConfirmationCard(msg.id, msg.pendingAction)}

                        {msg.text && !streaming && (
                          <div className="flex items-center gap-1 pt-0.5 opacity-100 transition-opacity duration-150 sm:opacity-0 sm:group-hover/msg:opacity-100 sm:group-focus-within/msg:opacity-100">
                            <button
                              type="button"
                              onClick={() => void handleCopyMessage(msg)}
                              aria-label={
                                copiedMsgId === msg.id
                                  ? copy.header.copied
                                  : copy.header.copy
                              }
                              title={
                                copiedMsgId === msg.id
                                  ? copy.header.copied
                                  : copy.header.copy
                              }
                              className="grid size-11 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-[background-color,color,transform] duration-150 hover:bg-subtle hover:text-ink active:scale-[0.95] sm:size-8"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check
                                  className="size-4 text-[var(--status-success)]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Copy className="size-4" aria-hidden="true" />
                              )}
                            </button>

                            {msg.promptForRegenerate && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleSendPrompt(
                                    msg.promptForRegenerate,
                                    msg.id,
                                  )
                                }
                                aria-label={copy.header.regenerate}
                                title={copy.header.regenerate}
                                className="grid size-11 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-[background-color,color,transform] duration-150 hover:bg-subtle hover:text-ink active:scale-[0.95] sm:size-8"
                              >
                                <RotateCcw className="size-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
            ) : (
              <div className="py-6">
                {activeTab === "create"
                  ? renderCreateSection()
                  : renderAnalyzeSection()}
              </div>
            )}

            {activeTab === "ask" && userScrolledUp && (
              <button
                type="button"
                onClick={scrollToBottom}
                className="fixed bottom-44 left-1/2 z-20 inline-flex min-h-10 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 text-xs font-semibold text-ink shadow-md transition-colors hover:bg-subtle"
              >
                <ArrowDown className="size-3.5 text-accent" aria-hidden="true" />
                <span>{copy.header.goToEnd}</span>
              </button>
            )}
          </div>

          {chatError && (
            <div
              role="alert"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-xs text-ink shadow-xs"
            >
              <div className="flex items-center gap-2">
                <AlertCircle
                  className="size-4 shrink-0 text-[var(--status-danger)]"
                  aria-hidden="true"
                />
                <span>{chatError}</span>
              </div>
              {lastFailedPrompt && (
                <button
                  type="button"
                  onClick={() => void handleSendPrompt(lastFailedPrompt)}
                  className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 font-semibold text-ink hover:underline"
                >
                  <RotateCcw className="size-3.5 text-accent" aria-hidden="true" />
                  <span>{copy.create.retry}</span>
                </button>
              )}
            </div>
          )}

          <div className="sticky bottom-0 z-20 mt-auto pb-[max(0.25rem,env(safe-area-inset-bottom))]">
            <div
              aria-hidden="true"
              className="pointer-events-none h-6 bg-gradient-to-t from-canvas to-transparent"
            />
            <div className="space-y-2 bg-canvas">
              {!streaming && (
                <div
                  role="tablist"
                  aria-label={navLabels.assistant}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const selected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => handleSelectTab(tab.id)}
                        className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          selected
                            ? "border-border-strong bg-subtle text-ink"
                            : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle/60 hover:text-ink"
                        }`}
                      >
                        <Icon
                          className={`size-3.5 ${selected ? "text-accent" : "text-ink-muted"}`}
                          aria-hidden="true"
                        />
                        <span>{tab.label}</span>
                        {typeof tab.count === "number" && tab.count > 0 && (
                          <span className="text-xs text-ink-muted tabular-nums">
                            ({tab.count})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {renderComposer()}
            </div>
          </div>
        </section>
      )}

      {activeInsight && (
        <InsightAssistDrawer
          key={activeInsight.id}
          insight={activeInsight}
          moduleLabel={
            copy.modules[activeInsight.module] ?? activeInsight.module
          }
          companyName={companyName}
          onClose={() => setActiveInsight(null)}
          onExecuted={async () => {
            await loadInsights(true);
            notifyIntelligenceInsightsUpdated();
          }}
          onDismiss={handleDismissInsight}
        />
      )}
    </div>
  );
}
