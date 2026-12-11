"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowRight, ArrowUp, Check, ChevronRight, Clock3, Crosshair, Loader2, Users } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { formatTimeInTimezone, getCurrencyFormatter, getTodayIsoDateInTimezone } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { useTheme } from "@/lib/theme-context";
import { useSession } from "@/components/ui/auth-guard";
import { usePrivacy } from "@/lib/privacy-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCard, KpiCardSkeleton } from "@/components/ui/kpi-card";
import { Modal } from "@/components/ui/modal";
import { usePageMotionReady } from "@/components/ui/page-motion";
import { maskCurrency } from "@/components/ui/sensitive-value";
import { appointmentStatusTone, StatusBadge } from "@/components/ui/status-badge";
import { getExecutiveDashboard, type ExecutiveDashboardResponse } from "@/lib/executive-dashboard";
import type { Appointment } from "@/lib/types/appointment";
import type { Collaborator } from "@/lib/types/team";
import type { FinanceSummaryResponse } from "@/lib/types/finance";
import { ExecutiveKpisSection } from "./executive-kpis-section";
import { GoalGauge, RevenueColumns, RevenueComparisonChart, revenueComparisonColors, smoothPath } from "./revenue-charts";

type GoalResponse = { monthlyGoalInCents: number; currency: FinanceSummaryResponse["currency"] };
type DashboardData = { current: FinanceSummaryResponse; previous: FinanceSummaryResponse; months: FinanceSummaryResponse[]; appointments: Appointment[]; collaborators: Collaborator[]; goal: GoalResponse; executive: ExecutiveDashboardResponse | null };
type DashboardPeriod = "week" | "month" | "30days";

const rankingBorders = [
  "border-[3px] border-amber-400 ring-2 ring-amber-400/30",
  "border-[3px] border-slate-300 ring-2 ring-slate-300/30",
  "border-[3px] border-amber-600 ring-2 ring-amber-600/30",
];

const dayInMs = 86_400_000;

const kpiTrends = {
  growth: { color: "var(--status-success)", bg: "var(--status-success-bg)", ink: "var(--status-success-ink)", icon: ArrowUp },
  decline: { color: "var(--status-danger)", bg: "var(--status-danger-bg)", ink: "var(--status-danger-ink)", icon: ArrowDown },
  stable: { color: "var(--ink-muted)", bg: "var(--status-neutral-bg)", ink: "var(--status-neutral-ink)", icon: null },
};

type RevenuePoint = { date: string; previousDate: string; dailyRevenue: number; current: number; previous: number };

