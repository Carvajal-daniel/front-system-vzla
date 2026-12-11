"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  BrainCircuit,
  ChevronDown,
  ExternalLink,
  Flame,
  Loader2,
  RefreshCw,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api-client";
import { formatPriceFromCents } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { useSession } from "@/components/ui/auth-guard";
import { KpiCard, KpiCardSkeleton } from "@/components/ui/kpi-card";
import { usePageMotionReady } from "@/components/ui/page-motion";
import { SensitiveValue } from "@/components/ui/sensitive-value";

interface ExpenseCategoryRankingItem {
  category: string;
  label: string;
  totalCents: number;
  percentage: number;
  count: number;
  previousTotalCents: number;
  changePercent: number;
}

interface LargestExpenseRecord {
  id: string;
  description: string;
  category: string;
  categoryLabel: string;
  amountCents: number;
  date: string;
  paymentMethod: string | null;
}

interface ExpensesBreakdownResponse {
  currency: string;
  period: { from: string; to: string };
  previousPeriod: { from: string; to: string };
  totalExpensesCents: number;
  previousTotalExpensesCents: number;
  changePercent: number;
  largestExpense: LargestExpenseRecord | null;
  byCategory: ExpenseCategoryRankingItem[];
}

interface ExpensesAiInsight {
  title: string;
  description: string;
  impact: string;
  category: string;
}

interface ExpensesAiInsightsResponse {
  period: { from: string; to: string };
  currency: string;
  totalExpensesCents: number;
  source: "gemini" | "fallback";
  generatedAt: string;
  insights: ExpensesAiInsight[];
}

