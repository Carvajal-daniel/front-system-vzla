"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Bot,
  CalendarCheck2,
  CalendarDays,
  ChartNoAxesCombined,
  Crown,
  RefreshCw,
  Star,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { apiRequest } from "@/lib/api-client";
import { useSession } from "@/components/ui/auth-guard";
import { KpiCard, KpiCardSkeleton } from "@/components/ui/kpi-card";
import { usePageMotionReady } from "@/components/ui/page-motion";
import { useLocale } from "@/lib/i18n/locale-context";
import { getTodayIsoDateInTimezone } from "@/lib/format";
import { usePrivacy } from "@/lib/privacy-context";
import { maskCurrency } from "@/components/ui/sensitive-value";
import { StatusBadge } from "@/components/ui/status-badge";

type PeriodDays = 7 | 30 | 90;
type ExecutiveSummary = {
  currency: string;
  period: { from: string; to: string };
  revenue: {
    totalInCents: number;
    changePercent: number;
    servicesInCents: number;
    clubInCents: number;
    pixSignalsInCents: number;
    daily: Array<{ date: string; servicesInCents: number; clubInCents: number }>;
  };
  attendance: { ratePercent: number; noShowsAvoided: number; protectedRevenueInCents: number };
  club: { activeSubscribers: number; mrrInCents: number };
  ai: { whatsappBookings: number; l0SavingsPercent: number };
  team: Array<{ id: string; name: string; revenueInCents: number; appointmentsCount: number; commissionInCents: number }>;
  retention: { averageRating: number | null; churnReactivations: number };
};

const periods: Array<{ days: PeriodDays; label: string }> = [
  { days: 7, label: "7 dias" },
  { days: 30, label: "30 dias" },
  { days: 90, label: "90 dias" },
];

function dateOffset(date: string, amount: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() - amount);
  return value.toISOString().slice(0, 10);
}

function shortDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(`${date}T12:00:00Z`));
}

function Skeleton() {
  return (
    <div className="space-y-7" aria-label="Carregando indicadores executivos" aria-busy="true">
      <div className="h-14 animate-pulse rounded-lg bg-subtle" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <KpiCardSkeleton key={idx} />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="h-80 animate-pulse rounded-lg bg-subtle" />
        <div className="h-80 animate-pulse rounded-lg bg-subtle" />
      </div>
    </div>
  );
}

