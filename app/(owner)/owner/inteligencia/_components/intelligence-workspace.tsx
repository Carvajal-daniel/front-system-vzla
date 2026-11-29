"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MessageSquare,
  RefreshCw,
  MessageSquareText,
  TrendingUp,
  Users,
  UserCheck,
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
import { useSession } from "@/components/ui/auth-guard";
import { useCompanySettings } from "@/lib/use-company-settings";
import {
  whatsappIntelligenceApi,
  type IntelligenceConversationItem,
  type WhatsAppIntelligenceSummaryResponse,
} from "@/lib/whatsapp-intelligence";
import {
  marketingAttributionApi,
  type MarketingAttributionResponse,
} from "@/lib/marketing-attribution-api";
import { MarketingAttributionPanel } from "./marketing-attribution-panel";

type PeriodDays = 7 | 30 | 90;
export type IntelligenceSection = "overview" | "attendance" | "leads" | "marketing" | "activity";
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

function replaceAiTerms(value: string): string {
  return value.replace(/inteligência artificial/gi, "atendimento automático").replace(/\bIA\b/gi, "automático");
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

export function IntelligencePage({ section = "overview" }: { section?: IntelligenceSection }) {
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);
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
            : "Não foi possível carregar os dados do atendimento.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [days],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(false), 0);
    return () => window.clearTimeout(timer);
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
      return b.lastMessageAt.localeCompare(a.lastMessageAt);
    });
  }, [summary, leadFilter]);

  // Conversas paradas há mais de 24h
  const stalledConversations = useMemo(() => {
    const conversations = summary?.conversations ?? [];
    return conversations
      .filter((item) => item.isStalled)
      .sort((a, b) => b.hoursSinceLastMessage - a.hoursSinceLastMessage);
  }, [summary]);

  // Linha do tempo composta com conversas, mensagens automáticas, transferências e ações executadas.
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
          description: `Agendamento convertido automaticamente via WhatsApp para ${contactLabel}`,
          result: "Convertido automaticamente",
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
        description: replaceAiTerms(insight.title),
        result: replaceAiTerms(insight.impactLabel ?? "Ação executada"),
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
    const isWarm = item.leadTemperature === "WARM";
    const snippet =
      item.summary?.trim() ||
      item.lastMessagePreview?.trim() ||
      "Sem resumo disponível";

    const cardTone = isHot
      ? "border-red-500/70 bg-surface dark:border-red-500/60 dark:bg-zinc-900"
      : isWarm
        ? "border-amber-500/30 bg-amber-500/[0.05] dark:border-amber-500/35 dark:bg-amber-500/10"
        : "border-sky-500/25 bg-sky-500/[0.04] dark:border-sky-500/30 dark:bg-sky-500/10";

    const avatarTone = isHot
      ? "border-red-500/50 bg-surface text-red-600 dark:border-red-500/50 dark:bg-zinc-900 dark:text-red-400"
      : isWarm
        ? "border-amber-500/35 bg-amber-500/15 text-amber-700 dark:text-amber-200"
        : "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-200";

    const badgeTone = isHot
      ? "border-red-500/40 bg-transparent text-red-600 dark:border-red-500/45 dark:text-red-400"
      : isWarm
        ? "border-amber-500/35 bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200"
        : "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:bg-sky-500/25 dark:text-sky-200";

    return (
      <div
        key={item.conversationId}
        className={`flex flex-col gap-3 rounded-xl border p-4 shadow-xs transition-colors sm:flex-row sm:items-center sm:justify-between ${cardTone}`}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${avatarTone}`}>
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
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeTone}`}>
                {isHot ? (
                  <span className="inline-block motion-safe:animate-bounce" aria-hidden="true">🔥</span>
                ) : (
                  <span className={`size-1.5 rounded-full ${isWarm ? "bg-amber-500" : "bg-sky-500"}`} />
                )}
                <span>{isHot ? "Quente · Alta chance" : isWarm ? "Morno · Boa chance" : "Frio"}</span>
              </span>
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
          <Link href="/owner/appointments" className="inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-ink hover:bg-accent-hover">
            Agendar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 lg:space-y-8">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            {NAV_LABELS.intelligence} · {{ overview: "Visão geral", attendance: "Atendimento", leads: "Leads", marketing: "Marketing", activity: "Atividade" }[section]}
          </h1>
          <p className="text-sm text-ink-secondary">
            {{ overview: "Indicadores e próximas ações do atendimento digital.", attendance: "Conversas, transferências e contatos que aguardam resposta.", leads: "Contatos quentes e mornos em uma lista com filtros.", marketing: "Origem dos leads, agendamentos, comparecimentos e links rastreáveis.", activity: "Histórico recente de conversas, agendamentos e ações executadas." }[section]}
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

      {section === "overview" && <>
      {/* KPIs do atendimento automático */}
      <section data-motion="stagger" aria-label="Indicadores de inteligência" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] p-5 shadow-xs dark:bg-emerald-500/10">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <span>Receita do atendimento automático</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-emerald-500/25 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {loading
              ? "—"
              : marketingData
                ? formatBrl(marketingData.aiRevenueInCents)
                : "R$ 0,00"}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Comandas pagas via WhatsApp e Portal ({days} dias)
          </p>
        </div>

        <div className="rounded-2xl border border-blue-500/20 bg-blue-500/[0.06] p-5 shadow-xs dark:bg-blue-500/10">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-blue-700 dark:text-blue-300">
            <span>Agendamentos automáticos</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-blue-500/25 bg-blue-500/15 text-blue-600 dark:text-blue-300">
              <CalendarCheck2 className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {loading
              ? "—"
              : marketingData?.automaticAppointmentsCount ?? "—"}
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {kpis
              ? `De ${kpis.totalConversations} conversas nos últimos ${days} dias`
              : `Agendamentos automáticos nos últimos ${days} dias`}
          </p>
        </div>

        <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.06] p-5 shadow-xs dark:bg-violet-500/10">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-violet-700 dark:text-violet-300">
            <span>Taxa de conversão</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-violet-500/25 bg-violet-500/15 text-violet-600 dark:text-violet-300">
              <TrendingUp className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {loading
              ? "—"
              : kpis ? `${kpis.conversionRate}%` : "—"}
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {kpis
              ? `${kpis.convertedAppointments} de ${kpis.totalConversations} conversas`
              : "Conversões / conversas no período"}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-5 shadow-xs dark:bg-amber-500/10">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <span>Tempo economizado</span>
            <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-amber-500/25 bg-amber-500/15 text-amber-600 dark:text-amber-300">
              <Clock className="size-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">
            {loading
              ? "—"
              : formatMinutesSaved(marketingData?.estimatedMinutesSavedByAi ?? 0)}
          </p>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            Estimativa: 4 min por conversa + 6 min por agendamento automático
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
        <h2 className="text-base font-semibold text-ink">Fazer agora</h2>
        <ul className="mt-3 divide-y divide-border-subtle">
          {stalledConversations.length > 0 && <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"><span className="text-sm text-ink">{stalledConversations.length} conversas paradas há mais de 24h</span><Link href={`/owner/whatsapp?conversationId=${encodeURIComponent(stalledConversations[0].conversationId)}`} className="text-xs font-semibold text-accent hover:underline">Retomar</Link></li>}
          {(summary?.kpis.warmLeadsCount ?? 0) > 0 && <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"><span className="text-sm text-ink">{summary?.kpis.warmLeadsCount} leads mornos aguardando</span><Link href="/owner/inteligencia/leads" className="text-xs font-semibold text-accent hover:underline">Ver leads</Link></li>}
          {marketingData?.peakDigitalHours.find((slot) => slot.count === 0) && <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"><span className="text-sm text-ink">Sem agendamentos digitais na faixa {marketingData.peakDigitalHours.find((slot) => slot.count === 0)?.label}</span><Link href="/owner/copiloto?tab=create" className="text-xs font-semibold text-accent hover:underline">Criar campanha</Link></li>}
          {stalledConversations.length === 0 && (summary?.kpis.warmLeadsCount ?? 0) === 0 && !marketingData?.peakDigitalHours.some((slot) => slot.count === 0) && <li className="py-2 text-xs text-ink-muted">Nenhuma ação prioritária neste período.</li>}
        </ul>
      </section>
      <MarketingAttributionPanel data={marketingData} view="overview" companySlug={settings.slug} companyId={session.company.id} />
      </>}

      {section === "leads" && <>
      <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Leads prioritários
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              Quentes e mornos, ordenados pelo contato mais recente ({days} dias).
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
              Leads com interesse recente aparecerão aqui.
            </p>
          </div>
        ) : (
          <div data-motion="list" className="space-y-3">
            {highChanceLeads.slice(0, 10).map(renderLeadRow)}
          </div>
        )}
      </section>
      </>}

      {section === "activity" && <>
      <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6 shadow-xs">
        {/* Atividade recente */}
        <div className="space-y-4">
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Atividade automática
              </h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Linha do tempo de agendamentos, atendimentos, transferências e ações executadas.
              </p>
            </div>

            <div
              role="group"
              aria-label="Filtrar atividade"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { id: "ALL", label: "Tudo" },
                  { id: "APPOINTMENTS", label: "Agendamentos criados" },
                  { id: "MESSAGES", label: "Mensagens e lembretes" },
                  { id: "TRANSFERRED", label: "Transferidos para humano" },
                  { id: "INSIGHTS", label: "Ações executadas" },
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
                As próximas atividades aparecerão agrupadas por dia aqui.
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
                              ? CheckCircle2
                              : MessageSquare;

                      const eventTone =
                        entry.category === "APPOINTMENTS"
                          ? {
                              card: "border-emerald-500/25 border-l-4 border-l-emerald-500 bg-emerald-500/[0.05] dark:border-emerald-500/30 dark:bg-emerald-500/10",
                              icon: "border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
                              badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                              badgeLabel: "Agendamento",
                            }
                          : entry.category === "TRANSFERRED"
                            ? {
                                card: "border-amber-500/30 border-l-4 border-l-amber-500 bg-amber-500/[0.05] dark:border-amber-500/35 dark:bg-amber-500/10",
                                icon: "border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-300",
                                badge: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
                                badgeLabel: "Humano",
                              }
                            : entry.category === "INSIGHTS"
                              ? {
                                  card: "border-indigo-500/25 border-l-4 border-l-indigo-500 bg-indigo-500/[0.05] dark:border-indigo-500/30 dark:bg-indigo-500/10",
                                  icon: "border-indigo-500/30 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
                                  badge: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
                                  badgeLabel: "Ação IA",
                                }
                              : {
                                  card: "border-violet-500/25 border-l-4 border-l-violet-500 bg-violet-500/[0.05] dark:border-violet-500/30 dark:bg-violet-500/10",
                                  icon: "border-violet-500/30 bg-violet-500/15 text-violet-600 dark:text-violet-300",
                                  badge: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
                                  badgeLabel: "Automático",
                                };

                      return (
                        <div
                          key={entry.id}
                          className={`flex flex-col gap-2 rounded-xl border p-3 transition-colors sm:flex-row sm:items-center sm:justify-between ${eventTone.card}`}
                        >
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border ${eventTone.icon}`}>
                              <Icon className="size-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-medium text-ink-muted tabular-nums">
                                  {formatTimeHm(entry.timestamp)}
                                </span>
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${eventTone.badge}`}>
                                  {eventTone.badgeLabel}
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
        </div>
      </section>
      </>}

      {section === "attendance" && <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Indicadores de atendimento">
        <IntelligenceKpi tone="violet" label="Conversas" value={kpis?.totalConversations ?? 0} icon={<MessageSquareText size={16} />} />
        <IntelligenceKpi tone="emerald" label="Resolvidas sem atendimento humano" value={summary?.conversations.filter((item) => item.status === "CONVERTED" && item.assignedMode === "AI_AUTOPILOT").length ?? 0} icon={<CheckCircle2 size={16} />} />
        <IntelligenceKpi tone="amber" label="Transferidas para atendimento humano" value={summary?.conversations.filter((item) => item.assignedMode === "HUMAN").length ?? 0} icon={<Users size={16} />} />
      </section>
      <MarketingAttributionPanel data={marketingData} view="peak" companySlug={settings.slug} companyId={session.company.id} />
      </>}

      {section === "attendance" && <>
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
                    className="space-y-2 rounded-xl border border-orange-500/30 border-l-4 border-l-orange-500 bg-orange-500/[0.05] p-3.5 dark:border-orange-500/35 dark:bg-orange-500/10"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink">
                        {name}
                      </p>
                      <span className="shrink-0 rounded-full border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-700 tabular-nums dark:text-rose-300">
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
      </>}

      {section === "marketing" && <MarketingAttributionPanel data={marketingData} view="marketing" companySlug={settings.slug} companyId={session.company.id} />}
    </div>
  );
}

