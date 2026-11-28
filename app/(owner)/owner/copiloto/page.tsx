"use client";

import {
  Suspense,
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
  ArrowUp,
  BarChart3,
  BookOpen,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Wand2,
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
import { InsightAssistDrawer } from "./_components/insight-assist-drawer";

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
    title: "Criar e confirmar agendamento",
    description:
      "Passo a passo para lançar horários, definir profissional e evitar conflitos na agenda.",
    prompt:
      "Como faço para criar um novo agendamento, confirmar o horário e gerenciar bloqueios na Agenda?",
  },
  {
    id: "register-payment",
    title: "Registrar pagamento e fechar comanda",
    description:
      "Entenda como lançar recebimentos, controlar saldos em aberto e emitir recibo.",
    prompt:
      "Como registrar pagamentos, fechar uma comanda e acompanhar saldos em aberto no módulo Financeiro?",
  },
  {
    id: "setup-club",
    title: "Configurar Clube VIP e recorrência",
    description:
      "Crie planos de assinatura, vincule clientes e acompanhe renovações mensais.",
    prompt:
      "Como configurar planos do Clube VIP, inscrever clientes e acompanhar renovações recorrentes?",
  },
] as const;

const ANALYZE_CARDS = [
  {
    id: "idle-hours",
    title: "Horários mais ociosos da semana",
    description:
      "Identifica janelas com menor ocupação para planejar ações de preenchimento.",
    prompt:
      "Analise meus dados reais e aponte os horários e dias mais ociosos da semana, sugerindo ações práticas para aumentar a ocupação.",
  },
  {
    id: "team-revenue",
    title: "Faturamento e ticket médio por profissional",
    description:
      "Resume desempenho da equipe e oportunidades de equilíbrio de agenda.",
    prompt:
      "Faça uma análise do faturamento, volume de atendimentos e ticket médio por profissional com base nos dados disponíveis.",
  },
  {
    id: "monthly-revenue",
    title: "Comparativo de receita mensal",
    description:
      "Avalia evolução do faturamento, comandas abertas e principais alavancas do mês.",
    prompt:
      "Apresente um comparativo da receita mensal, destacando tendências, comandas abertas e pontos de atenção no caixa.",
  },
] as const;

