"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowUpRight,
  Crown,
  LayoutGrid,
  List,
  Plus,
  Search,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KpiCard, KpiCardSkeleton } from "@/components/ui/kpi-card";
import { usePageMotionReady } from "@/components/ui/page-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/api-client";
import { formatPriceFromCents } from "@/lib/format";
import { clubLabel } from "@/lib/i18n/club";
import { useLocale } from "@/lib/i18n/locale-context";
import {
  getBillingClients,
  paymentError,
  type BillingClient,
  type ClubPlan,
  type ClubSubscription,
  type GatewaySettings,
  type PixRequest,
  type SubscriberStatus,
} from "@/lib/online-payments";
import type { Service } from "@/lib/types/service";
import { ClubEnrollmentDialog } from "./club-enrollment-dialog";
import { ClubPlanCard } from "./club-plan-card";
import { ClubPlanDialog, clubPrimary } from "./club-plan-dialog";
import { ClubSubscriberDrawer } from "./club-subscriber-drawer";
import { ClubSubscribersSection } from "./club-subscribers-section";
import { PixChargeDialog } from "./pix-charge-dialog";

type PlanStatusFilter = "all" | "active" | "inactive";
type PlanViewMode = "grid" | "list";

function Retry({ onRetry }: { onRetry: () => void }) {
  const { locale } = useLocale();
  const text = clubLabel(locale);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3">
      <p role="alert" className="text-sm text-[var(--status-danger-ink)]">
        {text("Não foi possível carregar estes dados.")}
      </p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        {text("Tentar novamente")}
      </Button>
    </div>
  );
}

function KpiSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @4xl:grid-cols-4">
      {[0, 1, 2, 3].map((idx) => (
        <KpiCardSkeleton key={idx} />
      ))}
    </div>
  );
}

function PlansSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 items-start gap-4 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-border-subtle bg-surface"
        >
          <Skeleton className="h-24 w-full rounded-none" />
          <div className="space-y-2.5 p-3.5">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-7 w-full rounded-lg" />
            <Skeleton className="h-8 w-full rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ClubPanel() {
  const { locale } = useLocale();
  const text = clubLabel(locale);
  const { session } = useSession();
  const { currency, timezone } = session.company;

  const [view, setView] = useState<"plans" | "subscribers">("plans");
  const [plans, setPlans] = useState<ClubPlan[]>();
  const [services, setServices] = useState<Service[]>([]);
  const [gateway, setGateway] = useState<GatewaySettings>();
  const [plansError, setPlansError] = useState(false);
  const [gatewayError, setGatewayError] = useState(false);
  const [plansRevision, setPlansRevision] = useState(0);

  // Carrega todas as assinaturas do clube para alimentar os 4 KPIs reais e a aba Assinantes.
  const [allSubscriptions, setAllSubscriptions] = useState<ClubSubscription[]>();
  const [clients, setClients] = useState<BillingClient[]>([]);
  const [subscriptionsError, setSubscriptionsError] = useState(false);
  const [subscriberRevision, setSubscriberRevision] = useState(0);
  const [subscriberFilter, setSubscriberFilter] = useState<SubscriberStatus | "">("");
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState<string | null>(null);

  // Controles da aba Planos (busca em tempo real, filtro de estado e alternador Grade/Lista)
  const [searchQuery, setSearchQuery] = useState("");
  const [planStatusFilter, setPlanStatusFilter] = useState<PlanStatusFilter>("all");
  const [viewMode, setViewMode] = useState<PlanViewMode>("grid");

  // Modais e ações
  const [planEditor, setPlanEditor] = useState<{ plan: ClubPlan | null }>();
  const [pendingTogglePlan, setPendingTogglePlan] = useState<ClubPlan | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [pix, setPix] = useState<PixRequest | null>(null);
  const [checkout, setCheckout] = useState<string | null>(null);
  const [statusError, setStatusError] = useState("");
  const [toggling, setToggling] = useState<string>();

  const activeEnrollablePlans = useMemo(
    () => plans?.filter((plan) => plan.active && plan.priceCents > 0) ?? [],
    [plans],
  );

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      apiRequest<ClubPlan[]>("/subscription-plans", { signal: controller.signal }),
      // A rota GET /services retorna { services: Service[] }; extrai com segurança para evitar lista vazia.
      apiRequest<Service[] | { services?: Service[] }>("/services", {
        signal: controller.signal,
      }),
    ]).then(
      ([newPlans, rawServices]) => {
        if (!controller.signal.aborted) {
          const normalizedServices = Array.isArray(rawServices)
            ? rawServices
            : Array.isArray(rawServices?.services)
              ? rawServices.services
              : [];
          setPlans(newPlans);
          setServices(normalizedServices);
        }
      },
      () => {
        if (!controller.signal.aborted) setPlansError(true);
      },
    );

    void apiRequest<GatewaySettings>("/payments/config", {
      signal: controller.signal,
    }).then(
      (result) => {
        if (!controller.signal.aborted) setGateway(result);
      },
      () => {
        if (!controller.signal.aborted) setGatewayError(true);
      },
    );

    return () => controller.abort();
  }, [plansRevision]);

  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<ClubSubscription[]>("/client-subscriptions", {
      signal: controller.signal,
    }).then(
      (rows) => {
        if (!controller.signal.aborted) {
          setAllSubscriptions(rows);
          setSubscriptionsError(false);
        }
      },
      () => {
        if (!controller.signal.aborted) setSubscriptionsError(true);
      },
    );
    // Enriquece a aba Assinantes com telefone e e-mail reais dos clientes sem bloquear a tela em caso de falha.
    void getBillingClients(controller.signal).then(
      (rows) => {
        if (!controller.signal.aborted) setClients(rows);
      },
      () => undefined,
    );
    return () => controller.abort();
  }, [subscriberRevision]);

  useEffect(() => {
    function refreshOnFocus() {
      setSubscriberRevision((n) => n + 1);
    }
    window.addEventListener("focus", refreshOnFocus);
    return () => window.removeEventListener("focus", refreshOnFocus);
  }, []);

  // Mapa rápido de planos para fallback de valor mensal caso alguma assinatura antiga não traga priceCents.
  const planPriceById = useMemo(() => {
    const map = new Map<string, number>();
    for (const plan of plans ?? []) {
      map.set(plan.id, plan.priceCents);
    }
    return map;
  }, [plans]);

  // Cálculo dos 4 KPIs exclusivamente com dados reais retornados pela API.
  const kpis = useMemo(() => {
    const totalPlans = plans?.length ?? 0;
    const activePlans = plans?.filter((p) => p.active).length ?? 0;
    const inactivePlans = totalPlans - activePlans;

    const subs = allSubscriptions ?? [];
    const activeSubs = subs.filter((s) => s.status === "ACTIVE");
    const pendingPaymentSubs = subs.filter((s) => s.status === "PENDING_PAYMENT");
    const pastDueSubs = subs.filter((s) => s.status === "PAST_DUE");
    const pendingTotalCount = pendingPaymentSubs.length + pastDueSubs.length;

    const getSubPrice = (sub: ClubSubscription) =>
      typeof sub.priceCents === "number" ? sub.priceCents : (planPriceById.get(sub.planId) ?? 0);

    const mrrCents = activeSubs.reduce((sum, sub) => sum + getSubPrice(sub), 0);
    const avgTicketCents =
      activeSubs.length > 0 ? Math.round(mrrCents / activeSubs.length) : 0;

    const pendingAmountCents = [...pendingPaymentSubs, ...pastDueSubs].reduce(
      (sum, sub) => sum + getSubPrice(sub),
      0,
    );

    return {
      totalPlans,
      activePlans,
      inactivePlans,
      totalSubscribers: subs.length,
      activeSubscribers: activeSubs.length,
      mrrCents,
      avgTicketCents,
      pendingTotalCount,
      pendingPaymentCount: pendingPaymentSubs.length,
      pastDueCount: pastDueSubs.length,
      pendingAmountCents,
    };
  }, [plans, allSubscriptions, planPriceById]);

  const serviceNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const service of services) {
      map.set(service.id, service.name);
    }
    return map;
  }, [services]);

  const filteredPlans = useMemo(() => {
    if (!plans) return [];
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase(locale);
    return plans.filter((plan) => {
      if (planStatusFilter === "active" && !plan.active) return false;
      if (planStatusFilter === "inactive" && plan.active) return false;
      if (!normalizedQuery) return true;
      const inName = plan.name.toLocaleLowerCase(locale).includes(normalizedQuery);
      const inDescription = (plan.description ?? "")
        .toLocaleLowerCase(locale)
        .includes(normalizedQuery);
      const inServices = plan.includedServiceIds.some((id) =>
        (serviceNameById.get(id) ?? "").toLocaleLowerCase(locale).includes(normalizedQuery),
      );
      return inName || inDescription || inServices;
    });
  }, [plans, searchQuery, planStatusFilter, locale, serviceNameById]);

  const clientsById = useMemo(() => {
    const map = new Map<string, BillingClient>();
    for (const client of clients) {
      map.set(client.id, client);
    }
    return map;
  }, [clients]);

  const selectedSubscription = useMemo(
    () =>
      selectedSubscriptionId
        ? (allSubscriptions?.find((sub) => sub.id === selectedSubscriptionId) ?? null)
        : null,
    [allSubscriptions, selectedSubscriptionId],
  );

  const selectedPlan = useMemo(
    () =>
      selectedSubscription
        ? plans?.find((plan) => plan.id === selectedSubscription.planId)
        : undefined,
    [plans, selectedSubscription],
  );

  function replacePlan(plan: ClubPlan) {
    setPlans((items) =>
      [...(items ?? []).filter((item) => item.id !== plan.id), plan].sort((a, b) =>
        a.name.localeCompare(b.name, locale),
      ),
    );
  }

  async function confirmTogglePlan() {
    if (!pendingTogglePlan || toggling) return;
    const target = pendingTogglePlan;
    setToggling(target.id);
    setStatusError("");
    try {
      const updated = await apiRequest<ClubPlan>(`/subscription-plans/${target.id}`, {
        method: "PATCH",
        body: { active: !target.active },
      });
      replacePlan(updated);
      toast.success(
        updated.active
          ? text("Plano reativado com sucesso.")
          : text("Plano desativado com sucesso."),
      );
      setPendingTogglePlan(null);
    } catch (error) {
      setStatusError(
        paymentError(error, text("Não foi possível atualizar o status do plano.")),
      );
      setPendingTogglePlan(null);
    } finally {
      setToggling(undefined);
    }
  }

  function showCharge(subscription: ClubSubscription, document?: string) {
    if (subscription.status === "ACTIVE" || subscription.status === "CANCELED") return;
    if (subscription.checkoutUrl?.startsWith("https://")) {
      setCheckout(subscription.checkoutUrl);
    } else if (
      subscription.paymentMethod === "PIX" &&
      subscription.paymentProvider !== "MERCADO_PAGO"
    ) {
      setPix({
        referenceType: "SUBSCRIPTION",
        referenceId: subscription.id,
        clientId: subscription.clientId,
        document,
      });
    }
  }

  function retryCatalog() {
    setPlansError(false);
    setGatewayError(false);
    setPlansRevision((n) => n + 1);
  }

  function retrySubscribers() {
    setSubscriptionsError(false);
    setSubscriberRevision((n) => n + 1);
  }

  const kpisLoading = (!plans && !plansError) || (!allSubscriptions && !subscriptionsError);
  const isInitialLoading = kpisLoading;
  const hasActivePlanFilters = searchQuery.trim().length > 0 || planStatusFilter !== "all";

  usePageMotionReady(!isInitialLoading);

  return (
    <div className="@container mx-auto w-full max-w-[1400px] space-y-6 lg:w-[90%] xl:w-[86%]">
      {/* 1. Cabeçalho limpo sem barra contenedora extra */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent/25 bg-accent-soft text-accent">
            <Crown className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              {text("Clube de Assinaturas")}
            </h1>
            <p className="text-sm text-ink-secondary">
              {text(
                "Gerencie os planos, os benefícios e os pagamentos recorrentes do clube.",
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:self-start">
          {view === "plans" ? (
            <Button
              type="button"
              className={clubPrimary}
              disabled={!plans || plansError}
              onClick={() => setPlanEditor({ plan: null })}
            >
              <Plus className="size-4" aria-hidden="true" />
              {text("Novo plano")}
            </Button>
          ) : (
            <Button
              type="button"
              className={clubPrimary}
              disabled={
                !activeEnrollablePlans.length ||
                !gateway ||
                gateway.paymentProvider === "NONE"
              }
              onClick={() => setEnrolling(true)}
            >
              <Plus className="size-4" aria-hidden="true" />
              {text("Vincular assinante")}
            </Button>
          )}
        </div>
      </header>

      {/* 2. Indicadores + Abas + Conteúdo sincronizados (skeleton completo até 100% dos dados reais) */}
      {isInitialLoading ? (
        <div className="space-y-6" aria-busy="true" aria-label={text("Clube de Assinaturas")}>
          <KpiSkeletonGrid />
          <div className="h-12 animate-pulse rounded-xl border border-border-subtle bg-surface" />
          <PlansSkeletonGrid />
        </div>
      ) : (
        <div className="space-y-6">
          <section
            data-motion-block="1"
            aria-label={text("Clube de Assinaturas")}
            className="grid grid-cols-1 gap-3 @sm:grid-cols-2 @4xl:grid-cols-4"
          >
            {/* KPI 1: Planos ativos */}
            <KpiCard
              variant="accent"
              label={text("Planos ativos")}
              icon={<Crown className="size-4" aria-hidden="true" />}
              value={
                plansError ? (
                  "—"
                ) : (
                  <span data-motion="count" className="tabular-nums">{kpis.activePlans}</span>
                )
              }
              subtitle={
                plansError
                  ? text("Não foi possível carregar estes dados.")
                  : kpis.inactivePlans > 0
                    ? `${kpis.inactivePlans} ${kpis.inactivePlans === 1 ? text("inativo") : text("inativos")} · ${kpis.totalPlans} ${text("no total")}`
                    : `${kpis.totalPlans} ${kpis.totalPlans === 1 ? text("plano") : text("planos")} ${text("no total")}`
              }
            />

            {/* KPI 2: Assinantes ativos */}
            <KpiCard
              variant="success"
              label={text("Assinantes ativos")}
              icon={<Users className="size-4" aria-hidden="true" />}
              value={
                subscriptionsError ? (
                  "—"
                ) : (
                  <span data-motion="count" className="tabular-nums">{kpis.activeSubscribers}</span>
                )
              }
              subtitle={
                subscriptionsError
                  ? text("Não foi possível carregar estes dados.")
                  : `${kpis.totalSubscribers} ${text("assinaturas")} ${text("no total")}`
              }
            />

            {/* KPI 3: Receita recorrente mensal (MRR) */}
            <KpiCard
              variant="accent"
              label={text("Receita recorrente (MRR)")}
              icon={<Wallet className="size-4" aria-hidden="true" />}
              value={
                subscriptionsError ? (
                  "—"
                ) : (
                  <span data-motion="count" className="tabular-nums">
                    {formatPriceFromCents(kpis.mrrCents, locale, currency)}
                  </span>
                )
              }
              subtitle={
                subscriptionsError
                  ? text("Não foi possível carregar estes dados.")
                  : kpis.activeSubscribers > 0
                    ? `${text("Ticket médio")} · ${formatPriceFromCents(kpis.avgTicketCents, locale, currency)}`
                    : text("Sem receita ativa")
              }
            />

            {/* KPI 4: Pagamentos pendentes */}
            <KpiCard
              variant={kpis.pendingTotalCount > 0 ? "warning" : "neutral"}
              valueTone={kpis.pendingTotalCount > 0 ? "warning" : "default"}
              label={text("Pagamentos pendentes")}
              icon={<AlertCircle className="size-4" aria-hidden="true" />}
              value={
                subscriptionsError ? (
                  "—"
                ) : (
                  <span data-motion="count" className="tabular-nums">{kpis.pendingTotalCount}</span>
                )
              }
              subtitle={
                subscriptionsError
                  ? text("Não foi possível carregar estes dados.")
                  : kpis.pendingTotalCount > 0
                    ? `${formatPriceFromCents(kpis.pendingAmountCents, locale, currency)} · ${kpis.pendingPaymentCount} ${text("aguardando")}, ${kpis.pastDueCount} ${text("em atraso")}`
                    : text("Tudo em dia")
              }
            />
          </section>

          {/* Bloco 2 (90ms): Navegação por abas com indicador inferior na cor de acento + busca/filtros */}
          <div data-motion-block="2" className="space-y-4">
        <div
          className="flex items-center gap-6 border-b border-border-subtle"
          role="tablist"
          aria-label={text("Área do clube")}
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "plans"}
            onClick={() => setView("plans")}
            className={[
              "relative -mb-px inline-flex cursor-pointer items-center gap-2 border-b-2 px-1 pb-3 text-sm font-semibold transition-colors",
              view === "plans"
                ? "border-[var(--accent-primary)] text-ink"
                : "border-transparent text-ink-secondary hover:text-ink",
            ].join(" ")}
          >
            <span>{text("Planos")}</span>
            {plans && (
              <span
                className={[
                  "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                  view === "plans"
                    ? "bg-accent-soft text-accent"
                    : "bg-subtle text-ink-secondary",
                ].join(" ")}
              >
                {plans.length}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={view === "subscribers"}
            onClick={() => setView("subscribers")}
            className={[
              "relative -mb-px inline-flex cursor-pointer items-center gap-2 border-b-2 px-1 pb-3 text-sm font-semibold transition-colors",
              view === "subscribers"
                ? "border-[var(--accent-primary)] text-ink"
                : "border-transparent text-ink-secondary hover:text-ink",
            ].join(" ")}
          >
            <span>{text("Assinantes")}</span>
            {allSubscriptions && (
              <span
                className={[
                  "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                  view === "subscribers"
                    ? "bg-accent-soft text-accent"
                    : "bg-subtle text-ink-secondary",
                ].join(" ")}
              >
                {allSubscriptions.length}
              </span>
            )}
          </button>
        </div>

        {/* Barra de busca, filtro de status e alternador Grade/Lista na aba Planos */}
        {view === "plans" && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative min-w-0 flex-1 basis-60">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={text("Buscar plano por nome, descrição ou serviço...")}
                className="block h-9 w-full rounded-xl border border-border-subtle bg-surface pr-8 pl-9 text-sm text-ink transition-colors placeholder:text-ink-muted focus:border-accent focus-visible:outline-2 focus-visible:outline-accent"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label={text("Limpar busca")}
                  onClick={() => setSearchQuery("")}
                  className="absolute top-1/2 right-2 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex max-w-full flex-wrap items-center gap-2">
              {/* Filtros por estado */}
              <div
                className="inline-flex max-w-full items-center gap-0.5 rounded-xl border border-border-subtle bg-subtle/60 p-0.5"
                role="group"
                aria-label={text("Status")}
              >
                {(
                  [
                    { key: "all", label: text("Todos") },
                    { key: "active", label: text("Ativos") },
                    { key: "inactive", label: text("Inativos") },
                  ] as const
                ).map((item) => {
                  const selected = planStatusFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPlanStatusFilter(item.key)}
                      className={[
                        "h-8 cursor-pointer whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-all",
                        selected
                          ? "bg-surface text-ink shadow-xs"
                          : "text-ink-secondary hover:text-ink",
                      ].join(" ")}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Alternador Grade / Lista */}
              <div
                className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-border-subtle bg-subtle/60 p-0.5"
                role="group"
                aria-label={text("Visualização em grade")}
              >
                <button
                  type="button"
                  aria-label={text("Visualização em grade")}
                  aria-pressed={viewMode === "grid"}
                  onClick={() => setViewMode("grid")}
                  className={[
                    "inline-flex size-8 cursor-pointer items-center justify-center rounded-lg transition-all",
                    viewMode === "grid"
                      ? "bg-surface text-accent shadow-xs"
                      : "text-ink-secondary hover:text-ink",
                  ].join(" ")}
                >
                  <LayoutGrid className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={text("Visualização em lista")}
                  aria-pressed={viewMode === "list"}
                  onClick={() => setViewMode("list")}
                  className={[
                    "inline-flex size-8 cursor-pointer items-center justify-center rounded-lg transition-all",
                    viewMode === "list"
                      ? "bg-surface text-accent shadow-xs"
                      : "text-ink-secondary hover:text-ink",
                  ].join(" ")}
                >
                  <List className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bloco 3 (180ms): Conteúdo da aba ativa */}
      <div data-motion-block="3">
      {view === "plans" ? (
        <section className="space-y-4">
          {statusError && (
            <p
              role="alert"
              className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-danger-ink)]"
            >
              {statusError}
            </p>
          )}

          {plansError ? (
            <Retry onRetry={retryCatalog} />
          ) : !plans ? (
            <PlansSkeletonGrid />
          ) : plans.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl border border-accent/25 bg-accent-soft text-accent">
                <Crown className="size-6" aria-hidden="true" />
              </span>
              <div className="max-w-md space-y-1">
                <p className="text-base font-semibold text-ink">
                  {text("Nenhum plano cadastrado.")}
                </p>
                <p className="text-sm text-ink-secondary">
                  {text(
                    "Crie seu primeiro plano de assinatura para começar a gerar receita recorrente.",
                  )}
                </p>
              </div>
              <Button
                type="button"
                className={clubPrimary}
                onClick={() => setPlanEditor({ plan: null })}
              >
                <Plus className="size-4" aria-hidden="true" />
                {text("Novo plano")}
              </Button>
            </div>
          ) : filteredPlans.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border-subtle bg-surface px-6 py-10 text-center">
              <p className="text-sm font-medium text-ink-secondary">
                {text("Nenhum plano encontrado com os filtros atuais.")}
              </p>
              {hasActivePlanFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setPlanStatusFilter("all");
                  }}
                >
                  {text("Limpar filtros")}
                </Button>
              )}
            </div>
          ) : (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 items-start gap-4 @xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4"
                  : "flex flex-col gap-3"
              }
            >
              {filteredPlans.map((plan) => (
                <ClubPlanCard
                  key={plan.id}
                  plan={plan}
                  services={services}
                  locale={locale}
                  currency={currency}
                  viewMode={viewMode}
                  toggling={toggling === plan.id}
                  onEdit={(selected) => setPlanEditor({ plan: selected })}
                  onRequestToggle={(selected) => setPendingTogglePlan(selected)}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-4">
          {(gatewayError || plansError) && <Retry onRetry={retryCatalog} />}
          {gateway?.paymentProvider === "NONE" && (
            <p className="rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm text-ink-secondary">
              {text("Configure um gateway para vincular assinantes.")}{" "}
              <Link
                className="cursor-pointer font-medium text-accent underline"
                href="/owner/finance/online-payments"
              >
                {text("Configurar pagamentos")}
              </Link>
            </p>
          )}
          {plans && !activeEnrollablePlans.length && (
            <p className="rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm text-ink-secondary">
              {text(
                "Cadastre um plano ativo com valor mensal para vincular assinantes.",
              )}
            </p>
          )}

          <ClubSubscribersSection
            subscriptions={allSubscriptions}
            subscriptionsError={subscriptionsError}
            plans={plans}
            clientsById={clientsById}
            locale={locale}
            currency={currency}
            timezone={timezone}
            statusFilter={subscriberFilter}
            selectedSubscriptionId={selectedSubscriptionId}
            canEnroll={Boolean(
              activeEnrollablePlans.length &&
                gateway &&
                gateway.paymentProvider !== "NONE",
            )}
            onStatusFilterChange={setSubscriberFilter}
            onSelectSubscription={(sub) => setSelectedSubscriptionId(sub.id)}
            onManageCharge={(sub) => showCharge(sub)}
            onOpenEnroll={() => setEnrolling(true)}
            onRetrySubscribers={retrySubscribers}
          />
        </section>
      )}
          </div>
        </div>
      )}

      {/* Drawer lateral com detalhes completos do assinante selecionado */}
      <ClubSubscriberDrawer
        subscription={selectedSubscription}
        plan={selectedPlan}
        client={
          selectedSubscription
            ? clientsById.get(selectedSubscription.clientId)
            : undefined
        }
        services={services}
        locale={locale}
        currency={currency}
        timezone={timezone}
        onClose={() => setSelectedSubscriptionId(null)}
        onManageCharge={(sub) => showCharge(sub)}
      />

      {/* Diálogo de confirmação antes de desativar/reativar plano */}
      <ConfirmDialog
        open={Boolean(pendingTogglePlan)}
        variant={pendingTogglePlan?.active ? "warning" : "default"}
        title={
          pendingTogglePlan?.active
            ? text("Deseja desativar este plano?")
            : text("Deseja reativar este plano?")
        }
        description={
          pendingTogglePlan?.active
            ? text(
                "Ao desativar o plano, ele deixará de aparecer para novas adesões. Assinantes já vinculados permanecem com seus registros preservados até o fim do ciclo.",
              )
            : text(
                "Ao reativar o plano, ele voltará a ficar disponível para novas adesões no clube e no portal público.",
              )
        }
        confirmLabel={
          pendingTogglePlan?.active
            ? text("Desativar plano")
            : text("Reativar plano")
        }
        cancelLabel={text("Cancelar")}
        busy={Boolean(toggling)}
        onConfirm={() => void confirmTogglePlan()}
        onCancel={() => {
          if (!toggling) setPendingTogglePlan(null);
        }}
      />

      {planEditor && (
        <ClubPlanDialog
          plan={planEditor.plan}
          services={services}
          currency={currency}
          onClose={() => setPlanEditor(undefined)}
          onSaved={(plan) => {
            replacePlan(plan);
            setPlanEditor(undefined);
            toast.success(text("Plano salvo com sucesso."));
          }}
        />
      )}

      {enrolling && gateway && (
        <ClubEnrollmentDialog
          plans={activeEnrollablePlans}
          gateway={gateway}
          onClose={() => setEnrolling(false)}
          onSaved={(subscription, document) => {
            setEnrolling(false);
            setSubscriberFilter("");
            setSubscriberRevision((n) => n + 1);
            showCharge(subscription, document);
          }}
        />
      )}

      {pix && (
        <PixChargeDialog
          request={pix}
          onClose={() => setPix(null)}
          onConfirmed={() => {
            setPix(null);
            setSubscriberRevision((n) => n + 1);
          }}
        />
      )}

      {checkout && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setCheckout(null);
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="pr-7 text-lg font-semibold">
                Mercado Pago
              </DialogTitle>
              <DialogDescription>
                {text(
                  "O assinante conclui a adesão no checkout. A lista é atualizada quando você retorna.",
                )}
              </DialogDescription>
            </DialogHeader>
            <a
              href={checkout}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 w-fit cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-accent"
            >
              <ArrowUpRight className="size-4" aria-hidden="true" />
              {text("Abrir checkout")}
            </a>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