function IntelligenceKpi({
  label,
  value,
  icon,
  tone = "violet",
}: {
  label: string;
  value: number;
  icon: ReactNode;
  tone?: "violet" | "emerald" | "amber";
}) {
  const styles =
    tone === "emerald"
      ? {
          card: "border-emerald-500/25 bg-emerald-500/[0.06] dark:border-emerald-500/30 dark:bg-emerald-500/12",
          icon: "border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
          label: "text-emerald-700 dark:text-emerald-300",
        }
      : tone === "amber"
        ? {
            card: "border-amber-500/25 bg-amber-500/[0.06] dark:border-amber-500/30 dark:bg-amber-500/12",
            icon: "border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-300",
            label: "text-amber-700 dark:text-amber-300",
          }
        : {
            card: "border-violet-500/25 bg-violet-500/[0.06] dark:border-violet-500/30 dark:bg-violet-500/12",
            icon: "border-violet-500/30 bg-violet-500/15 text-violet-600 dark:text-violet-300",
            label: "text-violet-700 dark:text-violet-300",
          };

  return (
    <article className={`rounded-2xl border p-4 shadow-xs ${styles.card}`}>
      <div className={`flex items-center justify-between gap-2 text-xs font-semibold ${styles.label}`}>
        <span>{label}</span>
        <span className={`grid size-8 shrink-0 place-items-center rounded-lg border ${styles.icon}`}>{icon}</span>
      </div>
      <p className="mt-2.5 text-2xl font-bold tabular-nums text-ink">{value}</p>
    </article>
  );
}
