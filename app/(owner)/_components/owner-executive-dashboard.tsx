"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, ChartNoAxesCombined, CircleDollarSign, Crown, RefreshCw, ShieldCheck, Sparkles, Star, Users } from "lucide-react";
import Link from "next/link";
import { apiRequest } from "@/lib/api-client";
import { useSession } from "@/components/ui/auth-guard";
import { useLocale } from "@/lib/i18n/locale-context";
import { getTodayIsoDateInTimezone } from "@/lib/format";
import { usePrivacy } from "@/lib/privacy-context";
import { maskCurrency } from "@/components/ui/sensitive-value";

type PeriodDays = 7 | 30 | 90;
type ExecutiveSummary = {
  currency: string;
  period: { from: string; to: string };
  revenue: { totalInCents: number; changePercent: number; servicesInCents: number; clubInCents: number; pixSignalsInCents: number; daily: Array<{ date: string; servicesInCents: number; clubInCents: number }> };
  attendance: { ratePercent: number; noShowsAvoided: number; protectedRevenueInCents: number };
  club: { activeSubscribers: number; mrrInCents: number };
  ai: { whatsappBookings: number; l0SavingsPercent: number };
  team: Array<{ id: string; name: string; revenueInCents: number; appointmentsCount: number; commissionInCents: number }>;
  retention: { averageRating: number | null; churnReactivations: number };
};

const periods: Array<{ days: PeriodDays; label: string }> = [{ days: 7, label: "7 dias" }, { days: 30, label: "30 dias" }, { days: 90, label: "90 dias" }];
const cardClass = "rounded-xl border border-border-subtle bg-surface p-5 transition-colors duration-200";

function dateOffset(date: string, amount: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() - amount);
  return value.toISOString().slice(0, 10);
}
function shortDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}
function Skeleton() {
  return <div className="space-y-6" aria-label="Carregando indicadores executivos" aria-busy="true">
    <div className="h-16 animate-pulse rounded-xl border border-border-subtle bg-surface" />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-40 animate-pulse rounded-xl border border-border-subtle bg-surface" />)}</div>
    <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]"><div className="h-80 animate-pulse rounded-xl border border-border-subtle bg-surface" /><div className="h-80 animate-pulse rounded-xl border border-border-subtle bg-surface" /></div>
  </div>;
}