export default function OwnerExecutiveDashboard() {
  const { session } = useSession();
  const { locale } = useLocale();
  const { hideSensitiveValues } = usePrivacy();
  const timezone = session.company.timezone;
  const [days, setDays] = useState<PeriodDays>(30);
  const [data, setData] = useState<ExecutiveSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const currency = data?.currency ?? session.company.currency ?? "BRL";
  const today = getTodayIsoDateInTimezone(timezone);
  const from = dateOffset(today, days - 1);
  const number = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }), [locale]);
  const money = useMemo(() => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }), [locale, currency]);
  const formatMoney = (cents: number) => maskCurrency(money.format((cents || 0) / 100), hideSensitiveValues);
  const fmtMoney = (cents: number) => <span className="tabular-nums">{formatMoney(cents)}</span>;
  const fmtNumber = (value: number) => <span className="tabular-nums">{number.format(value || 0)}</span>;

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(false);
    try {
      const result = await apiRequest<ExecutiveSummary>("/analytics/executive-summary", {
        query: { from, to: today },
        signal,
      });
      if (!signal?.aborted) setData(result);
    } catch {
      if (!signal?.aborted) setError(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [from, today]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const daily = data?.revenue.daily ?? [];
  const team = [...(data?.team ?? [])].sort((a, b) => b.revenueInCents - a.revenueInCents);
  const teamMaxRevenue = Math.max(1, ...team.map((person) => person.revenueInCents));
  const chartMax = Math.max(1, ...daily.map((point) => point.servicesInCents + point.clubInCents));
  const dateLabel = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" })
    .format(new Date(`${value}T12:00:00Z`));

  const isInitialLoading = loading && !data;
  usePageMotionReady(!isInitialLoading && Boolean(data));

  if (isInitialLoading) return <Skeleton />;
  if (error && !data) return (
    <section className="flex flex-col items-center py-16 text-center" role="alert">
      <ChartNoAxesCombined className="mb-3 size-8 text-ink-muted" aria-hidden="true" />
      <h1 className="text-base font-semibold text-ink">Não foi possível carregar o dashboard</h1>
      <p className="mt-1 text-sm text-ink-muted">Tente novamente em alguns instantes.</p>
      <button type="button" onClick={() => void load()} className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-subtle">
        <RefreshCw className="size-4" />Tentar novamente
      </button>
    </section>
  );
  if (!data) return null;

  const summaries = [
    {
      label: "Faturamento",
      variant: "success" as const,
      icon: <Wallet className="size-4" aria-hidden="true" />,
      value: <span data-motion="count" className="tabular-nums">{formatMoney(data.revenue.totalInCents)}</span>,
      detail: <>Serviços {fmtMoney(data.revenue.servicesInCents)} <span className="px-1 text-ink-muted">·</span> Clube {fmtMoney(data.revenue.clubInCents)} <span className="px-1 text-ink-muted">·</span> Pix {fmtMoney(data.revenue.pixSignalsInCents)}</>,
      trend: data.revenue.changePercent,
    },
    {
      label: "Comparecimento",
      variant: "accent" as const,
      icon: <CalendarCheck2 className="size-4" aria-hidden="true" />,
      value: <span data-motion="count" className="tabular-nums">{number.format(data.attendance.ratePercent)}%</span>,
      detail: <>{fmtNumber(data.attendance.noShowsAvoided)} faltas evitadas</>,
    },
    {
      label: "Assinantes ativos",
      variant: "accent" as const,
      icon: <Crown className="size-4" aria-hidden="true" />,
      value: <span data-motion="count" className="tabular-nums">{number.format(data.club.activeSubscribers || 0)}</span>,
      detail: <>MRR {fmtMoney(data.club.mrrInCents)}</>,
    },
    {
      label: "Reservas pela IA",
      variant: "warning" as const,
      icon: <Bot className="size-4" aria-hidden="true" />,
      value: <span data-motion="count" className="tabular-nums">{number.format(data.ai.whatsappBookings || 0)}</span>,
      detail: (
        <span
          title="Percentual de atendimentos resolvidos por respostas automáticas (Camada L0) sem consumo de tokens de IA (L0 ÷ total de interações)."
          className="cursor-help underline decoration-dotted underline-offset-2"
        >
          Respostas automáticas sem custo de IA: {number.format(data.ai.l0SavingsPercent)}%
        </span>
      ),
    },
  ];

  return (
    <div className={`space-y-6 transition-opacity duration-[250ms] ${loading ? "opacity-70" : "opacity-100"}`} aria-busy={loading}>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Dashboard Executivo</h1>
          <p className="mt-1 text-sm text-ink-secondary">{dateLabel(from)} a {dateLabel(today)}</p>
        </div>
        <div className="inline-flex w-fit rounded-lg bg-subtle/80 p-1" role="group" aria-label="Período do dashboard">
          {periods.map((period) => (
            <button key={period.days} type="button" aria-pressed={days === period.days} onClick={() => setDays(period.days)}
              className={`min-h-11 cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150 sm:min-h-9 ${days === period.days ? "bg-surface text-ink shadow-xs" : "text-ink-secondary hover:text-ink"}`}>
              {period.label}
            </button>
          ))}
        </div>
      </header>

      <section data-motion-block="1" aria-label="Indicadores principais" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {summaries.map((item) => (
          <KpiCard
            key={item.label}
            variant={item.variant}
            label={item.label}
            icon={item.icon}
            value={item.value}
            subtitle={item.detail}
            badge={
              typeof item.trend === "number" ? (
                <span data-motion="kpi-delta">
                  <StatusBadge
                    tone={item.trend >= 0 ? "success" : "danger"}
                    label={`${item.trend >= 0 ? "+" : "-"}${number.format(Math.abs(item.trend))}%`}
                  />
                </span>
              ) : undefined
            }
          />
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section data-motion-block="2" className="min-w-0 rounded-lg bg-surface p-4 sm:p-5" aria-labelledby="revenue-chart-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="revenue-chart-title" className="text-base font-semibold text-ink">Receita diária</h2>
              <p className="mt-1 text-xs text-ink-muted">Serviços avulsos e Clube de assinaturas</p>
            </div>
            <div className="flex gap-4 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-accent" />Avulso</span>
              <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-violet-500" />Clube</span>
            </div>
          </div>
          {daily.length === 0 ? (
            <div className="flex flex-col items-center py-14 text-center">
              <p className="text-sm text-ink-muted">Sem receita registrada neste período.</p>
              <Link href="/owner/finance" className="mt-3 cursor-pointer text-xs font-medium text-accent hover:underline">Ver financeiro</Link>
            </div>
          ) : (
            <>
              <div className="mt-7 flex h-52 items-end gap-1 border-b border-border-subtle px-1 sm:gap-2">
                {daily.map((point) => {
                  const services = point.servicesInCents / chartMax;
                  const club = point.clubInCents / chartMax;
                  return (
                    <div key={point.date} role="img" tabIndex={0}
                      aria-label={`${shortDate(point.date, locale)}: avulso ${formatMoney(point.servicesInCents)}, clube ${formatMoney(point.clubInCents)}`}
                      className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/50">
                      <div data-motion="bar-y" className="h-full w-1/2 max-w-5 origin-bottom rounded-t-[4px] bg-accent transition-transform duration-200" style={{ transform: `scaleY(${services === 0 ? 0 : Math.max(0.02, services)})` }} />
                      <div data-motion="bar-y" className="h-full w-1/2 max-w-5 origin-bottom rounded-t-[4px] bg-border-strong/60 transition-transform duration-200" style={{ transform: `scaleY(${club === 0 ? 0 : Math.max(0.02, club)})` }} />
                      <div role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-44 -translate-x-1/2 rounded-lg bg-ink p-3 text-xs text-surface shadow-lg group-hover:block group-focus:block">
                        <p className="mb-2 font-semibold">{dateLabel(point.date)}</p>
                        <p className="flex justify-between"><span>Avulso</span><span className="tabular-nums">{formatMoney(point.servicesInCents)}</span></p>
                        <p className="mt-1 flex justify-between"><span>Clube</span><span className="tabular-nums">{formatMoney(point.clubInCents)}</span></p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between text-xs text-ink-muted">
                <span>{shortDate(daily[0].date, locale)}</span>
                <span>{shortDate(daily[Math.floor(daily.length / 2)].date, locale)}</span>
                <span>{shortDate(daily[daily.length - 1].date, locale)}</span>
              </div>
            </>
          )}
        </section>

        <section data-motion-block="3" className="min-w-0 rounded-lg bg-surface p-4 sm:p-5" aria-labelledby="team-ranking-title">
          <div className="flex items-center justify-between">
            <div>
              <h2 id="team-ranking-title" className="text-base font-semibold text-ink">Equipe</h2>
              <p className="mt-1 text-xs text-ink-muted">Receita e atendimentos no período</p>
            </div>
            <Users className="size-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
          </div>
          {team.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-ink-muted">Nenhum atendimento no período.</p>
              <Link href="/owner/appointments" className="mt-2 inline-block cursor-pointer text-xs font-medium text-accent hover:underline">Abrir agenda</Link>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[390px] text-left text-xs">
                <thead className="text-xs text-ink-muted"><tr>
                  <th className="pb-2 font-medium">Profissional</th><th className="pb-2 text-right font-medium">Faturamento</th>
                  <th className="pb-2 text-right font-medium">Atend.</th><th className="pb-2 text-right font-medium">Comissão</th>
                </tr></thead>
                <tbody>{team.map((person, index) => {
                  const share = Math.max(0.04, Math.min(1, person.revenueInCents / teamMaxRevenue));
                  return (
                    <tr key={person.id} className="border-t border-border-subtle">
                      <td className="py-3 pr-2">
                        <div className="flex items-center">
                          <span className="mr-2 text-ink-muted tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                          <span className="font-medium text-ink">{person.name}</span>
                        </div>
                        <div className="mt-1.5 h-1 w-full max-w-36 overflow-hidden rounded-full bg-subtle">
                          <div
                            data-motion="bar"
                            className="h-full w-full origin-left rounded-full bg-accent/70 transition-transform duration-300"
                            style={{ transform: `scaleX(${share})` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 text-right font-medium text-ink tabular-nums">{fmtMoney(person.revenueInCents)}</td>
                      <td className="py-3 text-right text-ink-secondary tabular-nums">{fmtNumber(person.appointmentsCount)}</td>
                      <td className="py-3 text-right text-ink-secondary tabular-nums">{fmtMoney(person.commissionInCents)}</td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-border-subtle pt-4">
            <KpiCard
              size="compact"
              variant="warning"
              label="Satisfação média"
              icon={<Star className="size-3.5" aria-hidden="true" />}
              value={
                data.retention.averageRating == null ? (
                  <span className="text-sm font-medium text-ink-muted">Sem avaliações</span>
                ) : (
                  `${number.format(data.retention.averageRating)} / 5`
                )
              }
            />
            <KpiCard
              size="compact"
              variant="accent"
              label="Reativações"
              icon={<RefreshCw className="size-3.5" aria-hidden="true" />}
              value={fmtNumber(data.retention.churnReactivations)}
            />
          </div>
        </section>
      </div>

      {data.attendance.protectedRevenueInCents > 0 && <p className="flex items-center gap-2 text-xs text-ink-muted">
        <CalendarDays className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
        {fmtMoney(data.attendance.protectedRevenueInCents)} protegidos por sinal
      </p>}
      <Link href="/owner/appointments" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-16 focus:z-50 inline-flex items-center gap-2 rounded-md bg-surface px-3 py-2 text-sm font-medium text-ink shadow-lg">
        Abrir agenda<ArrowRight className="size-4" />
      </Link>
    </div>
  );
}