function formatIsoInTimezone(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function shiftIsoDate(date: string, amount: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return formatIsoInTimezone(new Date(Date.UTC(year, month - 1, day + amount)), "UTC");
}

function formatShortDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${date}T12:00:00.000Z`),
  );
}

export default function ExpensesAiReportPage() {
  const { session } = useSession();
  const { locale } = useLocale();
  const timezone = session.company.timezone;
  const currency = session.company.currency ?? "BRL";

  const todayIso = useMemo(() => formatIsoInTimezone(new Date(), timezone), [timezone]);
  const [fromDate, setFromDate] = useState(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return formatIsoInTimezone(new Date(Date.UTC(y, m - 1, 1)), "UTC");
  });
  const [toDate, setToDate] = useState(todayIso);
  const [periodPreset, setPeriodPreset] = useState<"today" | "7days" | "month" | "custom">("month");

  const [breakdown, setBreakdown] = useState<ExpensesBreakdownResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const requestSeqRef = useRef(0);
  const [aiData, setAiData] = useState<ExpensesAiInsightsResponse | null>(null);
  const [generatingAi, setGeneratingAi] = useState(false);

  const loadBreakdown = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    try {
      const res = await apiRequest<ExpensesBreakdownResponse>("/analytics/expenses-breakdown", {
        query: { from: fromDate, to: toDate },
      });
      if (seq !== requestSeqRef.current) return;
      setBreakdown(res);
    } catch (err) {
      if (seq === requestSeqRef.current) {
        toast.error(
          err instanceof ApiError ? err.message : "Não foi possível carregar o relatório de saídas.",
        );
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setHasLoadedOnce(true);
        setLoading(false);
      }
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBreakdown();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadBreakdown]);

  const isInitialLoading = !hasLoadedOnce;
  const isRefreshing = loading && hasLoadedOnce;

  usePageMotionReady(!isInitialLoading);

  const handleGenerateAiInsights = async () => {
    if (generatingAi) return;
    setGeneratingAi(true);
    try {
      const res = await apiRequest<ExpensesAiInsightsResponse>("/analytics/expenses-ai-insights", {
        method: "POST",
        body: { from: fromDate, to: toDate },
      });
      setAiData(res);
      toast.success("Sugestões financeiras da IA atualizadas!");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Não foi possível gerar recomendações da IA neste momento.",
      );
    } finally {
      setGeneratingAi(false);
    }
  };

  const setPreset = (preset: "today" | "7days" | "month") => {
    setPeriodPreset(preset);
    setToDate(todayIso);
    if (preset === "today") setFromDate(todayIso);
    if (preset === "7days") setFromDate(shiftIsoDate(todayIso, -6));
    if (preset === "month") {
      const [year, month] = todayIso.split("-").map(Number);
      setFromDate(formatIsoInTimezone(new Date(Date.UTC(year, month - 1, 1)), "UTC"));
    }
  };

  const periodLabel = `${formatShortDate(fromDate, locale)} – ${formatShortDate(toDate, locale)}`;
  const changePercent = breakdown?.changePercent ?? 0;

  return (
    <div className="w-full space-y-5">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-ink sm:text-2xl">
            <TrendingDown className="size-6 text-accent" />
            Saídas & Custos IA
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Ranking de maiores despesas, maior gasto individual e plano de otimização financeira com IA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-border-subtle bg-surface p-1" aria-label="Selecionar período">
            {([["today", "Hoje"], ["7days", "7 dias"], ["month", "Este mês"]] as const).map(([preset, label]) => (
              <button
                key={preset}
                type="button"
                onClick={() => setPreset(preset)}
                aria-pressed={periodPreset === preset}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  periodPreset === preset
                    ? "bg-primary text-primary-foreground"
                    : "text-ink-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
            <details className="group relative">
              <summary
                onClick={() => setPeriodPreset("custom")}
                className={`flex cursor-pointer list-none items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold ${
                  periodPreset === "custom"
                    ? "bg-primary text-primary-foreground"
                    : "text-ink-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                Personalizado <ChevronDown size={13} />
              </summary>
              <div className="absolute right-0 z-20 mt-2 grid min-w-64 gap-3 rounded-xl border border-border-subtle bg-surface p-4 shadow-lg">
                <label className="grid gap-1 text-xs text-ink-muted">
                  De
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(event) => {
                      setPeriodPreset("custom");
                      setFromDate(event.target.value);
                    }}
                    className="rounded-lg border border-border-subtle bg-canvas px-2 py-1.5 text-ink"
                  />
                </label>
                <label className="grid gap-1 text-xs text-ink-muted">
                  Até
                  <input
                    type="date"
                    value={toDate}
                    onChange={(event) => {
                      setPeriodPreset("custom");
                      setToDate(event.target.value);
                    }}
                    className="rounded-lg border border-border-subtle bg-canvas px-2 py-1.5 text-ink"
                  />
                </label>
              </div>
            </details>
          </div>

          <Link
            href="/owner/finance/payables"
            className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-accent"
          >
            Contas a pagar <ExternalLink size={13} />
          </Link>
        </div>
      </header>

      <p className="text-xs text-ink-muted">Período: {periodLabel}</p>

      {isInitialLoading ? (
        <div className="space-y-5" aria-busy="true" aria-label="Carregando relatório de saídas">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <KpiCardSkeleton />
            <KpiCardSkeleton className="md:col-span-2" />
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <div className="h-72 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
            <div className="h-72 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
          </div>
        </div>
      ) : (
        <div className={`space-y-5 transition-opacity duration-[250ms] ${isRefreshing ? "opacity-60" : "opacity-100"}`} aria-busy={isRefreshing}>
          {/* Bloco 1 (0ms): Cards de resumo de saídas */}
          <section data-motion-block="1" className="grid grid-cols-1 gap-3 md:grid-cols-3" aria-label="Resumo de saídas">
            <KpiCard
              variant="danger"
              label="Total de saídas no período"
              icon={<Wallet className="size-4" aria-hidden="true" />}
              value={
                <SensitiveValue>
                  <span data-motion="count" className="tabular-nums">
                    {formatPriceFromCents(breakdown?.totalExpensesCents ?? 0, locale, currency)}
                  </span>
                </SensitiveValue>
              }
              subtitle={
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold tabular-nums ${
                      changePercent > 0
                        ? "bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]"
                        : changePercent < 0
                          ? "bg-[var(--status-success-bg)] text-[var(--status-success-ink)]"
                          : "bg-subtle text-ink-muted"
                    }`}
                  >
                    {changePercent > 0 ? (
                      <ArrowUpRight size={12} />
                    ) : changePercent < 0 ? (
                      <ArrowDownRight size={12} />
                    ) : null}
                    {changePercent > 0
                      ? `+${changePercent.toFixed(1)}%`
                      : `${changePercent.toFixed(1)}%`}
                  </span>
                  <span className="text-ink-muted">frente ao período anterior</span>
                </div>
              }
            />

            <KpiCard
              variant="warning"
              valueTone="danger"
              className="md:col-span-2"
              label="Maior gasto individual do período"
              icon={<Flame className="size-4" aria-hidden="true" />}
              badge={
                breakdown?.largestExpense ? (
                  <span className="rounded-full border border-border-subtle bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                    {breakdown.largestExpense.categoryLabel}
                  </span>
                ) : undefined
              }
              value={
                breakdown?.largestExpense ? (
                  <SensitiveValue>
                    <span data-motion="count" className="tabular-nums">
                      {formatPriceFromCents(breakdown.largestExpense.amountCents, locale, currency)}
                    </span>
                  </SensitiveValue>
                ) : (
                  <span className="text-sm font-medium text-ink-muted">
                    Nenhuma despesa registrada neste período.
                  </span>
                )
              }
              subtitle={
                breakdown?.largestExpense
                  ? `${breakdown.largestExpense.description} · Data: ${formatShortDate(breakdown.largestExpense.date, locale)}`
                  : undefined
              }
            />
          </section>

          {/* Bloco 2 & 3: Ranking de categorias + Sugestões da IA Financeira */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <section data-motion-block="2" className="min-w-0 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-ink">Ranking de categorias com maior saída</h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Participação percentual e variação frente ao período anterior
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadBreakdown()}
                  disabled={loading}
                  className="grid size-8 place-items-center rounded-lg border border-border-subtle text-ink-secondary hover:bg-subtle"
                  title="Atualizar dados"
                >
                  <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                </button>
              </div>

              {!breakdown || breakdown.byCategory.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">
              Sem saídas registradas para o período selecionado.
            </p>
          ) : (
            <ul className="space-y-4">
              {breakdown.byCategory.map((item, idx) => (
                <li key={item.category} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="mr-1.5 font-semibold text-ink-muted">{idx + 1}.</span>
                      <span className="font-semibold text-ink">{item.label}</span>
                      <span className="ml-2 text-[11px] text-ink-muted">
                        ({item.count} {item.count === 1 ? "lançamento" : "lançamentos"})
                      </span>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="font-bold text-ink">
                        <SensitiveValue>
                          {formatPriceFromCents(item.totalCents, locale, currency)}
                        </SensitiveValue>
                      </span>
                      <span className="ml-1.5 text-ink-muted">{item.percentage.toFixed(1)}%</span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-border-subtle">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-ink-muted tabular-nums">
                    Período anterior:{" "}
                    <SensitiveValue>
                      {formatPriceFromCents(item.previousTotalCents, locale, currency)}
                    </SensitiveValue>
                    {" · "}
                    <span
                      className={
                        item.changePercent > 0
                          ? "font-semibold text-red-600 dark:text-red-400"
                          : item.changePercent < 0
                            ? "font-semibold text-emerald-700 dark:text-emerald-400"
                            : ""
                      }
                    >
                      {item.changePercent > 0
                        ? `+${item.changePercent.toFixed(1)}%`
                        : `${item.changePercent.toFixed(1)}%`}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Bloco 3 (180ms): Card Sugestões da IA Financeira */}
        <section data-motion-block="3" className="min-w-0 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
                <BrainCircuit size={17} className="text-accent" />
                Sugestões da IA Financeira
              </h3>
              <p className="mt-0.5 text-xs text-ink-muted">
                3 recomendações práticas para reduzir custos e aumentar a margem do período
              </p>
            </div>

            <button
              type="button"
              disabled={generatingAi || loading}
              onClick={() => void handleGenerateAiInsights()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generatingAi ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              <span>
                {generatingAi
                  ? "Analisando..."
                  : aiData
                    ? "Atualizar sugestões"
                    : "Gerar sugestões com IA"}
              </span>
            </button>
          </div>

          {!aiData ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-subtle/40 p-6 text-center">
              <BrainCircuit className="mx-auto size-8 text-accent/80" />
              <p className="mt-2 text-sm font-semibold text-ink">
                Diagnóstico inteligente de custos pronto para rodar
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Clique em &quot;Gerar sugestões com IA&quot; para analisar suas maiores saídas e receber 3 ações práticas de economia.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {aiData.insights.map((insight, index) => (
                <article
                  key={`${insight.title}-${index}`}
                  className="rounded-xl border border-border-subtle bg-canvas/50 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-ink">
                      {index + 1}. {insight.title}
                    </h4>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {insight.impact}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    {insight.description}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
          </div>
        </div>
      )}
    </div>
  );
}
