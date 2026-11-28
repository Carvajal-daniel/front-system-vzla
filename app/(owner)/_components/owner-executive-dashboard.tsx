"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CalendarDays, ChartNoAxesCombined, RefreshCw, Star, Users } from "lucide-react";
import Link from "next/link";
import { apiRequest } from "@/lib/api-client";
import { useSession } from "@/components/ui/auth-guard";
import { useLocale } from "@/lib/i18n/locale-context";
import { getTodayIsoDateInTimezone } from "@/lib/format";
import { usePrivacy } from "@/lib/privacy-context";
import { maskCurrency } from "@/components/ui/sensitive-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { useBarGrow, useCountUp, useReveal } from "@/lib/motion";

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
      <div className="h-28 animate-pulse rounded-lg bg-subtle" />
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

  const kpiGridRef = useRef<HTMLElement | null>(null);
  const revenueChartRef = useRef<HTMLDivElement | null>(null);
  const teamRankRef = useRef<HTMLDivElement | null>(null);
  const revenueValueRef = useRef<HTMLSpanElement | null>(null);
  const attendanceValueRef = useRef<HTMLSpanElement | null>(null);
  const subscribersValueRef = useRef<HTMLSpanElement | null>(null);
  const aiBookingsValueRef = useRef<HTMLSpanElement | null>(null);

  const hasData = Boolean(data);
  useReveal(kpiGridRef, { ready: hasData, y: 8, stagger: 0.04, maxItems: 8 });
  useBarGrow(revenueChartRef, {
    axis: "y",
    selector: "[data-motion-bar='revenue']",
    duration: 0.58,
    stagger: 0.015,
    ready: hasData && daily.length > 0,
  });
  useBarGrow(teamRankRef, {
    axis: "x",
    selector: "[data-motion-bar='rank']",
    duration: 0.45,
    stagger: 0.04,
    ready: hasData && team.length > 0,
  });

  useCountUp(revenueValueRef, data?.revenue.totalInCents ?? 0, {
    ready: hasData,
    disabled: hideSensitiveValues,
    format: (val) => maskCurrency(money.format(Math.round(val) / 100), hideSensitiveValues),
  });
  useCountUp(attendanceValueRef, data?.attendance.ratePercent ?? 0, {
    ready: hasData,
    format: (val) => `${number.format(val)}%`,
  });
  useCountUp(subscribersValueRef, data?.club.activeSubscribers ?? 0, {
    ready: hasData,
    format: (val) => number.format(Math.round(val)),
  });
  useCountUp(aiBookingsValueRef, data?.ai.whatsappBookings ?? 0, {
    ready: hasData,
    format: (val) => number.format(Math.round(val)),
  });

  if (loading && !data) return <Skeleton />;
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
      value: <span ref={revenueValueRef} className="tabular-nums">{formatMoney(data.revenue.totalInCents)}</span>,
      detail: <>Serviços {fmtMoney(data.revenue.servicesInCents)} <span className="px-1 text-ink-muted">·</span> Clube {fmtMoney(data.revenue.clubInCents)} <span className="px-1 text-ink-muted">·</span> Pix {fmtMoney(data.revenue.pixSignalsInCents)}</>,
      trend: data.revenue.changePercent,
    },
    {
      label: "Comparecimento",
      value: <span ref={attendanceValueRef} className="tabular-nums">{number.format(data.attendance.ratePercent)}%</span>,
      detail: <>{fmtNumber(data.attendance.noShowsAvoided)} faltas evitadas</>,
    },
    {
      label: "Assinantes ativos",
      value: <span ref={subscribersValueRef} className="tabular-nums">{number.format(data.club.activeSubscribers || 0)}</span>,
      detail: <>MRR {fmtMoney(data.club.mrrInCents)}</>,
    },
    {
      label: "Reservas pela IA",
      value: <span ref={aiBookingsValueRef} className="tabular-nums">{number.format(data.ai.whatsappBookings || 0)}</span>,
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
    <div className={`space-y-6 transition-opacity duration-200 ${loading ? "opacity-70" : "opacity-100"}`} aria-busy={loading}>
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

      <section ref={kpiGridRef} aria-label="Indicadores principais" className="grid grid-cols-2 divide-x divide-y divide-border-subtle overflow-hidden rounded-lg bg-surface sm:grid-cols-4 sm:divide-y-0">
        {summaries.map((item) => (
          <article key={item.label} data-motion-reveal className="min-w-0 px-3 py-3 sm:px-4 sm:py-4">
            <h2 className="truncate text-xs font-medium text-ink-muted">{item.label}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-lg font-semibold tracking-tight text-ink tabular-nums sm:text-xl">{item.value}</p>
              {typeof item.trend === "number" && (
                <StatusBadge
                  tone={item.trend >= 0 ? "success" : "danger"}
                  label={`${item.trend >= 0 ? "+" : "-"}${number.format(Math.abs(item.trend))}%`}
                />
              )}
            </div>
            <p className="mt-1 text-xs leading-4 text-ink-secondary">{item.detail}</p>
          </article>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section className="min-w-0 rounded-lg bg-surface p-4 sm:p-5" aria-labelledby="revenue-chart-title">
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
              <div ref={revenueChartRef} className="mt-7 flex h-52 items-end gap-1 border-b border-border-subtle px-1 sm:gap-2">
                {daily.map((point) => {
                  const services = point.servicesInCents / chartMax;
                  const club = point.clubInCents / chartMax;
                  return (
                    <div key={point.date} role="img" tabIndex={0}
                      aria-label={`${shortDate(point.date, locale)}: avulso ${formatMoney(point.servicesInCents)}, clube ${formatMoney(point.clubInCents)}`}
                      className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/50">
                      <div data-motion-bar="revenue" className="h-full w-1/2 max-w-5 origin-bottom rounded-t-sm bg-accent transition-transform duration-200" style={{ transform: `scaleY(${services === 0 ? 0 : Math.max(0.02, services)})` }} />
                      <div data-motion-bar="revenue" className="h-full w-1/2 max-w-5 origin-bottom rounded-t-sm bg-violet-500 transition-transform duration-200" style={{ transform: `scaleY(${club === 0 ? 0 : Math.max(0.02, club)})` }} />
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

        <section className="min-w-0 rounded-lg bg-surface p-4 sm:p-5" aria-labelledby="team-ranking-title">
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
            <div ref={teamRankRef} className="mt-5 overflow-x-auto">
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
                            data-motion-bar="rank"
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
          <div className="mt-4 grid grid-cols-2 divide-x divide-border-subtle border-t border-border-subtle pt-4">
            <div className="pr-3">
              <p className="flex items-center gap-1.5 text-xs text-ink-muted"><Star className="size-3.5" strokeWidth={1.75} />Satisfação média</p>
              <p className="mt-1 text-lg font-semibold text-ink tabular-nums">{data.retention.averageRating == null ? <span className="text-sm font-medium text-ink-muted">Sem avaliações</span> : `${number.format(data.retention.averageRating)} / 5`}</p>
            </div>
            <div className="pl-3">
              <p className="text-xs text-ink-muted">Reativações</p>
              <p className="mt-1 text-lg font-semibold text-ink tabular-nums">{fmtNumber(data.retention.churnReactivations)}</p>
            </div>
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
