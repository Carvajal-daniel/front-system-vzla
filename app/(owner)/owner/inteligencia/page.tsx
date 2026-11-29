"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  Clock,
  DollarSign,
  ExternalLink,
  Loader2,
  MessageSquare,
  RefreshCw,
  MessageSquareText,
  TrendingUp,
  UserCheck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import {
  intelligenceApi,
  type ProactiveInsightItem,
} from "@/lib/intelligence-api";
import { NAV_LABELS } from "@/lib/nav-labels";
import {
  whatsappIntelligenceApi,
  type IntelligenceConversationItem,
  type WhatsAppIntelligenceSummaryResponse,
} from "@/lib/whatsapp-intelligence";
import {
  marketingAttributionApi,
  type MarketingAttributionResponse,
} from "@/lib/marketing-attribution-api";
import { MarketingAttributionPanel } from "./_components/marketing-attribution-panel";

type PeriodDays = 7 | 30 | 90;
type LeadTemperatureFilter = "ALL" | "HOT" | "WARM";
type TimelineFilter =
  | "ALL"
  | "APPOINTMENTS"
  | "MESSAGES"
  | "TRANSFERRED"
  | "INSIGHTS";

interface TimelineEntry {
  id: string;
  category: Exclude<TimelineFilter, "ALL">;
  timestamp: string;
  description: string;
  result: string;
  href: string;
  linkLabel: string;
}

function formatBrl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