export default function OwnerExecutiveDashboard() {
  const { session } = useSession();
  const { locale } = useLocale();
  const { hideSensitiveValues } = usePrivacy();
  const currency = session.company.currency ?? "BRL";
  const timezone = session.company.timezone;
  const [days, setDays] = useState<PeriodDays>(30);
  const [data, setData] = useState<ExecutiveSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const today = getTodayIsoDateInTimezone(timezone);
  const from = dateOffset(today, days - 1);
  const number = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }), [locale]);
  const money = useMemo(() => new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }), [locale, currency]);
  const formatMoney = (cents: number) => maskCurrency(money.format((cents || 0) / 100), hideSensitiveValues);
  const fmtMoney = (cents: number) => <span className="tabular-nums">{formatMoney(cents)}</span>;
  const fmtNumber = (value: number) => <span className="tabular-nums">{number.format(value || 0)}</span>;

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError(false);
    try {
      const result = await apiRequest<ExecutiveSummary>("/analytics/executive-summary", { query: { from, to: today }, signal });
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

  const chartMax = Math.max(1, ...(data?.revenue.daily ?? []).map((point) => point.servicesInCents + point.clubInCents));
  const team = [...(data?.team ?? [])].sort((a, b) => b.revenueInCents - a.revenueInCents);
  const dateLabel = (value: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));

  if (loading && !data) return <Skeleton />;
  if (error && !data) return <section className={`${cardClass} flex flex-col items-center py-14 text-center`}>
    <ChartNoAxesCombined className="mb-3 size-8 text-ink-muted" aria-hidden="true" />
    <h1 className="text-base font-semibold text-ink">Não foi possível carregar o dashboard</h1>
    <p className="mt-1 text-sm text-ink-muted">Tente novamente em alguns instantes.</p>
    <button type="button" onClick={() => void load()} className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 text-sm font-medium transition-colors duration-150 hover:bg-subtle focus-visible:outline-2 focus-visible:outline-accent"><RefreshCw className="size-4" />Tentar novamente</button>
  </section>;

  if (!data || (data.revenue.daily.length === 0 && team.length === 0)) return <section className={`${cardClass} flex flex-col items-center py-14 text-center`}>
    <CalendarDays className="mb-3 size-8 text-ink-muted" aria-hidden="true" />
    <h1 className="text-base font-semibold text-ink">Ainda não há dados neste período</h1>
    <p className="mt-1 text-sm text-ink-muted">Assim que houver atividade, seus indicadores aparecerão aqui.</p>
    <Link href="/owner/appointments" className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-ink transition-colors duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Abrir agenda<ArrowRight className="size-4" /></Link>
  </section>;

  const kpis = [
    { title: "Faturamento consolidado", value: fmtMoney(data.revenue.totalInCents), icon: CircleDollarSign, detail: <><span className="text-ink-secondary">Avulso {fmtMoney(data.revenue.servicesInCents)}</span><span className="text-ink-secondary">Clube {fmtMoney(data.revenue.clubInCents)}</span><span className="text-ink-secondary">Sinais Pix {fmtMoney(data.revenue.pixSignalsInCents)}</span></>, trend: data.revenue.changePercent },
    { title: "Taxa de comparecimento", value: `${number.format(data.attendance.ratePercent)}%`, icon: ShieldCheck, detail: <><span className="text-ink-secondary">{fmtNumber(data.attendance.noShowsAvoided)} faltas evitadas</span><span className="text-ink-secondary">{fmtMoney(data.attendance.protectedRevenueInCents)} protegidos por sinal</span></> },
    { title: "Clube de assinaturas", value: fmtNumber(data.club.activeSubscribers), icon: Crown, detail: <span className="text-ink-secondary">MRR estimado {fmtMoney(data.club.mrrInCents)}</span> },
    { title: "Conversões da IA", value: fmtNumber(data.ai.whatsappBookings), icon: Sparkles, detail: <span className="text-ink-secondary">Economia L0 <span className="tabular-nums">{number.format(data.ai.l0SavingsPercent)}%</span></span> },
  ];

  return <div className={`space-y-6 transition-opacity duration-200 ${loading ? "opacity-70" : "opacity-100"}`}>
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">Visão geral</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Dashboard executivo</h1><p className="mt-1 text-sm text-ink-secondary">Desempenho do negócio de {dateLabel(from)} a {dateLabel(today)}.</p></div>
      <div className="inline-flex w-fit rounded-lg border border-border-subtle bg-surface p-1" role="group" aria-label="Período do dashboard">
        {periods.map((period) => <button key={period.days} type="button" aria-pressed={days === period.days} onClick={() => setDays(period.days)} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${days === period.days ? "bg-ink text-surface" : "text-ink-secondary hover:bg-subtle hover:text-ink"}`}>{period.label}</button>)}
      </div>
    </header>

    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores principais">
      {kpis.map((kpi) => { const Icon = kpi.icon; return <article key={kpi.title} className={`${cardClass} ${loading ? "opacity-70" : ""}`}>
        <div className="flex items-center justify-between"><h2 className="text-sm font-medium text-ink-secondary">{kpi.title}</h2><Icon className="size-4 text-ink-muted" aria-hidden="true" /></div>
        <div className="mt-4 flex items-baseline gap-2"><p className="text-2xl font-semibold tracking-tight text-ink">{kpi.value}</p>{kpi.trend !== undefined && <span className={`inline-flex items-center gap-0.5 rounded-full border border-border-subtle bg-subtle/60 px-2 py-0.5 text-xs font-medium tabular-nums ${kpi.trend >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{kpi.trend >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{number.format(Math.abs(kpi.trend))}%</span>}</div>
        <div className="mt-4 flex flex-col gap-1.5 text-xs">{kpi.detail}</div>
      </article>; })}
    </section>

    <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
      <section className={cardClass} aria-labelledby="revenue-chart-title">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="revenue-chart-title" className="text-base font-semibold text-ink">Receita diária</h2><p className="mt-1 text-xs text-ink-muted">Serviços avulsos e Clube de assinaturas</p></div><div className="flex gap-4 text-xs text-ink-secondary"><span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-accent" />Avulso</span><span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-violet-500" />Clube</span></div></div>
        {data.revenue.daily.length === 0 ? <div className="flex flex-col items-center py-14 text-center"><p className="text-sm text-ink-muted">Sem receita registrada neste período.</p><Link href="/owner/finance" className="mt-3 cursor-pointer text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">Ver financeiro</Link></div> : <div className="mt-7 flex h-52 items-end gap-1 border-b border-border-subtle px-1 sm:gap-2">
          {data.revenue.daily.map((point) => <div key={point.date} className="group relative flex h-full min-w-0 flex-1 cursor-pointer items-end justify-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent" tabIndex={0} aria-label={`${shortDate(point.date, locale)}: avulso ${formatMoney(point.servicesInCents)}, clube ${formatMoney(point.clubInCents)}`}>
            <div className="h-full w-1/2 max-w-5 self-end rounded-t-sm bg-accent transition-[height] duration-200 ease-out" style={{ height: `${Math.max(point.servicesInCents ? 2 : 0, point.servicesInCents / chartMax * 100)}%` }} />
            <div className="h-full w-1/2 max-w-5 self-end rounded-t-sm bg-violet-500 transition-[height] duration-200 ease-out" style={{ height: `${Math.max(point.clubInCents ? 2 : 0, point.clubInCents / chartMax * 100)}%` }} />
            <div role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-44 -translate-x-1/2 rounded-lg border border-border-subtle bg-surface p-3 text-xs shadow-lg group-hover:block group-focus:block"><p className="mb-2 font-semibold text-ink">{dateLabel(point.date)}</p><p className="flex justify-between text-ink-secondary"><span>Avulso</span><span className="tabular-nums">{formatMoney(point.servicesInCents)}</span></p><p className="mt-1 flex justify-between text-ink-secondary"><span>Clube</span><span className="tabular-nums">{formatMoney(point.clubInCents)}</span></p></div>
          </div>)}
        </div>}
        {data.revenue.daily.length > 0 && <div className="mt-2 flex justify-between text-[11px] text-ink-muted"><span>{shortDate(data.revenue.daily[0].date, locale)}</span><span>{shortDate(data.revenue.daily[Math.floor(data.revenue.daily.length / 2)].date, locale)}</span><span>{shortDate(data.revenue.daily[data.revenue.daily.length - 1].date, locale)}</span></div>}
      </section>

      <section className={cardClass} aria-labelledby="team-ranking-title">
        <div className="flex items-center justify-between"><div><h2 id="team-ranking-title" className="text-base font-semibold text-ink">Equipe</h2><p className="mt-1 text-xs text-ink-muted">Faturamento e atendimentos no período</p></div><Users className="size-4 text-ink-muted" aria-hidden="true" /></div>
        {team.length === 0 ? <div className="py-10 text-center"><p className="text-sm text-ink-muted">Nenhum atendimento no período.</p><Link href="/owner/appointments" className="mt-2 inline-block cursor-pointer text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">Abrir agenda</Link></div> : <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[390px] text-left text-xs"><thead className="text-[11px] uppercase tracking-wide text-ink-muted"><tr><th className="pb-2 font-medium">Profissional</th><th className="pb-2 text-right font-medium">Faturamento</th><th className="pb-2 text-right font-medium">Atend.</th><th className="pb-2 text-right font-medium">Comissão</th></tr></thead><tbody>{team.map((person, index) => <tr key={person.id} className="border-t border-border-subtle"><td className="py-3 pr-2"><span className="mr-2 text-ink-muted tabular-nums">{String(index + 1).padStart(2, "0")}</span><span className="font-medium text-ink">{person.name}</span></td><td className="py-3 text-right font-medium text-ink tabular-nums">{fmtMoney(person.revenueInCents)}</td><td className="py-3 text-right text-ink-secondary tabular-nums">{fmtNumber(person.appointmentsCount)}</td><td className="py-3 text-right text-ink-secondary tabular-nums">{fmtMoney(person.commissionInCents)}</td></tr>)}</tbody></table></div>}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border-subtle pt-4"><div><p className="flex items-center gap-1.5 text-xs text-ink-muted"><Star className="size-3.5" />Satisfação média</p><p className="mt-1 text-lg font-semibold text-ink tabular-nums">{data.retention.averageRating == null ? "—" : `${number.format(data.retention.averageRating)} / 5`}</p></div><div><p className="flex items-center gap-1.5 text-xs text-ink-muted"><RefreshCw className="size-3.5" />Reativações</p><p className="mt-1 text-lg font-semibold text-ink tabular-nums">{fmtNumber(data.retention.churnReactivations)}</p></div></div>
      </section>
    </div>
  </div>;
}