function shiftMonth(year: number, month: number, offset: number) {
  const date = new Date(Date.UTC(year, month - 1 + offset, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}
function monthRange(year: number, month: number) {
  const mm = String(month).padStart(2, "0");
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(last).padStart(2, "0")}` };
}
function isoDateInTimezone(value: Date, timezone: string) {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(value);
  return `${p.find((x) => x.type === "year")?.value}-${p.find((x) => x.type === "month")?.value}-${p.find((x) => x.type === "day")?.value}`;
}
function percentChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

function dateKey(timestamp: number) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function comparisonWindow(data: DashboardData, today: number, period: DashboardPeriod) {
  if (period === "week") {
    const daysSinceMonday = (new Date(today).getUTCDay() + 6) % 7;
    const monday = today - daysSinceMonday * dayInMs;
    return { currentStart: monday, currentEnd: monday + 6 * dayInMs, previousStart: monday - 7 * dayInMs, previousEnd: monday - dayInMs };
  }
  if (period === "30days") {
    const currentStart = today - 29 * dayInMs;
    return { currentStart, currentEnd: today, previousStart: currentStart - 30 * dayInMs, previousEnd: currentStart - dayInMs };
  }
  return {
    currentStart: Date.parse(data.current.period.from),
    currentEnd: today,
    previousStart: Date.parse(data.previous.period.from),
    previousEnd: Date.parse(data.previous.period.to),
  };
}

function buildRevenueComparison(data: DashboardData, today: string, period: DashboardPeriod): RevenuePoint[] {
  const todayTimestamp = Date.parse(today);
  const { currentStart, currentEnd, previousStart, previousEnd } = comparisonWindow(data, todayTimestamp, period);
  const dailyRevenue = new Map(
    [...data.months.slice(0, -2), data.previous, data.current]
      .flatMap(({ series }) => series.map(({ date, realizedInCents }) => [date, realizedInCents] as const)),
  );
  let current = 0;
  let previous = 0;

  return Array.from({ length: (currentEnd - currentStart) / dayInMs + 1 }, (_, index) => {
    const currentDay = currentStart + index * dayInMs;
    const date = dateKey(currentDay);
    const previousDay = previousStart + index * dayInMs;
    const previousDate = dateKey(Math.min(previousDay, previousEnd));
    const daily = currentDay <= todayTimestamp ? (dailyRevenue.get(date) ?? 0) : 0;
    current += daily;
    if (previousDay <= previousEnd) previous += dailyRevenue.get(previousDate) ?? 0;
    return { date, previousDate, dailyRevenue: daily, current, previous };
  });
}

function Sparkline({ values }: { values: number[] }) {
  const samples = values.length < 2 ? [values[0] ?? 0, values[0] ?? 0] : values;
  const max = Math.max(1, ...samples);
  const points = samples.map((value, index) => [
    (index / (samples.length - 1)) * 320,
    39 - (value / max) * 32,
  ] as const);
  const path = smoothPath(points);
  return (
    <svg viewBox="0 0 320 48" preserveAspectRatio="none" className="h-14 w-full" aria-hidden="true">
      <path data-motion="sparkline-line" d={path} fill="none" stroke="var(--ink-secondary)" strokeWidth="1.75" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function CollaboratorAvatar({ name, url, locale, className = "" }: { name: string; url: string | null; locale: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase(locale);
  return (
    <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-subtle text-xs font-bold text-ink-secondary ${className}`}>
      {url && !failed ? <Image src={url} alt="" width={40} height={40} unoptimized className="h-full w-full object-cover" onError={() => setFailed(true)} /> : initials}
    </span>
  );
}