function formatMinutesSaved(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0 min";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} min`;
  return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatPhoneBr(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const local =
    digits.startsWith("55") && (digits.length === 12 || digits.length === 13)
      ? digits.slice(2)
      : digits;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return raw;
}

function formatRelativeHours(hours: number): string {
  if (!Number.isFinite(hours) || hours < 1) return "há menos de 1h";
  if (hours < 24) return `há ${Math.round(hours)}h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "há 1 dia" : `há ${days} dias`;
}

function formatTimeHm(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "--:--";
  return date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDayGroupLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Sem data";
  const now = new Date();
  const todayKey = now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === todayKey) return "Hoje";
  if (date.toDateString() === yesterday.toDateString()) return "Ontem";
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });
}

function getDayKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "0000-00-00";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function OwnerInteligenciaPage() {
  const [days, setDays] = useState<PeriodDays>(30);
  const [summary, setSummary] =
    useState<WhatsAppIntelligenceSummaryResponse | null>(null);
  const [marketingData, setMarketingData] =
    useState<MarketingAttributionResponse | null>(null);
  const [executedInsights, setExecutedInsights] = useState<
    ProactiveInsightItem[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [leadFilter, setLeadFilter] = useState<LeadTemperatureFilter>("ALL");
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>("ALL");

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const [summaryRes, executedRes, marketingRes] = await Promise.all([
          whatsappIntelligenceApi.getSummary(days).catch(() => null),
          intelligenceApi
            .listInsights({ status: "EXECUTED", limit: 30 })
            .catch(() => ({ insights: [], pendingCount: 0 })),
          marketingAttributionApi.getAttribution(days).catch(() => null),
        ]);
        setSummary(summaryRes);
        setExecutedInsights(executedRes.insights);
        setMarketingData(marketingRes);
      } catch (error) {
        toast.error(
          error instanceof ApiError
            ? error.message
            : "Não foi possível carregar os dados de Inteligência.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [days],
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  // Leads com alta chance de fechar: apenas quentes e mornos, ordenados por temperatura e score
  const highChanceLeads = useMemo(() => {
    const conversations = summary?.conversations ?? [];
    const eligible = conversations.filter(
      (item) =>
        item.leadTemperature === "HOT" || item.leadTemperature === "WARM",
    );
    const filtered =
      leadFilter === "ALL"
        ? eligible
        : eligible.filter((item) => item.leadTemperature === leadFilter);

    return [...filtered].sort((a, b) => {
      if (a.leadTemperature !== b.leadTemperature) {
        return a.leadTemperature === "HOT" ? -1 : 1;
      }
      return b.leadScore - a.leadScore;
    });
  }, [summary, leadFilter]);

  // Conversas paradas há mais de 24h
  const stalledConversations = useMemo(() => {
    const conversations = summary?.conversations ?? [];
    return conversations
      .filter((item) => item.isStalled)
      .sort((a, b) => b.hoursSinceLastMessage - a.hoursSinceLastMessage);
  }, [summary]);

  // Linha do tempo composta no frontend com os dados já existentes (conversas convertidas, transferidas, mensagens IA e insights executados)
  const timelineGroups = useMemo(() => {
    const entries: TimelineEntry[] = [];
    const conversations = summary?.conversations ?? [];

    for (const conv of conversations) {
      const contactLabel = conv.contactName?.trim() || formatPhoneBr(conv.phone);
      const inboxHref = `/owner/whatsapp?conversationId=${encodeURIComponent(conv.conversationId)}`;

      if (conv.status === "CONVERTED") {
        entries.push({
          id: `appt-${conv.conversationId}`,
          category: "APPOINTMENTS",
          timestamp: conv.lastMessageAt,
          description: `Agendamento convertido via WhatsApp para ${contactLabel}`,
          result: "Convertido pela IA",
          href: "/owner/appointments",
          linkLabel: "Ver agenda",
        });
      } else if (conv.assignedMode === "HUMAN") {
        entries.push({
          id: `transfer-${conv.conversationId}`,
          category: "TRANSFERRED",
          timestamp: conv.lastMessageAt,
          description: `Conversa com ${contactLabel} transferida para atendimento humano`,
          result: conv.summary || "Aguardando atendimento humano",
          href: inboxHref,
          linkLabel: "Ver conversa",
        });
      } else if (conv.lastMessagePreview) {
        entries.push({
          id: `msg-${conv.conversationId}`,
          category: "MESSAGES",
          timestamp: conv.lastMessageAt,
          description: `Atendimento automático com ${contactLabel}`,
          result: conv.lastMessagePreview,
          href: inboxHref,
          linkLabel: "Ver conversa",
        });
      }
    }

    for (const insight of executedInsights) {
      entries.push({
        id: `insight-${insight.id}`,
        category: "INSIGHTS",
        timestamp: insight.createdAt,
        description: insight.title,
        result: insight.impactLabel ?? "Insight executado",
        href: "/owner/copiloto?tab=create",
        linkLabel: `Ver no ${NAV_LABELS.assistant}`,
      });
    }

    const filtered =
      timelineFilter === "ALL"
        ? entries
        : entries.filter((entry) => entry.category === timelineFilter);

    filtered.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const groupsMap = new Map<
      string,
      { dayKey: string; label: string; items: TimelineEntry[] }
    >();
    for (const entry of filtered.slice(0, 30)) {
      const dayKey = getDayKey(entry.timestamp);
      const existing = groupsMap.get(dayKey);
      if (existing) {
        existing.items.push(entry);
      } else {
        groupsMap.set(dayKey, {
          dayKey,
          label: formatDayGroupLabel(entry.timestamp),
          items: [entry],
        });
      }
    }

    return Array.from(groupsMap.values());
  }, [summary, executedInsights, timelineFilter]);

  const kpis = summary?.kpis;

  function renderLeadRow(item: IntelligenceConversationItem) {
    const displayName = item.contactName?.trim() || formatPhoneBr(item.phone);
    const formattedPhone = formatPhoneBr(item.phone);
    const isHot = item.leadTemperature === "HOT";
    const snippet =
      item.summary?.trim() ||
      item.lastMessagePreview?.trim() ||
      "Sem resumo disponível";

    return (
      <div
        key={item.conversationId}
        className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-subtle text-xs font-semibold text-ink">
            {getInitials(displayName)}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="truncate text-sm font-semibold text-ink">
                {displayName}
              </p>
              <span className="text-xs text-ink-muted tabular-nums">
                {formattedPhone}
              </span>
              <StatusDot
                tone={isHot ? "danger" : "warning"}
                label={isHot ? "Quente" : "Morno"}
              />
            </div>
            <p className="truncate text-xs text-ink-secondary">{snippet}</p>
            <p className="text-xs text-ink-muted">
              Última interação {formatRelativeHours(item.hoursSinceLastMessage)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:pl-3">
          <Link
            href={`/owner/whatsapp?conversationId=${encodeURIComponent(item.conversationId)}`}
            className="inline-flex min-h-11 sm:min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <MessageSquare className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span>Abrir conversa</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 lg:space-y-8">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            {NAV_LABELS.intelligence}
          </h1>
          <p className="text-sm text-ink-secondary">
            Acompanhe conversões da recepcionista IA, leads prioritários e o histórico de ações automáticas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor de período 7 / 30 / 90 dias (segmented padrão) */}
          <div
            role="group"
            aria-label="Período de análise"
            className="inline-flex items-center rounded-lg border border-border-subtle bg-subtle/60 p-0.5"
          >
            {([7, 30, 90] as PeriodDays[]).map((option) => {
              const selected = days === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setDays(option)}
                  aria-pressed={selected}
                  className={`min-h-10 sm:min-h-8 cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent tabular-nums ${
                    selected
                      ? "border border-border-subtle bg-surface text-ink shadow-xs"
                      : "border border-transparent text-ink-secondary hover:text-ink"
                  }`}
                >
                  {option} dias
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={refreshing || loading}
            onClick={() => void loadData(true)}
            className="min-h-10 sm:min-h-9 cursor-pointer gap-1.5 text-xs font-semibold"
          >
            {refreshing ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-3.5" aria-hidden="true" />
            )}
            <span>Atualizar</span>
          </Button>
        </div>
      </header>

      {/* 4 KPIs principais com dados reais da IA e Portal */}
      <section data-motion="stagger" aria-label="Indicadores de inteligência" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
            <span>Receita gerada pela IA</span>
            <DollarSign className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {loading
              ? "—"
              : marketingData
                ? formatBrl(marketingData.aiRevenueInCents)
                : "R$ 0,00"}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Comandas pagas via Recepcionista IA e Portal ({days}d)
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
            <span>Agendamentos automáticos</span>
            <CalendarCheck2 className="size-4 shrink-0 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {loading
              ? "—"
              : Math.max(
                  kpis?.convertedAppointments ?? 0,
                  marketingData?.automaticAppointmentsCount ?? 0,
                )}
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {kpis
              ? `De ${kpis.totalConversations} conversas nos últimos ${days} dias`
              : `Agendados via IA e Portal nos últimos ${days} dias`}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
            <span>Taxa de conversão</span>
            <TrendingUp className="size-4 shrink-0 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {loading
              ? "—"
              : `${Math.max(kpis?.conversionRate ?? 0, marketingData?.conversionRate ?? 0)}%`}
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {kpis
              ? `${kpis.hotLeadsCount} quentes · ${kpis.warmLeadsCount} mornos`
              : "Leads convertidos no período"}
          </p>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-secondary">
            <span>Tempo economizado pela IA</span>
            <Clock className="size-4 shrink-0 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {loading
              ? "—"
              : formatMinutesSaved(marketingData?.estimatedMinutesSavedByAi ?? 0)}
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {kpis
              ? `${kpis.stalledConversationsCount} conversa(s) parada(s) >24h no Inbox`
              : "Estimativa sobre atendimentos automáticos"}
          </p>
        </div>
      </section>

      {/* Link único para oportunidades no Assistente (sem duplicar lista de oportunidades) */}
      <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border-subtle bg-subtle text-accent">
            <MessageSquareText className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">
              Oportunidades proativas do negócio
            </p>
            <p className="text-xs text-ink-secondary">
              Campanhas, reativações e sugestões de criação ficam centralizadas na aba Criar do {NAV_LABELS.assistant}.
            </p>
          </div>
        </div>
        <Link
          href="/owner/copiloto?tab=create"
          className="inline-flex min-h-11 sm:min-h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span>Ver oportunidades no {NAV_LABELS.assistant}</span>
          <ArrowRight className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
        </Link>
      </div>

      {/* Clientes com alta chance de fechar */}
      <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Clientes com alta chance de fechar
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Leads quentes e mornos identificados nas conversas dos últimos {days} dias.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filtrar leads por temperatura"
            className="inline-flex items-center rounded-lg border border-border-subtle bg-subtle/60 p-0.5"
          >
            {(
              [
                { id: "ALL", label: "Todos" },
                { id: "HOT", label: "Quentes" },
                { id: "WARM", label: "Mornos" },
              ] as Array<{ id: LeadTemperatureFilter; label: string }>
            ).map((opt) => {
              const selected = leadFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLeadFilter(opt.id)}
                  aria-pressed={selected}
                  className={`min-h-10 sm:min-h-8 cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    selected
                      ? "border border-border-subtle bg-surface text-ink shadow-xs"
                      : "border border-transparent text-ink-secondary hover:text-ink"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-ink-muted">
            <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
            <span>Carregando leads prioritários…</span>
          </div>
        ) : highChanceLeads.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-subtle bg-canvas/40 px-4 py-8 text-center">
            <p className="text-sm font-semibold text-ink">
              Nenhum lead quente ou morno neste filtro
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Quando a IA identificar contatos com interesse ativo no WhatsApp, eles aparecerão aqui.
            </p>
          </div>
        ) : (
          <div data-motion="list" className="space-y-3">
            {highChanceLeads.slice(0, 10).map(renderLeadRow)}
          </div>
        )}
      </section>

      {/* Grid inferior: O que a IA fez + Conversas paradas */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* O que a IA fez (2 colunas no desktop) */}
        <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs lg:col-span-2">
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-ink">
                O que a IA fez
              </h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Linha do tempo recente de agendamentos, atendimentos, transferências e insights executados.
              </p>
            </div>

            <div
              role="group"
              aria-label="Filtrar linha do tempo da IA"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { id: "ALL", label: "Tudo" },
                  { id: "APPOINTMENTS", label: "Agendamentos criados" },
                  { id: "MESSAGES", label: "Mensagens e lembretes" },
                  { id: "TRANSFERRED", label: "Transferidos para humano" },
                  { id: "INSIGHTS", label: "Insights executados" },
                ] as Array<{ id: TimelineFilter; label: string }>
              ).map((opt) => {
                const selected = timelineFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTimelineFilter(opt.id)}
                    aria-pressed={selected}
                    className={`min-h-10 sm:min-h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                      selected
                        ? "border-border-strong bg-subtle text-ink shadow-xs"
                        : "border-border-subtle bg-surface text-ink-secondary hover:bg-subtle/60 hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-ink-muted">
              <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
              <span>Montando linha do tempo…</span>
            </div>
          ) : timelineGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-subtle bg-canvas/40 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-ink">
                Nenhuma atividade registrada neste filtro
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                As próximas ações da IA aparecerão agrupadas por dia aqui.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {timelineGroups.map((group) => (
                <div key={group.dayKey} className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {group.label}
                  </p>
                  <div className="space-y-2 border-l border-border-subtle pl-3.5">
                    {group.items.map((entry) => {
                      const Icon =
                        entry.category === "APPOINTMENTS"
                          ? CalendarCheck2
                          : entry.category === "TRANSFERRED"
                            ? UserCheck
                            : entry.category === "INSIGHTS"
                              ? Zap
                              : MessageSquare;

                      return (
                        <div
                          key={entry.id}
                          className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-canvas/40 p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-border-subtle bg-surface text-ink-secondary">
                              <Icon className="size-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-medium text-ink-muted tabular-nums">
                                  {formatTimeHm(entry.timestamp)}
                                </span>
                                <p className="truncate text-xs font-semibold text-ink">
                                  {entry.description}
                                </p>
                              </div>
                              <p className="mt-0.5 truncate text-xs text-ink-secondary">
                                {entry.result}
                              </p>
                            </div>
                          </div>

                          <Link
                            href={entry.href}
                            className="inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1 text-xs font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                          >
                            <span>{entry.linkLabel}</span>
                            <ExternalLink className="size-3" aria-hidden="true" />
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Conversas paradas (1 coluna no desktop) */}
        <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Conversas paradas
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Sem resposta há mais de 24 horas.
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-ink-muted">
              <Loader2 className="size-4 animate-spin text-accent" aria-hidden="true" />
              <span>Carregando…</span>
            </div>
          ) : stalledConversations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-subtle bg-canvas/40 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-ink">
                Nenhuma conversa parada
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Todos os contatos ativos foram respondidos nas últimas 24h.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {stalledConversations.slice(0, 8).map((conv) => {
                const name =
                  conv.contactName?.trim() || formatPhoneBr(conv.phone);
                return (
                  <div
                    key={conv.conversationId}
                    className="space-y-2 rounded-xl border border-border-subtle bg-canvas/40 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink">
                        {name}
                      </p>
                      <span className="shrink-0 text-xs text-ink-muted tabular-nums">
                        {formatRelativeHours(conv.hoursSinceLastMessage)}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs text-ink-secondary">
                      {conv.lastMessagePreview || conv.summary || "Sem prévia da última mensagem."}
                    </p>
                    <Link
                      href={`/owner/whatsapp?conversationId=${encodeURIComponent(conv.conversationId)}`}
                      className="inline-flex min-h-10 sm:min-h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <span>Retomar no Inbox</span>
                      <ArrowRight className="size-3.5 text-accent" aria-hidden="true" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Etapa 8: Receita Gerada pela IA, Leads Mornos (resumo 1 linha + Abrir no Inbox), Funil de Marketing e UTM Builder */}
      <MarketingAttributionPanel data={marketingData} />
    </div>
  );
}
