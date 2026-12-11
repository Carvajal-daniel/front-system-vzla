"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Crown,
  Scissors,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import {
  getExecutiveDashboard,
  type ExecutiveDashboardResponse,
} from "@/lib/executive-dashboard";
import { getCurrencyFormatter } from "@/lib/format";
import { usePrivacy } from "@/lib/privacy-context";
import { KpiCard, KpiCardSkeleton } from "@/components/ui/kpi-card";
import { maskCurrency } from "@/components/ui/sensitive-value";

interface ExecutiveKpisSectionProps {
  from: string;
  to: string;
  preloadedData?: ExecutiveDashboardResponse | null;
}

export function ExecutiveKpisSection({ from, to, preloadedData }: ExecutiveKpisSectionProps) {
  const { hideSensitiveValues } = usePrivacy();
  const [fetchedData, setFetchedData] = useState<ExecutiveDashboardResponse | null>(null);
  const [loading, setLoading] = useState(() => preloadedData === undefined);
  const hasPreloaded = preloadedData !== undefined;
  const data = hasPreloaded ? preloadedData : fetchedData;

  useEffect(() => {
    if (hasPreloaded) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      void getExecutiveDashboard({ from, to }, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) setFetchedData(res);
        })
        .catch(() => {
          if (!controller.signal.aborted) setFetchedData(null);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [from, hasPreloaded, to]);

  if (!hasPreloaded && loading) {
    return (
      <section className="space-y-4">
        <div className="h-6 w-56 animate-pulse rounded-lg bg-subtle" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <KpiCardSkeleton key={item} />
          ))}
        </div>
      </section>
    );
  }

  if (!data) return null;

  const formatter = getCurrencyFormatter("pt-BR", data.currency);
  const fmt = (cents: number) =>
    maskCurrency(formatter.format(cents / 100), hideSensitiveValues);

  const { revenueSplit, depositConversion, attendanceComparison, upcomingRenewals7Days, rankings } =
    data;

  const clubPct = Math.min(100, Math.max(0, revenueSplit.clubSharePercent));
  const avulsaPct = Math.max(0, Math.round((100 - clubPct) * 10) / 10);

  return (
    <section aria-labelledby="executive-kpis-heading" className="space-y-4 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="executive-kpis-heading" className="text-base font-bold text-ink flex items-center gap-2">
            <TrendingUp className="size-4 text-accent" aria-hidden="true" />
            Indicadores Executivos (Clube VIP &amp; Anti-No-Show)
          </h2>
          <p className="text-xs text-ink-muted">
            Receita recorrente vs. avulsa, eficiência dos sinais, comparecimento e renovações dos próximos 7 dias.
          </p>
        </div>
      </div>

      {/* Linha 1: 3 KPIs Executivos */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Card 1: Receita Avulsa vs. MRR do Clube VIP */}
        <KpiCard
          variant="warning"
          label="Receita total · avulsa + MRR do Clube VIP"
          value={fmt(revenueSplit.totalRevenueInCents)}
          subtitle="Composição de receita, diferente do faturamento recebido no caixa."
          icon={<Crown className="size-4" aria-hidden="true" />}
        >
          <div className="mt-1 flex h-2 w-full overflow-hidden rounded-full bg-subtle">
            <div
              data-motion="bar"
              className="h-full origin-left bg-[var(--status-warning)]"
              style={{ width: `${clubPct}%` }}
              title={`MRR Clube VIP: ${clubPct}%`}
            />
            <div
              data-motion="bar"
              className="h-full origin-left bg-accent"
              style={{ width: `${avulsaPct}%` }}
              title={`Receita Avulsa: ${avulsaPct}%`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-border-subtle bg-subtle/50 px-2.5 py-2">
              <p className="text-xs font-medium text-ink-secondary">
                MRR Clube ({revenueSplit.activeSubscribersCount} ativos)
              </p>
              <p className="mt-0.5 font-bold tabular-nums text-ink">
                {fmt(revenueSplit.clubMrrInCents)}
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-subtle/50 px-2.5 py-2">
              <p className="text-xs font-medium text-ink-secondary">Serviços Avulsos</p>
              <p className="mt-0.5 font-bold tabular-nums text-ink">
                {fmt(revenueSplit.avulsaRevenueInCents)}
              </p>
            </div>
          </div>
        </KpiCard>

        {/* Card 2: Conversão de Sinais Anti-No-Show */}
        <KpiCard
          variant="success"
          label="Conversão de Sinais Anti-No-Show"
          value={`${depositConversion.conversionRatePercent.toFixed(1).replace(".", ",")}%`}
          icon={<ShieldCheck className="size-4" aria-hidden="true" />}
          subtitle={
            <>
              <strong className="text-ink">{depositConversion.confirmedCharges}</strong> de{" "}
              <strong className="text-ink">{depositConversion.totalCharges}</strong> cobranças de sinal confirmadas no período.
            </>
          }
        >
          <div className="mt-auto flex items-center justify-between rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs">
            <span className="text-ink-secondary">Total recebido em sinais</span>
            <span className="font-bold tabular-nums text-ink">
              {fmt(depositConversion.totalDepositedInCents)}
            </span>
          </div>
        </KpiCard>

        {/* Card 3: Taxa de Comparecimento (VIP vs. Avulsos) */}
        <KpiCard
          variant="accent"
          label="Taxa de Comparecimento"
          value={
            attendanceComparison.subscribers.ratePercent !== null
              ? `${attendanceComparison.subscribers.ratePercent.toFixed(1).replace(".", ",")}%`
              : "—"
          }
          subtitle="Assinantes VIP vs. Clientes Avulsos"
          icon={<CheckCircle2 className="size-4" aria-hidden="true" />}
        >
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-border-subtle bg-subtle/50 p-2.5">
              <p className="text-xs font-semibold text-ink">
                Clube VIP
              </p>
              <p className="mt-1 text-lg font-bold tabular-nums text-ink">
                {attendanceComparison.subscribers.ratePercent !== null
                  ? `${attendanceComparison.subscribers.ratePercent.toFixed(1).replace(".", ",")}%`
                  : <span className="text-xs font-medium text-ink-muted">Sem dados</span>}
              </p>
              <p className="text-xs text-ink-muted">
                {attendanceComparison.subscribers.completed} concl. · {attendanceComparison.subscribers.noShow} faltas
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-subtle/50 p-2.5">
              <p className="text-xs font-semibold text-ink-secondary">Avulsos</p>
              <p className="mt-1 text-lg font-bold tabular-nums text-ink">
                {attendanceComparison.avulsos.ratePercent !== null
                  ? `${attendanceComparison.avulsos.ratePercent.toFixed(1).replace(".", ",")}%`
                  : <span className="text-xs font-medium text-ink-muted">Sem dados</span>}
              </p>
              <p className="text-xs text-ink-muted">
                {attendanceComparison.avulsos.completed} concl. · {attendanceComparison.avulsos.noShow} faltas
              </p>
            </div>
          </div>
        </KpiCard>
      </div>

      {/* Linha 2: Previsão de Renovações (7 dias) + Ranking de Serviços/Profissionais */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Renovações Próximos 7 Dias */}
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <CalendarClock className="size-4 text-accent" aria-hidden="true" />
                  Previsão de Renovações (7 dias)
                </h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {upcomingRenewals7Days.totalCount} assinatura(s) prevista(s) ·{" "}
                  <strong className="text-ink tabular-nums">
                    {fmt(upcomingRenewals7Days.totalExpectedCents)}
                  </strong>
                </p>
              </div>
              <Link
                href="/owner/clube"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:border-accent hover:text-ink transition-colors"
              >
                Ver Clube
                <ArrowRight className="size-3" aria-hidden="true" />
              </Link>
            </div>

            {upcomingRenewals7Days.items.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border-subtle py-6 text-center text-xs text-ink-muted">
                Nenhuma assinatura do Clube VIP vence nos próximos 7 dias.
              </p>
            ) : (
              <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {upcomingRenewals7Days.items.map((item) => (
                  <li
                    key={item.subscriptionId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{item.clientName}</p>
                      <p className="truncate text-xs text-ink-muted">
                        {item.planName} ·{" "}
                        {item.daysRemaining <= 0
                          ? "Em período de tolerância"
                          : `Vence em ${item.daysRemaining} dia(s)`}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold tabular-nums text-accent">
                      {fmt(item.priceCents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </article>

        {/* Ranking de serviços */}
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-ink flex items-center gap-2">
            <Scissors className="size-4 text-accent" aria-hidden="true" /> Serviços mais procurados
          </h3>
          {rankings.services.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border-subtle py-6 text-center text-xs text-ink-muted">
                Nenhum serviço concluído no período selecionado.
              </p>
            ) : (
              <ol className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {rankings.services.map((svc, idx) => (
                  <li
                    key={svc.serviceId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full border border-border-subtle bg-subtle text-xs font-semibold text-ink">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">{svc.serviceName}</p>
                        <p className="text-xs text-ink-muted">
                          {svc.completedCount} concluído(s) · {svc.totalCount} total
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-bold tabular-nums text-ink">
                      {fmt(svc.revenueInCents)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
        </article>
      </div>
    </section>
  );
}
