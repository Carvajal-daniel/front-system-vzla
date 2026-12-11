"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Check,
  ChevronDown,
  CircleDollarSign,
  CreditCard,
  HandCoins,
  MessageCircle,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api-client";
import { formatDateTimeInTimezone, formatPriceFromCents } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale-context";
import { sendInternalWhatsApp } from "@/lib/internal-whatsapp";
import { useSession } from "@/components/ui/auth-guard";
import { KpiCard, KpiCardSkeleton } from "@/components/ui/kpi-card";
import { usePageMotionReady } from "@/components/ui/page-motion";
import { SensitiveValue } from "@/components/ui/sensitive-value";
import type { Appointment } from "@/lib/types/appointment";
import type {
  CommissionReport,
  FinanceExpense,
  FinanceSummaryResponse,
} from "@/lib/types/finance";
import type { Collaborator } from "@/lib/types/team";

function shiftIsoDate(date: string, amount: number) {
  const [year, month, day] = date.split("-").map(Number);
  return formatIsoInTimezone(new Date(Date.UTC(year, month - 1, day + amount)), "UTC");
}

function formatShortDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${date}T12:00:00.000Z`));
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

interface PaymentSummaryItem {
  appointmentId: string;
  collectedInCents: number;
  openInCents: number;
}

interface RevenueBreakdownResponse {
  currency: string;
  period: { from: string; to: string };
  totalRevenueCents: number;
  byPaymentMethod: Array<{
    key: "PIX" | "CREDIT_CARD" | "DEBIT_CARD" | "TRANSFER" | "CASH";
    amountCents: number;
    percentage: number;
    count: number;
  }>;
  byOrigin: Array<{
    key: "AI_WHATSAPP" | "PORTAL_OR_MANUAL" | "SUBSCRIPTIONS" | "PACKAGES" | "PRODUCTS";
    amountCents: number;
    percentage: number;
    count: number;
  }>;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  PIX: "Pix",
  CREDIT_CARD: "Cartão de Crédito",
  DEBIT_CARD: "Cartão de Débito",
  TRANSFER: "Transferência",
  CASH: "Dinheiro",
};

const ORIGIN_LABELS: Record<string, string> = {
  AI_WHATSAPP: "Agendamentos via IA",
  PORTAL_OR_MANUAL: "Portal / Manual",
  SUBSCRIPTIONS: "Clube de Assinaturas",
  PACKAGES: "Pacotes",
  PRODUCTS: "Venda de Produtos",
};

export default function FinanceReportAnalyticsPage() {
  const { session } = useSession();
  const { locale, t } = useLocale();
  const timezone = session.company.timezone;
  const currency = session.company.currency ?? "BRL";

  const todayIso = useMemo(() => formatIsoInTimezone(new Date(), timezone), [timezone]);
  const [fromDate, setFromDate] = useState(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return formatIsoInTimezone(new Date(Date.UTC(y, m - 1, 1)), timezone);
  });
  const [toDate, setToDate] = useState(todayIso);
  const [periodPreset, setPeriodPreset] = useState<"today" | "7days" | "month" | "custom">("month");
  const [pendingTab, setPendingTab] = useState<"payables" | "debt">("payables");

  const [summary, setSummary] = useState<FinanceSummaryResponse | null>(null);
  const [revenueBreakdown, setRevenueBreakdown] = useState<RevenueBreakdownResponse | null>(null);
  const [commissionReport, setCommissionReport] = useState<CommissionReport | null>(null);
  const [expenses, setExpenses] = useState<FinanceExpense[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [paymentsMap, setPaymentsMap] = useState<Map<string, PaymentSummaryItem>>(new Map());
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const requestSeqRef = useRef(0);

  const collaboratorMap = useMemo(() => {
    const map = new Map<string, Collaborator>();
    for (const c of collaborators) map.set(c.id, c);
    return map;
  }, [collaborators]);

  const loadData = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    try {
      const fromIso = `${fromDate}T00:00:00.000Z`;
      const toIso = `${toDate}T23:59:59.999Z`;

      const [summaryRes, revenueRes, commsRes, expensesRes, appsRes, collabsRes] = await Promise.all([
        apiRequest<FinanceSummaryResponse>("/finance/summary", {
          query: { from: fromDate, to: toDate },
        }).catch(() => null),
        apiRequest<RevenueBreakdownResponse>("/analytics/revenue-breakdown", {
          query: { from: fromDate, to: toDate },
        }).catch(() => null),
        apiRequest<CommissionReport>("/finance/commissions", {
          query: { from: fromDate, to: toDate },
        }).catch(() => null),
        apiRequest<{ items: FinanceExpense[] } | FinanceExpense[]>("/finance/expenses", {
          query: { from: fromDate, to: toDate },
        }).catch(() => []),
        apiRequest<Appointment[]>("/appointments", {
          query: { from: fromIso, to: toIso },
        }).catch(() => []),
        apiRequest<{ collaborators: Collaborator[] } | Collaborator[]>("/collaborators").catch(
          () => [],
        ),
      ]);

      // Busca pagamentos de comandas antes de atualizar o estado para evitar números zerados intermediários
      const nextPaymentsMap = new Map<string, PaymentSummaryItem>();
      if (appsRes.length > 0) {
        const ids = appsRes.map((a) => a.id);
        const batches = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) =>
          ids.slice(i * 100, (i + 1) * 100).join(","),
        );
        const pList = await Promise.all(
          batches.map((batch) =>
            apiRequest<PaymentSummaryItem[]>("/finance/appointments/payment-summary", {
              query: { ids: batch },
            }).catch(() => []),
          ),
        );
        for (const item of pList.flat()) {
          nextPaymentsMap.set(item.appointmentId, item);
        }
      }

      if (seq !== requestSeqRef.current) return;
      setSummary(summaryRes);
      setRevenueBreakdown(revenueRes);
      setCommissionReport(commsRes);
      setExpenses(Array.isArray(expensesRes) ? expensesRes : expensesRes.items ?? []);
      setAppointments(appsRes);
      setCollaborators(Array.isArray(collabsRes) ? collabsRes : collabsRes.collaborators ?? []);
      setPaymentsMap(nextPaymentsMap);
    } catch {
      if (seq === requestSeqRef.current) {
        toast.error("Erro ao carregar dados analíticos de finanças.");
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setHasLoadedOnce(true);
        setLoading(false);
      }
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const isInitialLoading = !hasLoadedOnce;
  const isRefreshing = loading && hasLoadedOnce;

  usePageMotionReady(!isInitialLoading);

  const analyticsKpis = useMemo(() => {
    const accumulatedCommissionsCents =
      commissionReport?.professionals.reduce((sum, p) => sum + p.payableInCents, 0) ??
      summary?.summary?.realizedCommissionsInCents ??
      0;

    const totalOutflowsCents =
      expenses.filter((e) => e.status === "PAID").reduce((sum, e) => sum + e.amountCents, 0) +
      (commissionReport?.professionals.reduce((sum, p) => sum + p.deductionsInCents, 0) ?? 0);

    let openOrdersCount = 0;
    let closedOrdersCount = 0;

    for (const a of appointments) {
      if (a.status === "CANCELED") continue;
      const payment = paymentsMap.get(a.id);
      const openDebt = payment ? payment.openInCents : a.status === "COMPLETED" ? 0 : a.servicePriceInCentsSnapshot;
      if (openDebt > 0) {
        openOrdersCount += 1;
      } else {
        closedOrdersCount += 1;
      }
    }

    return {
      accumulatedCommissionsCents,
      totalOutflowsCents,
      openOrdersCount,
      closedOrdersCount,
    };
  }, [commissionReport, summary, expenses, appointments, paymentsMap]);

  const revenueByCollaborator = useMemo(() => {
    const map = new Map<string, { count: number; revenueCents: number }>();

    for (const a of appointments) {
      if (a.status === "CANCELED") continue;
      const entry = map.get(a.collaboratorId) ?? { count: 0, revenueCents: 0 };
      entry.count += 1;
      entry.revenueCents += a.servicePriceInCentsSnapshot;
      map.set(a.collaboratorId, entry);
    }

    return Array.from(map.entries())
      .map(([collabId, data]) => {
        const collab = collaboratorMap.get(collabId);
        return {
          id: collabId,
          name: collab?.name ?? "Profissional",
          avatarUrl: collab?.avatarUrl ?? null,
          specialty: collab?.specialty ?? "Geral",
          count: data.count,
          revenueCents: data.revenueCents,
          ticketAverageCents: data.count > 0 ? Math.round(data.revenueCents / data.count) : 0,
        };
      })
      .sort((a, b) => b.revenueCents - a.revenueCents);
  }, [appointments, collaboratorMap]);

  const pendingBills = useMemo(() => {
    return expenses
      .filter((e) => e.status !== "PAID")
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);
  }, [expenses]);

  const debitClients = useMemo(() => {
    const list: {
      appointmentId: string;
      clientName: string;
      clientPhone: string;
      serviceName: string;
      date: string;
      openDebtCents: number;
    }[] = [];

    for (const a of appointments) {
      if (a.status === "CANCELED") continue;
      const payment = paymentsMap.get(a.id);
      const openDebt = payment ? payment.openInCents : a.status === "COMPLETED" ? 0 : a.servicePriceInCentsSnapshot;

      if (openDebt > 0) {
        list.push({
          appointmentId: a.id,
          clientName: a.clientName,
          clientPhone: a.clientPhone,
          serviceName: a.serviceNameSnapshot,
          date: a.startsAt,
          openDebtCents: openDebt,
        });
      }
    }

    return list.sort((a, b) => b.openDebtCents - a.openDebtCents);
  }, [appointments, paymentsMap]);

  const debtTotalCents = debitClients.reduce((sum, client) => sum + client.openDebtCents, 0);
  const commissionsValue = commissionReport
    ? commissionReport.professionals.reduce((sum, person) => sum + person.payableInCents, 0)
    : summary?.summary.realizedCommissionsInCents ?? null;
  const resultValue = summary?.summary.realNetProfitInCents ?? null;
  const revenueValue = summary?.summary.realizedRevenueInCents ?? null;
  const maxRevenue = Math.max(0, ...revenueByCollaborator.map((person) => person.revenueCents));
  const periodLabel = `${formatShortDate(fromDate, locale)} – ${formatShortDate(toDate, locale)}`;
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

  return (
    <div className="w-full space-y-5">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-ink sm:text-2xl">
            <TrendingUp className="size-6 text-accent" /> Painel Financeiro
          </h2>
          <p className="mt-1 text-sm text-ink-muted">Faturamento, equipe e pendências no período.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-border-subtle bg-surface p-1" aria-label="Selecionar período">
            {([["today", "Hoje"], ["7days", "7 dias"], ["month", "Este mês"]] as const).map(([preset, label]) => (
              <button key={preset} type="button" onClick={() => setPreset(preset)} aria-pressed={periodPreset === preset}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${periodPreset === preset ? "bg-primary text-primary-foreground" : "text-ink-muted hover:bg-canvas hover:text-ink"}`}>
                {label}
              </button>
            ))}
            <details className="group relative">
              <summary onClick={() => setPeriodPreset("custom")} className={`flex cursor-pointer list-none items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold ${periodPreset === "custom" ? "bg-primary text-primary-foreground" : "text-ink-muted hover:bg-canvas hover:text-ink"}`}>
                Personalizado <ChevronDown size={13} />
              </summary>
              <div className="absolute right-0 z-20 mt-2 grid min-w-64 gap-3 rounded-xl border border-border-subtle bg-surface p-4 shadow-lg">
                <label className="grid gap-1 text-xs text-ink-muted">De<input type="date" value={fromDate} onChange={(event) => { setPeriodPreset("custom"); setFromDate(event.target.value); }} className="rounded-lg border border-border-subtle bg-canvas px-2 py-1.5 text-ink" /></label>
                <label className="grid gap-1 text-xs text-ink-muted">Até<input type="date" value={toDate} onChange={(event) => { setPeriodPreset("custom"); setToDate(event.target.value); }} className="rounded-lg border border-border-subtle bg-canvas px-2 py-1.5 text-ink" /></label>
              </div>
            </details>
          </div>
          <Link href="/owner/finance" className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-accent">
            Ir para Comandas <ExternalLink size={13} />
          </Link>
        </div>
      </header>
      <p className="text-xs text-ink-muted">Período: {periodLabel}</p>

      {isInitialLoading ? (
        <div className="space-y-5" aria-busy="true" aria-label="Carregando painel financeiro">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {[1, 2, 3, 4, 5].map((idx) => (
              <KpiCardSkeleton key={idx} />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="h-52 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
            <div className="h-52 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
            <div className="h-64 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
            <div className="h-64 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
          </div>
        </div>
      ) : (
        <div className={`space-y-5 transition-opacity duration-[250ms] ${isRefreshing ? "opacity-60" : "opacity-100"}`} aria-busy={isRefreshing}>
          <section data-motion-block="1" className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${resultValue !== null ? "xl:grid-cols-5" : "xl:grid-cols-4"}`} aria-label="Indicadores financeiros">
            <KpiCard
              variant="success"
              icon={<CircleDollarSign className="size-4" aria-hidden="true" />}
              label="Faturamento"
              value={revenueValue === null ? "—" : <SensitiveValue><span data-motion="count" className="tabular-nums">{formatPriceFromCents(revenueValue, locale, currency)}</span></SensitiveValue>}
              subtitle={`${analyticsKpis.closedOrdersCount} comandas fechadas`}
            />
            <KpiCard
              variant="accent"
              icon={<HandCoins className="size-4" aria-hidden="true" />}
              label="Comissões"
              value={commissionsValue === null ? "—" : <SensitiveValue><span data-motion="count" className="tabular-nums">{formatPriceFromCents(commissionsValue, locale, currency)}</span></SensitiveValue>}
              subtitle="Comissões no período"
            />
            <KpiCard
              variant={analyticsKpis.totalOutflowsCents > 0 ? "danger" : "neutral"}
              valueTone={analyticsKpis.totalOutflowsCents > 0 ? "danger" : "default"}
              icon={<TrendingUp className="size-4" aria-hidden="true" />}
              label="Saídas / sangrias"
              value={<SensitiveValue><span data-motion="count" className="tabular-nums">{formatPriceFromCents(analyticsKpis.totalOutflowsCents, locale, currency)}</span></SensitiveValue>}
              subtitle="Despesas pagas + vales"
            />
            <KpiCard
              variant={debtTotalCents > 0 ? "warning" : "neutral"}
              valueTone={debtTotalCents > 0 ? "danger" : "default"}
              icon={<CreditCard className="size-4" aria-hidden="true" />}
              label="Fiado em aberto"
              value={<SensitiveValue><span data-motion="count" className="tabular-nums">{formatPriceFromCents(debtTotalCents, locale, currency)}</span></SensitiveValue>}
              subtitle={`${debitClients.length} comandas`}
            />
            {resultValue !== null && (
              <KpiCard
                variant="accent"
                icon={<Wallet className="size-4" aria-hidden="true" />}
                label="Resultado"
                value={<SensitiveValue><span data-motion="count" className="tabular-nums">{formatPriceFromCents(resultValue, locale, currency)}</span></SensitiveValue>}
                subtitle={t.finance.netFormula}
              />
            )}
          </section>

          {/* Bloco 2 (90ms): Entradas por Meio de Pagamento e por Origem */}
          <section data-motion-block="2" className="grid grid-cols-1 gap-5 lg:grid-cols-2" aria-label="Detalhamento de entradas">
            <div className="min-w-0 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-ink">Entradas por meio de pagamento</h3>
                  <p className="mt-0.5 text-xs text-ink-muted">Participação por forma de recebimento no período</p>
                </div>
                <Link href="/owner/reports/expenses" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                  Saídas & Custos IA <ExternalLink size={12} />
                </Link>
              </div>
              <ul className="space-y-3">
                {(revenueBreakdown?.byPaymentMethod ?? []).map((item) => (
                  <li key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">{PAYMENT_METHOD_LABELS[item.key] ?? item.key}</span>
                      <span className="tabular-nums text-ink-secondary">
                        <strong className="font-semibold text-ink">
                          <SensitiveValue>{formatPriceFromCents(item.amountCents, locale, currency)}</SensitiveValue>
                        </strong>
                        {" · "}{item.percentage.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-border-subtle">
                      <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.min(100, item.percentage)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="min-w-0 rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-ink">Entradas por origem</h3>
                <p className="mt-0.5 text-xs text-ink-muted">Canais de receita: IA, Portal/Manual, Clube, Pacotes e Produtos</p>
              </div>
              <ul className="space-y-3">
                {(revenueBreakdown?.byOrigin ?? []).map((item) => (
                  <li key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">{ORIGIN_LABELS[item.key] ?? item.key}</span>
                      <span className="tabular-nums text-ink-secondary">
                        <strong className="font-semibold text-ink">
                          <SensitiveValue>{formatPriceFromCents(item.amountCents, locale, currency)}</SensitiveValue>
                        </strong>
                        {" · "}{item.percentage.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-border-subtle">
                      <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.min(100, item.percentage)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <div data-motion-block="3" className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
            <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-4 sm:px-5">
                <div><h3 className="text-sm font-bold text-ink">Desempenho por profissional</h3><p className="mt-1 text-xs text-ink-muted">Atendimentos, faturamento, ticket médio e comissão</p></div>
                <Link href="/owner/finance/commissions" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">Ver comissões <ExternalLink size={12} /></Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead className="text-[10px] uppercase tracking-wide text-ink-muted"><tr><th className="px-4 py-3 font-semibold sm:px-5">Profissional</th><th className="px-3 py-3 text-right font-semibold">Atend.</th><th className="px-3 py-3 text-right font-semibold">Faturado</th><th className="px-3 py-3 text-right font-semibold">Ticket médio</th><th className="px-3 py-3 text-right font-semibold">Comissão</th><th className="w-28 px-4 py-3 sm:px-5" aria-label="Proporção do faturamento" /></tr></thead>
                  <tbody className="divide-y divide-border-subtle">
                    {revenueByCollaborator.length === 0 ? <tr><td colSpan={6} className="px-5 py-6 text-center text-ink-muted">Nenhum atendimento no período.</td></tr> : revenueByCollaborator.map((person, index) => {
                  const commission = commissionReport?.professionals.find((item) => item.collaboratorId === person.id);
                  const width = maxRevenue > 0 ? (person.revenueCents / maxRevenue) * 100 : 0;
                  return <tr key={person.id} className="hover:bg-canvas/50"><td className="px-4 py-3 font-semibold text-ink sm:px-5"><span className="mr-2 text-ink-muted">{index + 1}.</span>{person.name}</td><td className="px-3 py-3 text-right tabular-nums text-ink-secondary">{person.count}</td><td className="px-3 py-3 text-right font-semibold tabular-nums text-ink"><SensitiveValue>{formatPriceFromCents(person.revenueCents, locale, currency)}</SensitiveValue></td><td className="px-3 py-3 text-right tabular-nums text-ink-secondary"><SensitiveValue>{formatPriceFromCents(person.ticketAverageCents, locale, currency)}</SensitiveValue></td><td className="px-3 py-3 text-right tabular-nums text-ink-secondary">{commission ? <SensitiveValue>{formatPriceFromCents(commission.payableInCents, locale, currency)}</SensitiveValue> : "—"}</td><td className="px-4 py-3 sm:px-5"><div className="h-1.5 w-full overflow-hidden rounded-full bg-border-subtle"><div className="h-full rounded-full bg-accent" style={{ width: `${width}%` }} /></div></td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface shadow-xs">
          <div className="flex border-b border-border-subtle p-2" role="tablist" aria-label="Pendências financeiras">
            <button type="button" role="tab" aria-selected={pendingTab === "payables"} onClick={() => setPendingTab("payables")} className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold ${pendingTab === "payables" ? "bg-primary text-primary-foreground" : "text-ink-muted hover:bg-canvas"}`}>A pagar</button>
            <button type="button" role="tab" aria-selected={pendingTab === "debt"} onClick={() => setPendingTab("debt")} className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold ${pendingTab === "debt" ? "bg-primary text-primary-foreground" : "text-ink-muted hover:bg-canvas"}`}>Fiado a receber</button>
          </div>
          {pendingTab === "payables" ? <div role="tabpanel" className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-ink">Contas a pagar</h3><Link href="/owner/finance/payables" className="text-xs font-semibold text-accent hover:underline">Ver todas</Link></div>
            {pendingBills.length === 0 ? <p className="flex items-center gap-2 py-3 text-xs text-ink-muted"><Check size={15} />Nenhuma conta pendente no período.</p> : <ul className="max-h-[420px] space-y-2 overflow-y-auto">{pendingBills.map((bill) => <li key={bill.id} className="flex items-center justify-between gap-3 border-b border-border-subtle py-2 last:border-0"><span className="min-w-0"><span className="block truncate text-xs font-medium text-ink">{bill.description}</span><span className="text-[10px] text-ink-muted">Vence {formatShortDate(bill.dueDate, locale)}</span></span><span className="shrink-0 text-xs font-semibold text-destructive"><SensitiveValue>{formatPriceFromCents(bill.amountCents, locale, currency)}</SensitiveValue></span></li>)}</ul>}
          </div> : <div role="tabpanel" className="p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-bold text-ink">Fiado a receber</h3><Link href="/owner/finance" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">Cobrar comandas <ExternalLink size={12} /></Link></div>
            {debitClients.length === 0 ? <p className="flex items-center gap-2 py-3 text-xs text-ink-muted"><Check size={15} />Nenhuma comanda em aberto.</p> : <ul className="max-h-[420px] space-y-2 overflow-y-auto">{debitClients.map((client) => {
              const digits = client.clientPhone.replace(/\D/g, "");
              return <li key={client.appointmentId} className="flex items-center justify-between gap-2 border-b border-border-subtle py-2 last:border-0"><span className="min-w-0"><span className="block truncate text-xs font-medium text-ink">{client.clientName}</span><span className="block truncate text-[10px] text-ink-muted">{client.serviceName} · {formatDateTimeInTimezone(client.date, timezone, locale).split(" ")[0]}</span></span><span className="flex shrink-0 flex-col items-end gap-1"><span className="text-xs font-semibold text-destructive"><SensitiveValue>{formatPriceFromCents(client.openDebtCents, locale, currency)}</SensitiveValue></span>{digits && <button type="button" aria-label={`Cobrar ${client.clientName} pelo WhatsApp`} onClick={() => void sendInternalWhatsApp({ to: client.clientPhone, content: `Olá ${client.clientName}! Identificamos um saldo pendente referente ao atendimento de ${client.serviceName}. Podemos enviar a chave Pix para regularizar?`, originModule: "CLIENTS", contactName: client.clientName })} className="inline-flex items-center gap-1 text-[10px] font-semibold text-accent hover:underline"><MessageCircle size={11} />Cobrar</button>}</span></li>;
            })}</ul>}
          </div>}
        </section>
          </div>
        </div>
      )}
    </div>
  );
}
