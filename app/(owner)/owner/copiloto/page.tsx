"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { MOTION, useReveal } from "@/lib/motion";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { StatusBadge, StatusDot } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import {
  intelligenceApi,
  notifyIntelligenceInsightsUpdated,
  type ProactiveInsightItem,
  type ProactiveInsightModule,
} from "@/lib/intelligence-api";
import {
  aiCopilotApi,
  type CopilotHistoryMessage,
} from "@/lib/whatsapp-intelligence";

type CopilotTab = "ask" | "create" | "analyze";

interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  text: string;
}

interface AnalyzeCardState {
  loading: boolean;
  reply: string | null;
  error: string | null;
}

// Estado em memória por empresa para preservar o histórico do Copiloto ao navegar entre telas sem usar localStorage.
const copilotSessionMessagesByCompany = new Map<string, ChatMessage[]>();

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
    description: "Passo a passo para lançar horários, definir profissional e evitar conflitos na agenda.",
    prompt: "Como faço para criar um novo agendamento, confirmar o horário e gerenciar bloqueios na Agenda?",
  },
  {
    id: "register-payment",
    title: "Registrar pagamento e fechar comanda",
    description: "Entenda como lançar recebimentos, controlar saldos em aberto e emitir recibo.",
    prompt: "Como registrar pagamentos, fechar uma comanda e acompanhar saldos em aberto no módulo Financeiro?",
  },
  {
    id: "setup-club",
    title: "Configurar Clube VIP e recorrência",
    description: "Crie planos de assinatura, vincule clientes e acompanhe renovações mensais.",
    prompt: "Como configurar planos do Clube VIP, inscrever clientes e acompanhar renovações recorrentes?",
  },
] as const;

const ANALYZE_CARDS = [
  {
    id: "idle-hours",
    title: "Horários mais ociosos da semana",
    description: "Identifica janelas com menor ocupação para planejar ações de preenchimento.",
    prompt:
      "Analise meus dados reais e aponte os horários e dias mais ociosos da semana, sugerindo ações práticas para aumentar a ocupação.",
  },
  {
    id: "team-revenue",
    title: "Faturamento e ticket médio por profissional",
    description: "Resume desempenho da equipe e oportunidades de equilíbrio de agenda.",
    prompt:
      "Faça uma análise do faturamento, volume de atendimentos e ticket médio por profissional com base nos dados disponíveis.",
  },
  {
    id: "monthly-revenue",
    title: "Comparativo de receita mensal",
    description: "Avalia evolução do faturamento, comandas abertas e principais alavancas do mês.",
    prompt:
      "Apresente um comparativo da receita mensal, destacando tendências, comandas abertas e pontos de atenção no caixa.",
  },
] as const;

function firstNameOf(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  if (!trimmed) return "Proprietário";
  return trimmed.split(/\s+/)[0] ?? "Proprietário";
}

/**
 * Extrai contagem real de clientes impactados e texto de mensagem do actionPayload,
 * somente quando esses campos existem no payload devolvido pelo backend.
 */
function extractInsightPreview(insight: ProactiveInsightItem): {
  clientsCount: number | null;
  draftMessage: string | null;
} {
  const payload = insight.actionPayload ?? {};
  let clientsCount: number | null = null;

  for (const key of ["recipientsCount", "targetCount", "clientsCount", "affectedClientsCount"]) {
    const val = payload[key];
    if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
      clientsCount = val;
      break;
    }
  }
  if (clientsCount === null) {
    for (const key of ["recipients", "clients", "targets"]) {
      const val = payload[key];
      if (Array.isArray(val)) {
        clientsCount = val.length;
        break;
      }
    }
  }

  let draftMessage: string | null = null;
  for (const key of ["draftMessage", "message", "suggestedMessage", "template"]) {
    const val = payload[key];
    if (typeof val === "string" && val.trim().length > 0) {
      draftMessage = val.trim();
      break;
    }
  }

  return { clientsCount, draftMessage };
}