function OwnerAssistantContent() {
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

  // Auto-ajuste de altura do textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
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
    { id: "create", label: "Criar", icon: Wand2, count: insights.length },
    { id: "analyze", label: "Analisar", icon: BarChart3 },
  ];

  const showCharCounter = input.length >= 1600;

  function renderComposer(compact: boolean) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSendPrompt();
        }}
        className={`rounded-2xl border border-border-subtle bg-surface transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 shadow-xs ${
          compact ? "p-2.5" : "p-3.5"
        }`}
      >
        <div className="flex items-end gap-2.5">
          <textarea
            ref={textareaRef}
            rows={compact ? 1 : 2}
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
            className="max-h-44 min-h-10 flex-1 resize-none bg-transparent px-1.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />

          {streaming ? (
            <button
              type="button"
              onClick={handleStopStreaming}
              aria-label="Parar resposta"
              title="Parar"
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border-strong bg-subtle text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Square className="size-4 fill-current" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Enviar pergunta"
              title="Enviar"
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-accent text-accent-ink transition-[opacity,transform] hover:bg-accent-hover active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowUp className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 px-1.5 text-xs text-ink-muted">
          <span>Enter envia · Shift+Enter quebra linha</span>
          <div className="flex items-center gap-3">
            {showCharCounter && (
              <span className="tabular-nums">
                {input.length}/{MAX_PROMPT_LENGTH}
              </span>
            )}
            {inConversation && (
              <button
                type="button"
                onClick={handleClearConversation}
                onBlur={() => setConfirmClear(false)}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-ink-secondary hover:text-ink"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>
                  {confirmClear ? "Confirmar limpeza" : "Limpar conversa"}
                </span>
              </button>
            )}
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6">
      {/* MODO VAZIO (quando não há mensagens na conversa e aba ativa é Perguntar, ou cabeçalho compacto nas demais abas) */}
      {!inConversation ? (
        <div className="mx-auto w-full max-w-[768px] space-y-6 pt-2 sm:pt-6">
          <header className="space-y-3 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl border border-border-subtle bg-surface text-accent shadow-xs">
              <Sparkles className="size-6" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Olá! Como posso ajudar {companyName} hoje?
            </h1>
            <p className="mx-auto max-w-xl text-sm text-ink-secondary">
              Converse com o {NAV_LABELS.assistant}, crie ações a partir de oportunidades reais ou gere análises do negócio.
            </p>
          </header>

          {renderComposer(false)}

          {/* Abas Perguntar / Criar / Analisar */}
          <div
            role="tablist"
            aria-label={`Modos do ${NAV_LABELS.assistant}`}
            className="flex items-center justify-center gap-1.5"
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
                  className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    selected
                      ? "border-border-strong bg-subtle text-ink shadow-xs"
                      : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle/60 hover:text-ink"
                  }`}
                >
                  <Icon
                    className={`size-4 ${selected ? "text-accent" : "text-ink-secondary"}`}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && tab.count > 0 && (
                    <span className="rounded-full border border-border-subtle bg-surface px-1.5 py-0.5 text-xs font-semibold text-ink-secondary tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* MODO CONVERSA (coluna centralizada ~768px com scroll próprio e composer sticky na base) */
        <section
          aria-label={`Conversa com o ${NAV_LABELS.assistant}`}
          className="mx-auto flex w-full max-w-[768px] flex-col gap-4"
        >
          <div className="relative">
            <div
              ref={scrollContainerRef}
              onScroll={handleMessagesScroll}
              aria-live="polite"
              className="max-h-[58dvh] min-h-[260px] space-y-5 overflow-y-auto overscroll-contain pr-1 pb-2"
            >
              {messages.map((msg) => {
                if (msg.sender === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[82%] rounded-2xl border border-border-subtle bg-subtle px-4 py-2.5 text-sm leading-relaxed text-ink shadow-xs">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl border border-border-subtle bg-surface text-accent">
                      <Sparkles className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <p className="text-xs font-semibold text-ink-secondary">
                        {NAV_LABELS.assistant}
                      </p>

                      {msg.text ? (
                        <SafeMarkdown content={msg.text} />
                      ) : (
                        <span className="inline-flex items-center gap-2 text-xs text-ink-muted">
                          <span>Digitando</span>
                          <span
                            className="inline-flex items-center gap-1"
                            aria-hidden="true"
                          >
                            <span className="motion-typing-dot size-1.5 rounded-full bg-accent" />
                            <span
                              className="motion-typing-dot size-1.5 rounded-full bg-accent"
                              style={{ animationDelay: "180ms" }}
                            />
                            <span
                              className="motion-typing-dot size-1.5 rounded-full bg-accent"
                              style={{ animationDelay: "360ms" }}
                            />
                          </span>
                        </span>
                      )}

                      {msg.text && !streaming && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(msg)}
                            className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
                          >
                            {copiedMsgId === msg.id ? (
                              <Check className="size-3.5 text-[var(--status-success)]" aria-hidden="true" />
                            ) : (
                              <Copy className="size-3.5" aria-hidden="true" />
                            )}
                            <span>{copiedMsgId === msg.id ? "Copiado" : "Copiar"}</span>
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
                              className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
                            >
                              <RotateCcw className="size-3.5" aria-hidden="true" />
                              <span>Gerar novamente</span>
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

            {userScrolledUp && (
              <button
                type="button"
                onClick={scrollToBottom}
                className="absolute bottom-2 left-1/2 -translate-x-1/2 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 text-xs font-semibold text-ink shadow-md transition-colors hover:bg-subtle"
              >
                <ArrowDown className="size-3.5 text-accent" aria-hidden="true" />
                <span>Ir para o fim</span>
              </button>
            )}
          </div>

          {chatError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-subtle/60 px-3.5 py-2.5 text-xs text-ink"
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
                  className="cursor-pointer font-semibold text-accent hover:underline"
                >
                  Tentar de novo
                </button>
              )}
            </div>
          )}

          {/* Composer sticky na base + chips compactos das abas */}
          <div className="sticky bottom-0 z-10 space-y-2 bg-canvas/95 pt-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm">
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
                    className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-border-strong bg-subtle text-ink"
                        : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle/60 hover:text-ink"
                    }`}
                  >
                    <Icon
                      className={`size-3.5 ${selected ? "text-accent" : "text-ink-secondary"}`}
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

            {renderComposer(true)}
          </div>
        </section>
      )}

      {/* CONTEÚDO DA ABA PERGUNTAR (atalhos rápidos quando ainda não há conversa) */}
      {activeTab === "ask" && !inConversation && (
        <section
          data-motion="stagger"
          aria-label="Sugestões para começar"
          className="mx-auto grid w-full max-w-[768px] gap-3 sm:grid-cols-3"
        >
          {ASK_SHORTCUTS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => void handleSendPrompt(card.prompt)}
              className="flex cursor-pointer flex-col justify-between rounded-xl border border-border-subtle bg-surface p-4 text-left transition-colors hover:border-border-strong hover:bg-subtle/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-ink">{card.title}</p>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {card.description}
                </p>
              </div>
              <span className="mt-3 text-xs font-semibold text-accent">
                Perguntar
              </span>
            </button>
          ))}
        </section>
      )}

      {/* CONTEÚDO DA ABA CRIAR (oportunidades com cards neutros, filtro por módulo e CTA outline) */}
      {activeTab === "create" && (
        <section aria-label="Oportunidades para criar" className="space-y-4">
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
              className="min-h-10 sm:min-h-9 shrink-0 cursor-pointer gap-1.5 text-xs font-semibold"
            >
              {refreshingInsights ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-3.5" aria-hidden="true" />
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
                className={`min-h-9 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors tabular-nums ${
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
                    className={`min-h-9 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors tabular-nums ${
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
              className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-4 text-xs text-ink"
            >
              <span>{insightsError}</span>
              <Button
                type="button"
                variant="outline"
                onClick={() => void loadInsights(false)}
                className="min-h-9 cursor-pointer text-xs font-semibold"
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
                        className="min-h-9 cursor-pointer rounded-lg px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink disabled:opacity-50"
                      >
                        {isDismissing ? "Dispensando…" : "Dispensar"}
                      </button>

                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setActiveInsight(insight)}
                        className="min-h-10 sm:min-h-9 cursor-pointer gap-1.5 text-xs font-semibold"
                      >
                        <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
                        <span>Criar com o {NAV_LABELS.assistant}</span>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* CONTEÚDO DA ABA ANALISAR */}
      {activeTab === "analyze" && (
        <section data-motion="stagger" aria-label="Análises rápidas" className="grid gap-4 md:grid-cols-3">
          {ANALYZE_CARDS.map((card) => {
            const state = analyzeState[card.id];
            return (
              <article
                key={card.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs"
              >
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-ink">{card.title}</h3>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {card.description}
                  </p>
                </div>

                {state?.loading && (
                  <div className="flex items-center gap-2 text-xs text-ink-muted">
                    <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
                    <span>Consultando o {NAV_LABELS.assistant}…</span>
                  </div>
                )}

                {state?.error && (
                  <div
                    role="alert"
                    className="space-y-1.5 rounded-xl border border-border-subtle bg-subtle/60 p-3 text-xs text-ink"
                  >
                    <p>{state.error}</p>
                    <button
                      type="button"
                      onClick={() => void handleRunAnalysis(card.id, card.prompt)}
                      className="cursor-pointer font-semibold text-accent hover:underline"
                    >
                      Tentar de novo
                    </button>
                  </div>
                )}

                {state?.reply !== undefined &&
                  state.reply !== null &&
                  !state.loading && (
                    <div className="rounded-xl border border-border-subtle bg-canvas/50 p-3.5">
                      {state.reply ? (
                        <SafeMarkdown content={state.reply} className="text-xs" />
                      ) : (
                        <p className="text-xs text-ink-muted">
                          Sem dados suficientes para este período.
                        </p>
                      )}
                    </div>
                  )}

                <Button
                  type="button"
                  variant="outline"
                  disabled={state?.loading}
                  onClick={() => void handleRunAnalysis(card.id, card.prompt)}
                  className="min-h-10 sm:min-h-9 w-full cursor-pointer text-xs font-semibold"
                >
                  {state?.reply ? "Atualizar análise" : "Gerar análise"}
                </Button>
              </article>
            );
          })}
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

export default function OwnerCopilotPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16 text-xs text-ink-muted">
          Carregando {NAV_LABELS.assistant}…
        </div>
      }
    >
      <OwnerAssistantContent />
    </Suspense>
  );
}
