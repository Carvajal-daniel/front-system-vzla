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
  Clock,
  Copy,
  Crown,
  Database,
  Loader2,
  Receipt,
  RefreshCw,
  RotateCcw,
  MessageSquareText,
  Square,
  SquarePen,
  TrendingUp,
  Users,
  Lightbulb,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { SafeMarkdown } from "@/components/ui/safe-markdown";
import { StatusDot } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import {
  intelligenceApi,
  notifyIntelligenceInsightsUpdated,
  type ProactiveInsightItem,
  type ProactiveInsightModule,
} from "@/lib/intelligence-api";
import { NAV_LABELS } from "@/lib/nav-labels";
import {
  aiCopilotApi,
  type CopilotHistoryMessage,
} from "@/lib/whatsapp-intelligence";
import { InsightAssistDrawer } from "./insight-assist-drawer";

type CopilotTab = "ask" | "create" | "analyze";
type ModuleFilter = "ALL" | ProactiveInsightModule;

interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
  promptForRegenerate?: string;
}

interface AnalyzeCardState {
  loading: boolean;
  reply: string | null;
  error: string | null;
}

const MAX_PROMPT_LENGTH = 2000;

// Estado em memória por empresa para preservar o histórico do Assistente ao navegar entre telas
const assistantMessagesByCompany = new Map<string, ChatMessage[]>();

const MODULE_LABELS: Record<ProactiveInsightModule, string> = {
  AGENDA: "Agenda",
  FINANCE: "Financeiro",
  CLIENTS: "Clientes",
  SERVICES: "Serviços",
  INVENTORY: "Estoque",
  TEAM: "Equipe",
  WHATSAPP: "WhatsApp",
};

const ASK_SHORTCUTS = [
  {
    id: "book-appointment",
    icon: CalendarDays,
    title: "Criar e confirmar agendamento",
    prompt:
      "Como faço para criar um novo agendamento, confirmar o horário e gerenciar bloqueios na Agenda?",
  },
  {
    id: "register-payment",
    icon: Receipt,
    title: "Registrar pagamento e fechar comanda",
    prompt:
      "Como registrar pagamentos, fechar uma comanda e acompanhar saldos em aberto no módulo Financeiro?",
  },
  {
    id: "setup-club",
    icon: Crown,
    title: "Configurar Clube VIP e recorrência",
    prompt:
      "Como configurar planos do Clube VIP, inscrever clientes e acompanhar renovações recorrentes?",
  },
] as const;

const ANALYZE_CARDS = [
  {
    id: "idle-hours",
    icon: Clock,
    title: "Horários mais ociosos da semana",
    prompt:
      "Analise meus dados reais e aponte os horários e dias mais ociosos da semana, sugerindo ações práticas para aumentar a ocupação.",
  },
  {
    id: "team-revenue",
    icon: Users,
    title: "Faturamento e ticket médio por profissional",
    prompt:
      "Faça uma análise do faturamento, volume de atendimentos e ticket médio por profissional com base nos dados disponíveis.",
  },
  {
    id: "monthly-revenue",
    icon: TrendingUp,
    title: "Comparativo de receita mensal",
    prompt:
      "Apresente um comparativo da receita mensal, destacando tendências, comandas abertas e pontos de atenção no caixa.",
  },
] as const;