export default function OwnerCopilotPage() {
  const { session } = useSession();
  const companyId = session.company.id;
  const userName = firstNameOf(session.name);

  const [activeTab, setActiveTab] = useState<CopilotTab>("ask");
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    return copilotSessionMessagesByCompany.get(companyId) ?? [];
  });
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Aba Criar: Radar proativo (/v1/intelligence/insights)
  const [insights, setInsights] = useState<ProactiveInsightItem[]>([]);
  const [loadingInsights, setLoadingInsights] = useState(true);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [refreshingInsights, setRefreshingInsights] = useState(false);
  const [dismissingId, setDismissingId] = useState<string | null>(null);

  // Modal Revisar & Executar
  const [reviewTarget, setReviewTarget] = useState<ProactiveInsightItem | null>(null);
  const [overrideMessage, setOverrideMessage] = useState("");
  const [executing, setExecuting] = useState(false);
  const [executeError, setExecuteError] = useState<string | null>(null);

  // Aba Analisar: resultados inline via POST /v1/ai/copilot/chat
  const [analyzeState, setAnalyzeState] = useState<Record<string, AnalyzeCardState>>({});

  const endRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const chatSectionRef = useRef<HTMLElement | null>(null);
  const composerRef = useRef<HTMLFormElement | null>(null);
  const messagesListRef = useRef<HTMLDivElement | null>(null);
  const insightsGridRef = useRef<HTMLDivElement | null>(null);
  const wasInConversationRef = useRef(messages.length > 0);
  const animatedMsgIdsRef = useRef<Set<string>>(new Set(messages.map((m) => m.id)));

  const inConversation = messages.length > 0;

  // Revela os primeiros 8 cards de oportunidade uma única vez na primeira exibição da aba Criar
  useReveal(insightsGridRef, {
    ready: activeTab === "create" && !loadingInsights && insights.length > 0,
    y: 8,
    stagger: 0.04,
    maxItems: 8,
  });

  // Transição vazio -> conversa: composer desce suavemente quando a primeira mensagem entra
  useGSAP(
    () => {
      const enteredConversation = inConversation && !wasInConversationRef.current;
      wasInConversationRef.current = inConversation;
      if (!enteredConversation || !composerRef.current) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(composerRef.current, {
          y: -14,
          opacity: 0.85,
          duration: MOTION.duration.emptyToChat,
          ease: MOTION.ease.out,
          clearProps: "opacity,transform",
        });
      });
    },
    { scope: chatSectionRef, dependencies: [inConversation] },
  );

  // Anima apenas mensagens recém-adicionadas (fade + 6px), sem reanimar histórico existente
  useGSAP(
    () => {
      if (!messagesListRef.current || messages.length === 0) return;
      const freshNodes: HTMLElement[] = [];
      for (const msg of messages) {
        if (animatedMsgIdsRef.current.has(msg.id)) continue;
        animatedMsgIdsRef.current.add(msg.id);
        const node = messagesListRef.current.querySelector<HTMLElement>(
          `[data-chat-msg-id="${msg.id}"]`,
        );
        if (node) freshNodes.push(node);
      }
      if (freshNodes.length === 0) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(freshNodes, {
          opacity: 0,
          y: 6,
          duration: MOTION.duration.messageIn,
          stagger: 0.05,
          ease: MOTION.ease.out,
          clearProps: "opacity,transform",
        });
      });
    },
    { scope: messagesListRef, dependencies: [messages.length] },
  );

  // Fecha modal de revisão via Escape inclusive durante a abertura
  useEffect(() => {
    if (!reviewTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !executing) setReviewTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reviewTarget, executing]);

  // Mantém histórico em memória sincronizado com a empresa atual ao navegar
  useEffect(() => {
    copilotSessionMessagesByCompany.set(companyId, messages);
  }, [companyId, messages]);

  useEffect(() => {
    if (messages.length > 0) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, streaming]);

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

  async function handleSendPrompt(promptText?: string) {
    const q = (promptText ?? input).trim();
    if (!q || streaming) return;

    setChatError(null);
    const historyPayload: CopilotHistoryMessage[] = messages
      .slice(-10)
      .filter((item) => item.text.trim().length > 0)
      .map((item) => ({
        role: item.sender === "user" ? "user" : "assistant",
        content: item.text,
      }));

    const userMsgId = `u-${Date.now()}`;
    const botMsgId = `b-${Date.now() + 1}`;
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, sender: "user", text: q },
      { id: botMsgId, sender: "bot", text: "" },
    ]);
    setInput("");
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
                  text: "Não recebi conteúdo do Copiloto agora. Tente reformular sua pergunta.",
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
          : "Não consegui consultar o Copiloto agora. Tente novamente em alguns instantes.";
      setChatError(errMsg);
      setMessages((prev) =>
        prev.filter((item) => !(item.id === botMsgId && !item.text)),
      );
    } finally {
      setStreaming(false);
    }
  }

  function handleClearConversation() {
    abortRef.current?.abort();
    setStreaming(false);
    setChatError(null);
    setMessages([]);
    copilotSessionMessagesByCompany.set(companyId, []);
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

  function openReviewModal(insight: ProactiveInsightItem) {
    const preview = extractInsightPreview(insight);
    setReviewTarget(insight);
    setOverrideMessage(preview.draftMessage ?? "");
    setExecuteError(null);
  }

  async function handleConfirmExecute() {
    if (!reviewTarget || executing) return;
    setExecuting(true);
    setExecuteError(null);
    try {
      const trimmedOverride =
        reviewTarget.type === "UNHAPPY_CLIENT_RESCUE" && overrideMessage.trim()
          ? overrideMessage.trim()
          : undefined;
      const res = await intelligenceApi.executeInsight(
        reviewTarget.id,
        trimmedOverride,
      );
      toast.success(
        res.dispatchedMessagesCount > 0
          ? `Ação executada! ${res.dispatchedMessagesCount} mensagem(ns) enviada(s) via WhatsApp.`
          : "Oportunidade executada com sucesso.",
      );
      setReviewTarget(null);
      await loadInsights(true);
      notifyIntelligenceInsightsUpdated();
    } catch (error) {
      if (error instanceof ApiError && error.status === 402) {
        setExecuteError(
          "Cota mensal do plano excedida (HTTP 402). Faça upgrade em Configurações para liberar novos disparos automáticos.",
        );
      } else {
        setExecuteError(
          error instanceof ApiError
            ? error.message
            : "Não foi possível executar esta ação agora. Tente novamente.",
        );
      }
    } finally {
      setExecuting(false);
    }
  }

  async function handleDismissInsight(insight: ProactiveInsightItem) {
    if (dismissingId) return;
    setDismissingId(insight.id);
    try {
      await intelligenceApi.dismissInsight(insight.id);
      toast.success("Oportunidade dispensada.");
      if (reviewTarget?.id === insight.id) {
        setReviewTarget(null);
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
      [cardId]: { loading: true, reply: prev[cardId]?.reply ?? null, error: null },
    }));
    try {
      const res = await aiCopilotApi.chat(prompt);
      const replyText = res.reply?.trim() ?? "";
      setAnalyzeState((prev) => ({
        ...prev,
        [cardId]: {
          loading: false,
          reply: replyText,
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

  const reviewPreview = reviewTarget ? extractInsightPreview(reviewTarget) : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Cabeçalho centralizado: recolhe suavemente ao entrar no modo conversa */}
      <div
        className="motion-accordion"
        data-open={!inConversation}
        aria-hidden={inConversation}
      >
        <div>
          <header className="space-y-2 pb-1 text-center">
            <div className="inline-flex items-center justify-center">
              <StatusBadge tone="accent" label="Copiloto IA de Gestão" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Olá, {userName}. Como posso ajudar hoje?
            </h1>
            <p className="mx-auto max-w-xl text-sm text-ink-secondary">
              Tire dúvidas sobre o sistema, revise ações sugeridas pelo radar ou solicite análises do seu negócio em um só lugar.
            </p>
          </header>
        </div>
      </div>

      {/* Input principal de prompt + conversa em streaming */}
      <section
        ref={chatSectionRef}
        aria-label="Chat com o Copiloto IA"
        className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs space-y-4 sm:p-5"
      >
        {inConversation && (
          <div
            ref={messagesListRef}
            className="max-h-[46vh] space-y-3 overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-canvas/40 p-3.5 text-xs"
            aria-live="polite"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                data-chat-msg-id={msg.id}
                className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-accent text-accent-ink font-medium"
                      : "border border-border-subtle border-l-[3px] border-l-accent bg-surface text-ink"
                  }`}
                >
                  {msg.sender === "bot" && (
                    <span className="mb-1 block text-xs font-semibold text-ink-muted">
                      Resposta do Copiloto
                    </span>
                  )}
                  {msg.text || (
                    <span className="inline-flex items-center gap-2 text-ink-muted">
                      <span>Digitando</span>
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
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
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        )}

        <form
          ref={composerRef}
          onSubmit={(event) => {
            event.preventDefault();
            void handleSendPrompt();
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={streaming}
            aria-label="Escreva sua pergunta para o Copiloto IA"
            placeholder="Pergunte sobre agenda, faturamento, clientes ou como usar um recurso..."
            className="min-h-11 flex-1 rounded-xl border border-border-strong bg-canvas/50 px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:text-sm"
          />
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              disabled={streaming || !input.trim()}
              className="min-h-11 flex-1 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover sm:flex-none"
            >
              {streaming ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-4" aria-hidden="true" />
              )}
              <span>{streaming ? "Respondendo…" : "Enviar"}</span>
            </Button>
            {inConversation && (
              <Button
                type="button"
                variant="outline"
                onClick={handleClearConversation}
                aria-label="Limpar conversa"
                title="Limpar conversa"
                className="min-h-11 min-w-11 cursor-pointer rounded-xl border-border-subtle px-2.5 text-ink-secondary hover:text-ink"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </form>

        {chatError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-border-subtle border-l-[3px] border-l-[var(--status-danger)] bg-subtle/60 p-3 text-xs text-ink"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-[var(--status-danger)]" aria-hidden="true" />
            <span>{chatError}</span>
          </div>
        )}
      </section>

      {/* Navegação das 3 abas */}
      <div className="flex justify-center">
        <div
          role="tablist"
          aria-label="Modos do Copiloto IA"
          className="inline-grid w-full max-w-md grid-cols-3 gap-1 rounded-xl border border-border-subtle bg-surface p-1 shadow-xs"
        >
          {(
            [
              { id: "ask", label: "Perguntar", icon: BookOpen },
              { id: "create", label: `Criar (${insights.length})`, icon: Wand2 },
              { id: "analyze", label: "Analisar", icon: BarChart3 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:min-h-9 ${
                  selected
                    ? "bg-accent text-accent-ink shadow-xs"
                    : "text-ink-secondary hover:bg-subtle hover:text-ink"
                }`}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ABA 1: PERGUNTAR */}
      {activeTab === "ask" && (
        <section key="tab-ask" aria-label="Atalhos de como usar" className="motion-tab-fade grid gap-3 md:grid-cols-3">
          {ASK_SHORTCUTS.map((card) => (
            <button
              key={card.id}
              type="button"
              disabled={streaming}
              onClick={() => void handleSendPrompt(card.prompt)}
              className="group flex min-h-28 flex-col justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-left shadow-xs transition-colors hover:border-accent cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            >
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-ink">{card.title}</p>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {card.description}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                <span>Enviar pergunta</span>
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}
        </section>
      )}

      {/* ABA 2: CRIAR (Radar de oportunidades /v1/intelligence/insights) */}
      {activeTab === "create" && (
        <section key="tab-create" aria-label="Oportunidades sugeridas" className="motion-tab-fade space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Oportunidades prontas para revisão
              </h2>
              <p className="text-xs text-ink-muted">
                Sugestões geradas pelo radar proativo da empresa. Nenhuma ação é executada sem sua confirmação.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={refreshingInsights}
              onClick={() => void handleRefreshInsights()}
              className="min-h-11 cursor-pointer rounded-xl border-border-subtle bg-surface text-xs font-semibold text-ink sm:min-h-9"
            >
              {refreshingInsights ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-4" aria-hidden="true" />
              )}
              <span>{refreshingInsights ? "Atualizando…" : "Atualizar radar"}</span>
            </Button>
          </div>

          {loadingInsights ? (
            <div className="grid gap-3 md:grid-cols-2" aria-busy="true">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-40 animate-pulse rounded-2xl border border-border-subtle bg-surface"
                />
              ))}
            </div>
          ) : insightsError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle border-l-[3px] border-l-[var(--status-danger)] bg-surface p-4 text-xs text-ink"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0 text-[var(--status-danger)]" aria-hidden="true" />
                {insightsError}
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={() => void loadInsights(false)}
                className="min-h-11 cursor-pointer rounded-lg text-xs sm:min-h-9"
              >
                Tentar novamente
              </Button>
            </div>
          ) : insights.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border-subtle bg-surface p-8 text-center space-y-2">
              <CheckCircle2 className="mx-auto size-7 text-[var(--status-success)]" aria-hidden="true" />
              <p className="text-sm font-semibold text-ink">
                Nenhuma oportunidade pendente agora
              </p>
              <p className="text-xs text-ink-muted">
                Clique em &ldquo;Atualizar radar&rdquo; para executar uma nova varredura nos dados da empresa.
              </p>
            </div>
          ) : (
            <div ref={insightsGridRef} className="grid gap-3 md:grid-cols-2">
              {insights.map((card) => {
                const preview = extractInsightPreview(card);
                const isDismissing = dismissingId === card.id;
                return (
                  <article
                    key={card.id}
                    data-motion-reveal
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge
                          tone="accent"
                          label={MODULE_LABELS[card.module] ?? card.module}
                        />
                        {card.impactLabel && (
                          <StatusDot tone="success" label={card.impactLabel} />
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-ink">
                        {card.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-ink-secondary">
                        {card.description}
                      </p>
                      {preview.clientsCount !== null && (
                        <p className="text-xs font-medium text-ink-muted tabular-nums">
                          Clientes impactados: {preview.clientsCount}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
                      <Button
                        type="button"
                        onClick={() => openReviewModal(card)}
                        className="min-h-11 flex-1 cursor-pointer rounded-xl bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover sm:min-h-9"
                      >
                        <Sparkles className="size-3.5" aria-hidden="true" />
                        <span>Revisar &amp; Executar</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isDismissing}
                        onClick={() => void handleDismissInsight(card)}
                        className="min-h-11 cursor-pointer rounded-xl border-border-subtle text-xs font-semibold text-ink-secondary hover:text-ink sm:min-h-9"
                      >
                        {isDismissing ? (
                          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                        ) : null}
                        <span>Dispensar</span>
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ABA 3: ANALISAR (POST /v1/ai/copilot/chat inline) */}
      {activeTab === "analyze" && (
        <section key="tab-analyze" aria-label="Análises sob demanda" className="motion-tab-fade grid gap-4">
          {ANALYZE_CARDS.map((card) => {
            const state = analyzeState[card.id];
            return (
              <article
                key={card.id}
                className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs space-y-3 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-ink">{card.title}</h3>
                    <p className="text-xs text-ink-secondary">{card.description}</p>
                  </div>
                  <Button
                    type="button"
                    disabled={Boolean(state?.loading)}
                    onClick={() => void handleRunAnalysis(card.id, card.prompt)}
                    className="min-h-11 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover sm:min-h-9"
                  >
                    {state?.loading ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <BarChart3 className="size-4" aria-hidden="true" />
                    )}
                    <span>
                      {state?.loading
                        ? "Analisando…"
                        : state?.reply
                          ? "Atualizar análise"
                          : "Gerar análise"}
                    </span>
                  </Button>
                </div>

                {state?.loading && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas/50 p-3 text-xs text-ink-muted"
                  >
                    <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
                    <span>Consultando o Copiloto IA…</span>
                  </div>
                )}

                {!state?.loading && state?.error && (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle border-l-[3px] border-l-[var(--status-danger)] bg-subtle/50 p-3 text-xs text-ink"
                  >
                    <span className="flex items-center gap-2">
                      <AlertCircle className="size-4 shrink-0 text-[var(--status-danger)]" aria-hidden="true" />
                      {state.error}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRunAnalysis(card.id, card.prompt)}
                      className="min-h-11 cursor-pointer font-semibold text-accent underline sm:min-h-0"
                    >
                      Tentar novamente
                    </button>
                  </div>
                )}

                {!state?.loading && !state?.error && state?.reply !== undefined && state.reply !== null && (
                  <div className="rounded-xl border border-border-subtle border-l-[3px] border-l-accent bg-canvas/50 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusDot tone="accent" label="Resposta do Copiloto" />
                      <span className="text-xs text-ink-muted">
                        Síntese assistida por IA · confira no Financeiro/Relatórios
                      </span>
                    </div>
                    {state.reply.length > 0 ? (
                      <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">
                        {state.reply}
                      </p>
                    ) : (
                      <p className="text-xs text-ink-muted">
                        O Copiloto não retornou dados suficientes para este período.
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Modal de Confirmação: Revisar & Executar */}
      {reviewTarget && reviewPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-insight-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="motion-overlay fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => {
              if (!executing) setReviewTarget(null);
            }}
          />
          <div className="motion-popover relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-border-subtle bg-surface p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <StatusBadge
                  tone="accent"
                  label={MODULE_LABELS[reviewTarget.module] ?? reviewTarget.module}
                />
                <h2 id="review-insight-title" className="text-base font-bold text-ink">
                  Revisar &amp; Executar ação
                </h2>
              </div>
              <button
                type="button"
                disabled={executing}
                onClick={() => setReviewTarget(null)}
                aria-label="Fechar modal"
                className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg text-ink-secondary hover:bg-subtle hover:text-ink disabled:opacity-50 sm:min-h-8 sm:min-w-8"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-border-subtle bg-canvas/50 p-3.5 text-xs">
              <p className="font-semibold text-ink">{reviewTarget.title}</p>
              <p className="leading-relaxed text-ink-secondary">
                {reviewTarget.description}
              </p>
              {reviewTarget.impactLabel && (
                <p className="font-medium text-ink">
                  Impacto estimado: {reviewTarget.impactLabel}
                </p>
              )}
              {reviewPreview.clientsCount !== null && (
                <p className="font-semibold text-ink tabular-nums">
                  Clientes atingidos: {reviewPreview.clientsCount}
                </p>
              )}
            </div>

            {reviewTarget.type === "UNHAPPY_CLIENT_RESCUE" ? (
              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-ink-secondary">
                  Mensagem a ser enviada (editável)
                </span>
                <textarea
                  rows={4}
                  value={overrideMessage}
                  onChange={(e) => setOverrideMessage(e.target.value)}
                  disabled={executing}
                  className="w-full rounded-xl border border-border-strong bg-canvas/50 p-3 text-xs text-ink focus:border-accent focus:outline-none"
                />
              </label>
            ) : reviewPreview.draftMessage ? (
              <div className="space-y-1 text-xs">
                <span className="font-semibold text-ink-secondary">
                  Texto da mensagem prevista
                </span>
                <p className="whitespace-pre-wrap rounded-xl border border-border-subtle bg-canvas/50 p-3 text-ink">
                  {reviewPreview.draftMessage}
                </p>
              </div>
            ) : null}

            {executeError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-border-subtle border-l-[3px] border-l-[var(--status-danger)] bg-subtle/60 p-3 text-xs text-ink"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-[var(--status-danger)]" aria-hidden="true" />
                <span>{executeError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={executing}
                onClick={() => setReviewTarget(null)}
                className="min-h-11 cursor-pointer rounded-xl text-xs font-semibold sm:min-h-9"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={executing}
                onClick={() => void handleConfirmExecute()}
                className="min-h-11 cursor-pointer rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60 sm:min-h-9"
              >
                {executing ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                )}
                <span>{executing ? "Executando…" : "Confirmar e Executar"}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