export function OwnerDashboard() {
  const { session } = useSession();
  const { locale, t } = useLocale();
  const { mode, palette } = useTheme();
  const { hideSensitiveValues } = usePrivacy();
  const router = useRouter();
  const searchParams = useSearchParams();
  const timezone = session.company.timezone;
  const currency = session.company.currency ?? "BRL";
  const comparisonColors = revenueComparisonColors(palette, mode);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const [periodFading, setPeriodFading] = useState(false);
  const periodTimerRef = useRef<number | null>(null);
  const [goalOpen, setGoalOpen] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const [savingGoal, setSavingGoal] = useState(false);
  const nowRange = useMemo(() => {
    const today = getTodayIsoDateInTimezone(timezone);
    const [year, month] = today.split("-").map(Number);
    return { today, ...monthRange(year, month), previous: monthRange(...Object.values(shiftMonth(year, month, -1)) as [number, number]) };
  }, [timezone]);

  const load = useCallback(async () => {
    setLoading(true); setError(false);
    try {
      // The paired 30-day windows start 59 days ago. Include one extra UTC day for the company timezone.
      const firstDay = new Date(Date.parse(nowRange.today) - 60 * dayInMs);
      const [current, previous, months, appointments, collabRaw, goal, executive] = await Promise.all([
        apiRequest<FinanceSummaryResponse>("/finance/summary", { query: { from: nowRange.from, to: nowRange.to } }),
        apiRequest<FinanceSummaryResponse>("/finance/summary", { query: { from: nowRange.previous.from, to: nowRange.previous.to } }),
        Promise.all(Array.from({ length: 6 }, (_, index) => {
          const [year, month] = nowRange.from.split("-").map(Number);
          const shifted = shiftMonth(year, month, index - 5);
          return apiRequest<FinanceSummaryResponse>("/finance/summary", { query: monthRange(shifted.year, shifted.month) });
        })),
        apiRequest<Appointment[]>("/appointments", { query: { from: firstDay.toISOString(), to: `${isoDateInTimezone(new Date(Date.now() + 30 * dayInMs), timezone)}T23:59:59.999Z` } }),
        apiRequest<{ collaborators: Collaborator[] } | Collaborator[]>("/collaborators"),
        apiRequest<GoalResponse>("/companies/me/monthly-goal").catch(() => ({
          monthlyGoalInCents: 0,
          currency,
        })),
        getExecutiveDashboard({ from: nowRange.from, to: nowRange.to }).catch(() => null),
      ]);
      const collaborators = Array.isArray(collabRaw) ? collabRaw : collabRaw.collaborators ?? [];
      setData({ current, previous, months, appointments, collaborators, goal, executive });
      setGoalInput(String(goal.monthlyGoalInCents / 100));
    } catch { setError(true); }
    finally { setLoading(false); }
  }, [nowRange, timezone, currency]);
  useEffect(() => {
    const appointmentId = searchParams.get("appointmentId");
    if (appointmentId) {
      router.replace(`/owner/appointments?appointmentId=${encodeURIComponent(appointmentId)}`);
      return;
    }
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, router, searchParams]);

  const saveGoal = async () => {
    const amount = Number(goalInput.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) return;
    setSavingGoal(true);
    try {
      const goal = await apiRequest<GoalResponse>("/companies/me/monthly-goal", { method: "PATCH", body: { monthlyGoalInCents: Math.round(amount * 100), currency } });
      setData((old) => old ? { ...old, goal } : old); setGoalOpen(false);
    } finally { setSavingGoal(false); }
  };

  useEffect(() => {
    if (!goalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setGoalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goalOpen]);

  const isInitialLoading = loading && !data;
  usePageMotionReady(!isInitialLoading && Boolean(data));

  const handlePeriodChange = (nextPeriod: DashboardPeriod) => {
    if (nextPeriod === period) return;
    if (periodTimerRef.current) window.clearTimeout(periodTimerRef.current);
    setPeriodFading(true);
    setPeriod(nextPeriod);
    periodTimerRef.current = window.setTimeout(() => {
      setPeriodFading(false);
      periodTimerRef.current = null;
    }, 250);
  };

  useEffect(() => {
    return () => {
      if (periodTimerRef.current) window.clearTimeout(periodTimerRef.current);
    };
  }, []);

  if (searchParams.has("appointmentId")) return null;
  if (isInitialLoading) return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3">{[1, 2, 3].map((x) => <KpiCardSkeleton key={x} />)}</div><div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]"><div className="space-y-4">{[1,2,3].map((x) => <div key={x} className="h-36 animate-pulse rounded-2xl border border-border-subtle bg-surface" />)}</div><div className="h-[35rem] animate-pulse rounded-2xl border border-border-subtle bg-surface" /></div></div>;
  if (error && !data) return <section className="rounded-2xl border border-border-subtle bg-surface p-8 text-center"><p className="text-sm text-ink-secondary">{t.dashboard.loadError}</p><button type="button" onClick={() => void load()} className="mt-3 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-ink">{t.common.retry}</button></section>;
  if (!data) return null;

  const summary = data.current.summary;
  const previousSummary = data.previous.summary;
  const monthlyRevenue = summary.realizedRevenueInCents;
  const upcoming = data.appointments.filter((a) => (a.status === "PENDING" || a.status === "CONFIRMED") && new Date(a.startsAt) >= new Date()).sort((a,b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 5);
  const completedByDay = new Map<string, number>();
  for (const appointment of data.appointments) {
    if (appointment.status !== "COMPLETED") continue;
    const date = isoDateInTimezone(new Date(appointment.startsAt), timezone);
    completedByDay.set(date, (completedByDay.get(date) ?? 0) + 1);
  }
  const comparison = buildRevenueComparison(data, nowRange.today, period);
  const comparisonTotal = comparison[comparison.length - 1];
  const days = comparison.map(({ date, dailyRevenue }) => ({
    revenue: dailyRevenue,
    completed: date <= nowRange.today ? (completedByDay.get(date) ?? 0) : 0,
  }));
  const revenue = period === "month" ? monthlyRevenue : comparisonTotal.current;
  const previousRevenue = period === "month" ? previousSummary.realizedRevenueInCents : comparisonTotal.previous;
  const completed = period === "month" ? summary.completedCount : days.reduce((total, day) => total + day.completed, 0);
  const previousCompleted = period === "month" ? previousSummary.completedCount : comparison.reduce(
    (total, { previousDate }) => total + (completedByDay.get(previousDate) ?? 0), 0,
  );
  const average = completed ? Math.round(revenue / completed) : 0;
  const previousAverage = previousCompleted ? Math.round(previousRevenue / previousCompleted) : 0;
  const rank = [...data.current.byCollaborator].sort((a, b) => b.realizedRevenueInCents - a.realizedRevenueInCents);
  const periodLabels = {
    week: { current: t.dashboard.thisWeek, previous: t.dashboard.previousWeek, change: t.dashboard.vsPreviousWeek },
    month: { current: t.dashboard.currentMonth, previous: t.dashboard.previousMonth, change: t.dashboard.vsPrevious },
    "30days": { current: t.dashboard.last30Days, previous: t.dashboard.previous30Days, change: t.dashboard.vsPrevious30Days },
  }[period];
  const comparisonLabels = {
    chart: t.dashboard.revenueComparison,
    current: periodLabels.current,
    previous: periodLabels.previous,
    today: t.dashboard.today,
    dayOne: t.dashboard.dayOne,
  };
  const displayCurrency = currency;
  const currencyFormat = getCurrencyFormatter(locale, displayCurrency, 0);
  const fmt = (value: number) => maskCurrency(currencyFormat.format(value / 100), hideSensitiveValues);
  const deltaFormat = new Intl.NumberFormat(locale, { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 });
  const smallDeltaFormat = new Intl.NumberFormat(locale, { style: "percent", signDisplay: "exceptZero", maximumSignificantDigits: 1 });
  const target = data.goal.monthlyGoalInCents ?? 0;
  const goalRatio = target > 0 ? monthlyRevenue / target : 0;
  const goalPercent = new Intl.NumberFormat(locale, { style: "percent" }).format(goalRatio);

  return <div className={`space-y-5 transition-opacity duration-[250ms] ${periodFading || loading ? "opacity-75" : "opacity-100"}`}>
    <div className="flex justify-end">
      <span className="rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-xs text-ink-secondary">
        {t.dashboard.updated}: <time dateTime={nowRange.today}>{new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(nowRange.today))}</time>
      </span>
    </div>

    <div data-motion-block="1" className="grid gap-3 sm:grid-cols-3">
      {[
        {
          label: period === "month" ? t.dashboard.revenue : t.dashboard.periodRevenue,
          value: fmt(revenue),
          delta: percentChange(revenue, previousRevenue),
          href: "/owner/finance",
          spark: days.map((day) => day.revenue),
          variant: "success" as const,
        },
        {
          label: t.dashboard.completed,
          value: new Intl.NumberFormat(locale).format(completed),
          delta: percentChange(completed, previousCompleted),
          href: "/owner/appointments",
          spark: days.map((day) => day.completed),
          variant: "accent" as const,
        },
        {
          label: t.dashboard.averageTicket,
          value: fmt(average),
          delta: percentChange(average, previousAverage),
          href: "/owner/finance",
          spark: days.map((day) => day.completed ? day.revenue / day.completed : 0),
          variant: "accent" as const,
        },
      ].map((kpi) => {
        const trend = kpiTrends[kpi.delta > 0 ? "growth" : kpi.delta < 0 ? "decline" : "stable"];
        const TrendIcon = trend.icon;
        const changeFormat = Math.abs(kpi.delta) < 0.1 ? smallDeltaFormat : deltaFormat;

        return (
          <KpiCard
            key={kpi.label}
            variant={kpi.variant}
            label={kpi.label}
            value={<span data-motion="count">{kpi.value}</span>}
            badge={
              <span
                data-motion="kpi-delta"
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs leading-4 font-semibold tabular-nums"
                title={periodLabels.change}
                style={{ backgroundColor: trend.bg, color: trend.ink }}
              >
                {TrendIcon && <TrendIcon aria-hidden="true" className="size-3" />}
                {changeFormat.format(kpi.delta / 100)}
                <span className="sr-only"> {periodLabels.change}</span>
              </span>
            }
          >
            <div className="mt-1">
              <Sparkline values={kpi.spark} />
            </div>
            <div className="border-t border-border-subtle/70 pt-2.5">
              <Link
                href={kpi.href}
                aria-label={`${t.dashboard.viewMoreDetails} · ${kpi.label}`}
                className="inline-flex items-center gap-1 rounded-sm text-xs font-semibold text-ink transition-colors hover:text-accent"
              >
                {t.dashboard.viewMoreDetails}
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </KpiCard>
        );
      })}
    </div>

    <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">
      <div data-motion-block="2" className="min-w-0 space-y-4">
        <section className="rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-surface via-surface to-indigo-500/[0.04] p-4 shadow-sm dark:border-indigo-400/25 dark:to-indigo-500/[0.09] sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-ink">{t.dashboard.revenueComparison}</h3>
              {period === "month" && <p className="mt-1 text-xs text-ink-secondary">{t.dashboard.revenueComparisonHint}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label={t.dashboard.revenueComparison} value={period} onChange={(event) => handlePeriodChange(event.target.value as DashboardPeriod)}
                className="h-9 rounded-lg border border-border-strong bg-surface px-2 text-xs text-ink">
                <option value="week">{t.dashboard.thisWeek}</option>
                <option value="month">{t.dashboard.thisMonth}</option>
                <option value="30days">{t.dashboard.last30Days}</option>
              </select>
              <button type="button" onClick={() => { setGoalInput(String(target / 100)); setGoalOpen(true); }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-border-strong hover:bg-subtle cursor-pointer">
                <Crosshair aria-hidden="true" className="size-3.5 text-accent" />{t.dashboard.setGoal}
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-ink-secondary">
            {(["current", "previous"] as const).map((key) => (
              <span key={key} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: comparisonColors[key] }} />{comparisonLabels[key]}
              </span>
            ))}
            <strong data-motion="count" className="ml-auto font-semibold text-ink tabular-nums">{fmt(comparisonTotal.current)}</strong>
          </div>
          <RevenueComparisonChart points={comparison} locale={locale} currency={displayCurrency} labels={comparisonLabels} period={period} colors={comparisonColors} today={nowRange.today} />
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="flex min-w-0 flex-col rounded-2xl border border-amber-500/20 bg-gradient-to-br from-surface via-surface to-amber-500/[0.04] p-4 shadow-sm dark:border-amber-400/25 dark:to-amber-500/[0.09] sm:p-5">
            <h3 className="font-bold text-ink">{t.dashboard.monthlyGoal}</h3>
            <p className="mt-1 text-xs text-ink-secondary">{t.dashboard.goalProgress}</p>
            <div className="flex flex-1 items-center py-4">
              <GoalGauge ratio={goalRatio} percentage={goalPercent} caption="" mode={mode} />
            </div>
            <p className="mb-3 text-center text-xs font-semibold text-ink-secondary">
              {goalPercent} · {target > monthlyRevenue ? `${t.dashboard.goalRemaining} ${fmt(target - monthlyRevenue)}` : t.dashboard.goalReached}
            </p>
            <dl className="grid grid-cols-2 gap-3 border-t border-border-subtle pt-3 text-xs">
              <div>
                <dt className="text-ink-secondary">{t.dashboard.reached}</dt>
                <dd className="mt-1 font-semibold break-words text-ink tabular-nums">{fmt(monthlyRevenue)}</dd>
              </div>
              <div className="text-right">
                <dt className="text-ink-secondary">{t.dashboard.target}</dt>
                <dd className="mt-1 font-semibold break-words text-ink tabular-nums">{target ? fmt(target) : t.dashboard.goalNotSet}</dd>
              </div>
            </dl>
          </section>
          <section className="min-w-0 rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-surface via-surface to-emerald-500/[0.04] p-4 shadow-sm dark:border-emerald-400/25 dark:to-emerald-500/[0.09] sm:p-5">
            <h3 className="font-bold text-ink">{t.dashboard.monthlyRevenue}</h3>
            <p className="mt-1 text-xs text-ink-secondary">{t.dashboard.lastSixMonths}</p>
            <RevenueColumns columns={data.months.map(({ period, summary }) => ({
              id: period.from,
              label: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(period.from)),
              shortLabel: new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(period.from)),
              amountInCents: summary.realizedRevenueInCents,
            }))} locale={locale} currency={displayCurrency} palette={palette} />
          </section>
        </div>
      </div>

      <aside data-motion-block="3" className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-1">
        <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-ink">{t.dashboard.staffRanking}</h3>
              <p className="mt-1 text-xs text-ink-secondary">{t.dashboard.employeeOfMonth}</p>
            </div>
            <span className="rounded-lg border border-border-subtle bg-subtle p-2 text-ink-secondary"><Users aria-hidden="true" className="size-4" /></span>
          </div>
          {rank.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-secondary">{t.dashboard.noRanking}</p>
          ) : (
            <ol role="list" className="mt-3 list-none divide-y divide-border-subtle">
              {rank.slice(0, 5).map((person, index) => (
                <li key={person.collaboratorId} className="flex items-center gap-2.5 py-2.5">
                  <CollaboratorAvatar name={person.name} url={person.avatarUrl} locale={locale} className={rankingBorders[index] ?? ""} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-ink">{person.name}</p>
                    <p className="truncate text-xs text-ink-secondary">{data.collaborators.find((collaborator) => collaborator.id === person.collaboratorId)?.specialty ?? t.common.specialty}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-xs font-bold text-ink">{fmt(person.realizedRevenueInCents)}</p>
                    <p className="text-xs text-ink-secondary">{person.completedCount} {t.dashboard.attendances} · {t.dashboard.commissionToPay}: {fmt(person.commissionToPayInCents)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold text-ink">{t.dashboard.upcomingAppointments}</h3>
              <p className="mt-1 text-xs text-ink-muted">{t.dashboard.nextAppointments}</p>
            </div>
            <span className="rounded-lg border border-border-subtle bg-subtle p-2 text-ink-secondary">
              <Clock3 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 space-y-2">
            {upcoming.map((appointment) => (
              <div key={appointment.id} className="rounded-xl border border-border-subtle bg-subtle/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink tabular-nums">
                    {new Intl.DateTimeFormat(locale, { day: "2-digit", month: "short", timeZone: timezone }).format(new Date(appointment.startsAt))} · {formatTimeInTimezone(appointment.startsAt, timezone, locale)}
                  </span>
                  <StatusBadge tone={appointmentStatusTone(appointment.status)} label={t.status[appointment.status]} />
                </div>
                <p className="mt-1 truncate text-xs font-bold text-ink">{appointment.clientName}</p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="max-w-[65%] truncate rounded-md border border-border-subtle bg-surface px-1.5 py-0.5 text-xs text-ink-secondary">{appointment.serviceNameSnapshot}</span>
                  <span className="truncate text-xs text-ink-muted">{data.collaborators.find((c) => c.id === appointment.collaboratorId)?.name ?? ""}</span>
                </div>
              </div>
            ))}
            {upcoming.length === 0 && <p className="py-5 text-center text-xs text-ink-muted">{t.dashboard.noUpcoming}</p>}
          </div>
          <Link href="/owner/appointments" className="mt-3 flex items-center justify-between rounded-lg border border-border-subtle px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-subtle">
            <span>{t.dashboard.openAgenda}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      </aside>
    </div>
    <ExecutiveKpisSection from={nowRange.from} to={nowRange.to} preloadedData={data.executive} />
    <Modal open={goalOpen} title={t.dashboard.goalModalTitle} maxWidth="max-w-md" onClose={() => setGoalOpen(false)}>
      <div className="space-y-4">
        <p className="text-xs text-ink-muted">{t.dashboard.goalModalHint}</p>
        <div className="space-y-1.5">
          <label htmlFor="monthly-goal" className="block text-xs font-semibold text-ink">{t.dashboard.goalAmount}</label>
          <div className="flex gap-2">
            <Input
              id="monthly-goal"
              type="number"
              min="1"
              step="0.01"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="h-10 min-w-0 flex-1 rounded-lg border-border-strong bg-surface px-3 font-mono text-sm text-ink tabular-nums"
            />
            <span className="inline-flex h-10 items-center rounded-lg border border-border-strong px-3 font-mono text-xs font-semibold text-ink">{currency}</span>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={() => setGoalOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="button" disabled={savingGoal} onClick={() => void saveGoal()}>
            {savingGoal ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            {t.common.save}
          </Button>
        </div>
      </div>
    </Modal>
  </div>;
}