export function CopilotoClient() {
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
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    return assistantMessagesByCompany.get(companyId) ?? [];
  });
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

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

  // Aba Analisar: resultados inline via POST /v1/ai/copilot/chat
  const [analyzeState, setAnalyzeState] = useState<
    Record<string, AnalyzeCardState>
  >({});

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const inConversation = messages.length > 0;

  // Sincroniza query ?tab=create ao navegar a partir da página Inteligência
  useEffect(() => {
    if (
      initialTabParam === "ask" ||
      initialTabParam === "create" ||
      initialTabParam === "analyze"
    ) {
      setActiveTab(initialTabParam);
    }
  }, [initialTabParam]);

  // Preserva histórico em memória ao trocar de página
  useEffect(() => {
    assistantMessagesByCompany.set(companyId, messages);
  }, [companyId, messages]);

  // Auto-ajuste de altura do textarea (2 até 8 linhas)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 192)}px`;
  }, [input, inConversation]);

  // Auto-scroll somente se o usuário não rolou para cima
  useEffect(() => {
    if (!inConversation || userScrolledUp) return;
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming, inConversation, userScrolledUp]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const loadInsights = useCallback(async (silent = false) => {
    if (!silent) setLoadingInsights(true);
    setInsightsError(null);
    try {
      const res = await intelligenceApi.listInsights({
        status: "PENDING",
        limit: 50,
      });
      setInsights(res.insights);
    } catch (error) {
      setInsightsError(
        error instanceof ApiError
          ? error.message
          : "Não foi possível carregar as oportunidades pendentes.",
      );
    } finally {
      if (!silent) setLoadingInsights(false);
    }
  }, []);

  useEffect(() => {
    void loadInsights(false);
  }, [loadInsights]);

  const moduleCounts = useMemo(() => {
    const counts: Partial<Record<ProactiveInsightModule, number>> = {};
    for (const item of insights) {
      counts[item.module] = (counts[item.module] ?? 0) + 1;
    }
    return counts;
  }, [insights]);

  const availableModules = useMemo(() => {
    return (Object.keys(MODULE_LABELS) as ProactiveInsightModule[]).filter(
      (mod) => (moduleCounts[mod] ?? 0) > 0,
    );
  }, [moduleCounts]);

  const filteredInsights = useMemo(() => {
    if (moduleFilter === "ALL") return insights;
    return insights.filter((item) => item.module === moduleFilter);
  }, [insights, moduleFilter]);

  function handleMessagesScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setUserScrolledUp(distanceFromBottom > 64);
  }

  function scrollToBottom() {
    setUserScrolledUp(false);
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  async function handleSendPrompt(promptText?: string, replaceBotMsgId?: string) {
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
            ? { ...item, text: "", promptForRegenerate: q }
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
      });

      if (!receivedAnyChunk) {
        setMessages((prev) =>
          prev.map((item) =>
            item.id === botMsgId && !item.text
              ? {
                  ...item,
                  text: `Não recebi conteúdo do ${NAV_LABELS.assistant} agora. Tente reformular sua pergunta.`,
                }
              : item,
          ),
        );
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const errMsg =
        error instanceof ApiError && error.status === 402
          ? "Você atingiu a cota mensal de atendimentos IA do seu plano. Acesse Configurações para fazer upgrade."
          : `Não consegui consultar o ${NAV_LABELS.assistant} agora. Tente novamente em alguns instantes.`;
      setChatError(errMsg);
      setLastFailedPrompt(q);
      setMessages((prev) =>
        prev.filter((item) => !(item.id === botMsgId && !item.text)),
      );
    } finally {
      setStreaming(false);
    }
  }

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
      toast.success("Resposta copiada.");
      setTimeout(() => setCopiedMsgId(null), 2000);
    } catch {
      toast.error("Não foi possível copiar a resposta.");
    }
  }

  async function handleRefreshInsights() {
    if (refreshingInsights) return;
    setRefreshingInsights(true);
    try {
      const res = await intelligenceApi.refreshInsights();
      toast.success(
        res.createdCount > 0
          ? `Radar atualizado: ${res.createdCount} nova(s) oportunidade(s) encontrada(s).`
          : "Radar atualizado: nenhuma nova oportunidade pendente no momento.",
      );
      await loadInsights(true);
      notifyIntelligenceInsightsUpdated();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível atualizar o radar de oportunidades.",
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
      toast.success("Oportunidade dispensada.");
      if (activeInsight?.id === insight.id) {
        setActiveInsight(null);
      }
      await loadInsights(true);
      notifyIntelligenceInsightsUpdated();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Não foi possível dispensar esta oportunidade.",
      );
    } finally {
      setDismissingId(null);
    }
  }

  async function handleRunAnalysis(cardId: string, prompt: string) {
    if (analyzeState[cardId]?.loading) return;
    setAnalyzeState((prev) => ({
      ...prev,
      [cardId]: {
        loading: true,
        reply: prev[cardId]?.reply ?? null,
        error: null,
      },
    }));
    try {
      const res = await aiCopilotApi.chat(prompt);
      setAnalyzeState((prev) => ({
        ...prev,
        [cardId]: {
          loading: false,
          reply: res.reply?.trim() ?? "",
          error: null,
        },
      }));
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 402
          ? "Cota mensal de IA excedida (HTTP 402). Faça upgrade em Configurações."
          : error instanceof ApiError
            ? error.message
            : "Não foi possível gerar a análise agora. Tente novamente.";
      setAnalyzeState((prev) => ({
        ...prev,
        [cardId]: { loading: false, reply: null, error: message },
      }));
    }
  }

  const tabs: Array<{ id: CopilotTab; label: string; icon: typeof BookOpen; count?: number }> = [
    { id: "ask", label: "Perguntar", icon: BookOpen },
    { id: "create", label: "Criar", icon: Lightbulb, count: insights.length },
    { id: "analyze", label: "Analisar", icon: BarChart3 },
  ];

  const canSend = input.trim().length > 0 && !streaming;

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
            aria-label={`Escreva sua pergunta para o ${NAV_LABELS.assistant}`}
            placeholder={`Pergunte algo sobre ${companyName}…`}
            className="max-h-48 min-h-12 w-full resize-none bg-transparent text-[15px] leading-6 text-ink placeholder:text-ink-muted outline-none focus:outline-none focus-visible:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
              <Database className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Dados da empresa</span>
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
                  aria-label="Parar resposta"
                  title="Parar"
                  className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border-strong bg-subtle text-ink transition-[background-color,transform] duration-150 hover:bg-canvas active:scale-[0.97]"
                >
                  <Square className="size-4 fill-current" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="Enviar pergunta"
                  title="Enviar"
                  className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-accent text-accent-ink transition-[background-color,color,transform] duration-150 hover:bg-accent-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:bg-subtle disabled:text-ink-muted disabled:hover:bg-subtle"
                >
                  <ArrowUp className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </form>

        <p className="mt-2 text-center text-xs text-ink-muted opacity-0 transition-opacity duration-150 group-focus-within:opacity-100">
          Enter envia · Shift+Enter quebra linha
        </p>
      </div>
    );
  }

  function renderCreateSection() {
    return (
      <section aria-label="Oportunidades para criar" className="w-full space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Oportunidades sugeridas
            </h2>
            <p className="text-xs text-ink-secondary">
              Revise cada oportunidade com o {NAV_LABELS.assistant} antes de enviar mensagens ou aplicar mudanças.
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
            <span>Atualizar oportunidades</span>
          </Button>
        </div>

        {/* Chips de filtro por módulo com contagem */}
        {insights.length > 0 && (
          <div
            role="group"
            aria-label="Filtrar oportunidades por módulo"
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
              Todos ({insights.length})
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
                  {MODULE_LABELS[mod]} ({moduleCounts[mod] ?? 0})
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
              Tentar de novo
            </Button>
          </div>
        )}

        {loadingInsights ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-ink-muted">
            <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
            <span>Buscando oportunidades…</span>
          </div>
        ) : filteredInsights.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-subtle bg-surface/60 px-5 py-10 text-center">
            <p className="text-sm font-semibold text-ink">
              Nenhuma oportunidade pendente neste filtro
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Clique em &quot;Atualizar oportunidades&quot; para buscar novas sugestões com base nos dados reais.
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
                        label={MODULE_LABELS[insight.module] ?? insight.module}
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
                      {isDismissing ? "Dispensando…" : "Dispensar"}
                    </button>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActiveInsight(insight)}
                      className="min-h-11 cursor-pointer gap-1.5 text-xs font-semibold sm:min-h-9"
                    >
                      <MessageSquareText className="size-3.5 text-accent" aria-hidden="true" />
                      <span>Criar com o {NAV_LABELS.assistant}</span>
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
    return (
      <section
        data-motion="stagger"
        aria-label="Análises rápidas"
        className="flex w-full flex-col gap-2"
      >
        {ANALYZE_CARDS.map((card) => {
          const Icon = card.icon;
          const state = analyzeState[card.id];
          return (
            <div key={card.id} className="w-full space-y-2">
              <button
                type="button"
                disabled={state?.loading}
                onClick={() => void handleRunAnalysis(card.id, card.prompt)}
                className="copilot-row-hover group/row flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-4 text-left shadow-xs active:scale-[0.99] disabled:cursor-wait disabled:opacity-75 sm:min-h-12"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon
                    className="size-[18px] shrink-0 text-ink-secondary"
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-medium text-ink">
                    {card.title}
                  </span>
                </span>
                {state?.loading ? (
                  <Loader2
                    className="size-4 shrink-0 animate-spin text-accent"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowRight
                    className="size-4 shrink-0 text-ink-muted transition-[transform,color] duration-150 group-hover/row:translate-x-0.5 group-hover/row:text-accent"
                    aria-hidden="true"
                  />
                )}
              </button>

              {state?.error && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-xs text-ink shadow-xs"
                >
                  <span className="flex items-center gap-2">
                    <AlertCircle
                      className="size-4 shrink-0 text-[var(--status-danger)]"
                      aria-hidden="true"
                    />
                    <span>{state.error}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleRunAnalysis(card.id, card.prompt)}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 font-semibold text-ink hover:underline"
                  >
                    <RotateCcw className="size-3.5 text-accent" aria-hidden="true" />
                    <span>Tentar de novo</span>
                  </button>
                </div>
              )}

              {state?.reply !== undefined &&
                state.reply !== null &&
                !state.loading && (
                  <div className="rounded-xl border border-border-subtle bg-surface p-4 shadow-xs">
                    {state.reply ? (
                      <SafeMarkdown
                        content={state.reply}
                        className="text-[15px] leading-[1.6]"
                      />
                    ) : (
                      <p className="text-xs text-ink-muted">
                        Sem dados suficientes para este período.
                      </p>
                    )}
                  </div>
                )}
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 px-0.5 sm:px-0">
      {/* ESTADO VAZIO (centralizado vertical e horizontalmente, bloco único de até 720px) */}
      {!inConversation ? (
        <div
          className={`mx-auto flex w-full max-w-[720px] flex-col items-center gap-6 ${
            activeTab === "create"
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
              Olá! Como posso ajudar{" "}
              <span className="font-normal">{companyName}</span> hoje?
            </h1>

            <p className="mx-auto max-w-xl text-[15px] leading-snug text-ink-secondary">
              Pergunte, crie ações a partir de oportunidades ou analise o negócio.
            </p>
          </header>

          {renderComposer()}

          {/* Segmented control centralizado (40px de altura) */}
          <div
            role="tablist"
            aria-label={`Modos do ${NAV_LABELS.assistant}`}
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
                  onClick={() => setActiveTab(tab.id)}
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

          {/* Aba Perguntar: 3 linhas compactas com largura do composer */}
          {activeTab === "ask" && (
            <section
              data-motion="stagger"
              aria-label="Sugestões para começar"
              className="flex w-full flex-col gap-2"
            >
              {ASK_SHORTCUTS.map((item) => {
                const Icon = item.icon;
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

          {/* Aba Criar */}
          {activeTab === "create" && renderCreateSection()}

          {/* Aba Analisar: mesmo padrão de linhas compactas */}
          {activeTab === "analyze" && renderAnalyzeSection()}
        </div>
      ) : (
        /* MODO CONVERSA (coluna 740px, cabeçalho fino sticky, mensagens com respiro de 24px e composer fixo na base) */
        <section
          aria-label={`Conversa com o ${NAV_LABELS.assistant}`}
          className="mx-auto flex min-h-[calc(100dvh-10rem)] w-full max-w-[740px] flex-col lg:min-h-[calc(100dvh-8rem)]"
        >
          {/* Cabeçalho fino e sticky sem faixa colorida */}
          <header className="sticky top-14 z-20 flex items-center justify-between gap-3 border-b border-border-subtle bg-canvas/90 py-2.5 backdrop-blur-md">
            <h1 className="text-sm font-semibold text-ink">
              {NAV_LABELS.assistant}
            </h1>

            <button
              type="button"
              onClick={handleClearConversation}
              onBlur={() => setConfirmClear(false)}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink shadow-xs transition-[background-color,border-color,transform] duration-150 hover:border-border-strong hover:bg-subtle active:scale-[0.97] sm:min-h-9"
            >
              <SquarePen className="size-3.5 text-accent" aria-hidden="true" />
              <span>{confirmClear ? "Confirmar?" : "Nova conversa"}</span>
            </button>
          </header>

          {/* Mensagens ou painel da aba selecionada */}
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
                            {NAV_LABELS.assistant}
                          </p>
                          {!msg.text && (
                            <span
                              className="inline-flex items-center gap-1"
                              aria-label="Digitando"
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

                        {msg.text && !streaming && (
                          <div className="flex items-center gap-1 pt-0.5 opacity-100 transition-opacity duration-150 sm:opacity-0 sm:group-hover/msg:opacity-100 sm:group-focus-within/msg:opacity-100">
                            <button
                              type="button"
                              onClick={() => void handleCopyMessage(msg)}
                              aria-label={
                                copiedMsgId === msg.id ? "Copiado" : "Copiar"
                              }
                              title={
                                copiedMsgId === msg.id ? "Copiado" : "Copiar"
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
                                aria-label="Gerar novamente"
                                title="Gerar novamente"
                                className="grid size-11 cursor-pointer place-items-center rounded-lg text-ink-secondary transition-[background-color,color,transform] duration-150 hover:bg-subtle hover:text-ink active:scale-[0.95] sm:size-8"
                              >
                                <RotateCcw
                                  className="size-4"
                                  aria-hidden="true"
                                />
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
                <ArrowDown
                  className="size-3.5 text-accent"
                  aria-hidden="true"
                />
                <span>Ir para o fim</span>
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
                  <span>Tentar de novo</span>
                </button>
              )}
            </div>
          )}

          {/* Composer sticky na base com gradiente de fade de 24px e safe-area */}
          <div className="sticky bottom-0 z-20 mt-auto pb-[max(0.25rem,env(safe-area-inset-bottom))]">
            <div
              aria-hidden="true"
              className="pointer-events-none h-6 bg-gradient-to-t from-canvas to-transparent"
            />
            <div className="space-y-2 bg-canvas">
              {!streaming && (
                <div
                  role="tablist"
                  aria-label={`Modos do ${NAV_LABELS.assistant}`}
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
                        onClick={() => setActiveTab(tab.id)}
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

      {/* Drawer lateral de criação assistida */}
      {activeInsight && (
        <InsightAssistDrawer
          insight={activeInsight}
          moduleLabel={
            MODULE_LABELS[activeInsight.module] ?? activeInsight.module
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
