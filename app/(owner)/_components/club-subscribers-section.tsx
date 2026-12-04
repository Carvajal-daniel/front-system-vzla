"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { toast } from "sonner";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Eye,
  MoreHorizontal,
  Plus,
  QrCode,
  Search,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateInTimezone, formatPriceFromCents } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { clubLabel } from "@/lib/i18n/club";
import {
  providerLabels,
  resolveClubPlanCoverUrl,
  subscriberStatuses,
  type BillingClient,
  type ClubPlan,
  type ClubSubscription,
  type SubscriberStatus,
} from "@/lib/online-payments";
import {
  getSubscriberInitials,
  getSubscriptionChargeAction,
  SubscriberStatusBadge,
} from "./club-subscriber-drawer";
import { clubPrimary } from "./club-plan-dialog";

const PAGE_SIZES = [10, 25, 50] as const;

const STATUS_LABEL_KEYS = {
  ACTIVE: "Ativo",
  PAST_DUE: "Em atraso",
  SUSPENDED: "Suspenso",
  PENDING_PAYMENT: "Aguardando pagamento",
  CANCELED: "Cancelado",
} as const satisfies Record<SubscriberStatus, Parameters<ReturnType<typeof clubLabel>>[0]>;

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function getDueState(subscription: ClubSubscription): "overdue" | "soon" | null {
  if (subscription.status === "CANCELED") return null;
  if (subscription.status === "PAST_DUE") return "overdue";
  if (!subscription.currentPeriodEnd) return null;
  const dueMs = Date.parse(subscription.currentPeriodEnd);
  if (!Number.isFinite(dueMs)) return null;
  const diffDays = (dueMs - Date.now()) / 86_400_000;
  if (diffDays < 0) return "overdue";
  if (diffDays <= 5) return "soon";
  return null;
}

function PlanThumbnail({
  plan,
  planName,
}: {
  plan?: ClubPlan;
  planName: string;
}) {
  const resolved = resolveClubPlanCoverUrl(plan?.coverImageUrl);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(resolved && failedSrc !== resolved);

  return (
    <span
      className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border-subtle"
      style={
        !showImage
          ? {
              background:
                "linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 75%, var(--surface-subtle)) 0%, var(--surface-subtle) 100%)",
            }
          : undefined
      }
    >
      {showImage && resolved ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={resolved}
          alt={planName}
          onError={() => setFailedSrc(resolved)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Crown className="size-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
      )}
    </span>
  );
}

export interface ClubSubscribersSectionProps {
  subscriptions?: ClubSubscription[];
  subscriptionsError: boolean;
  plans?: ClubPlan[];
  clientsById: Map<string, BillingClient>;
  locale: Locale;
  currency: string;
  timezone: string;
  statusFilter: SubscriberStatus | "";
  selectedSubscriptionId: string | null;
  canEnroll: boolean;
  onStatusFilterChange: (status: SubscriberStatus | "") => void;
  onSelectSubscription: (subscription: ClubSubscription) => void;
  onManageCharge: (subscription: ClubSubscription) => void;
  onOpenEnroll: () => void;
  onRetrySubscribers: () => void;
}

export function ClubSubscribersSection({
  subscriptions,
  subscriptionsError,
  plans,
  clientsById,
  locale,
  currency,
  timezone,
  statusFilter,
  selectedSubscriptionId,
  canEnroll,
  onStatusFilterChange,
  onSelectSubscription,
  onManageCharge,
  onOpenEnroll,
  onRetrySubscribers,
}: ClubSubscribersSectionProps) {
  const text = clubLabel(locale);
  const [searchQuery, setSearchQuery] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [pageSize, setPageSize] = useState<(typeof PAGE_SIZES)[number]>(10);
  const [page, setPage] = useState(1);

  const planById = useMemo(() => {
    const map = new Map<string, ClubPlan>();
    for (const plan of plans ?? []) {
      map.set(plan.id, plan);
    }
    return map;
  }, [plans]);

  const filtered = useMemo(() => {
    if (!subscriptions) return undefined;
    const normalizedQuery = searchQuery.trim().toLocaleLowerCase(locale);
    return subscriptions.filter((sub) => {
      if (statusFilter && sub.status !== statusFilter) return false;
      if (planFilter && sub.planId !== planFilter) return false;
      if (!normalizedQuery) return true;
      const client = clientsById.get(sub.clientId);
      const haystack = [
        sub.clientName ?? client?.name ?? "",
        client?.phone ?? "",
        client?.email ?? "",
        sub.planName ?? planById.get(sub.planId)?.name ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase(locale);
      return haystack.includes(normalizedQuery);
    });
  }, [subscriptions, searchQuery, statusFilter, planFilter, locale, clientsById, planById]);

  const totalLoaded = subscriptions?.length ?? 0;
  const totalFiltered = filtered?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginated = useMemo(
    () => filtered?.slice(startIndex, startIndex + pageSize),
    [filtered, startIndex, pageSize],
  );

  const hasActiveFilters =
    searchQuery.trim().length > 0 || statusFilter !== "" || planFilter !== "";

  function clearFilters() {
    setSearchQuery("");
    onStatusFilterChange("");
    setPlanFilter("");
    setPage(1);
  }

  function exportCsv() {
    if (!filtered || filtered.length === 0) return;
    const headers = [
      text("Assinante"),
      text("Cliente"),
      text("Plano contratado"),
      text("Mensalidade"),
      text("Pagamento"),
      text("Provedor"),
      text("Limite mensal"),
      text("Vencimento"),
      text("Status"),
    ];

    const rows = filtered.map((sub) => {
      const client = clientsById.get(sub.clientId);
      const plan = planById.get(sub.planId);
      const priceCents =
        typeof sub.priceCents === "number" ? sub.priceCents : (plan?.priceCents ?? 0);
      const contact = [client?.phone, client?.email].filter(Boolean).join(" / ");
      const limitLabel = !plan
        ? "—"
        : plan.maxMonthlyUses === null
          ? text("Ilimitado")
          : `${plan.maxMonthlyUses} ${plan.maxMonthlyUses === 1 ? text("uso") : text("usos")}`;
      const dueLabel = sub.currentPeriodEnd
        ? formatDateInTimezone(sub.currentPeriodEnd, timezone, locale)
        : "—";

      return [
        sub.clientName ?? client?.name ?? "",
        contact,
        sub.planName ?? plan?.name ?? "",
        formatPriceFromCents(priceCents, locale, currency),
        sub.paymentMethod === "PIX" ? "Pix" : text("Cartão de crédito"),
        providerLabels[sub.paymentProvider],
        limitLabel,
        dueLabel,
        text(STATUS_LABEL_KEYS[sub.status]),
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    const csv = `\uFEFF${headers.map(escapeCsvCell).join(",")}\n${rows.join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `clube-assinantes-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(text("CSV exportado com sucesso."));
  }

  return (
    <div className="space-y-4">
      {/* 1. Barra de ferramentas integrada */}
      <div className="space-y-2.5 rounded-2xl border border-border-subtle bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Busca em tempo real */}
          <div className="relative min-w-0 flex-1 basis-60">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={text("Buscar por cliente, telefone, e-mail ou plano...")}
              className="block h-9 w-full rounded-xl border border-border-subtle bg-canvas pr-8 pl-9 text-sm text-ink transition-colors placeholder:text-ink-muted focus:border-accent focus-visible:outline-2 focus-visible:outline-accent"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={text("Limpar busca")}
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                className="absolute top-1/2 right-2 flex size-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-subtle hover:text-ink"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Filtro por status */}
          <select
            aria-label={text("Status")}
            value={statusFilter}
            onChange={(e) => {
              onStatusFilterChange(e.target.value as SubscriberStatus | "");
              setPage(1);
            }}
            className="h-9 max-w-full cursor-pointer rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-medium text-ink transition-colors focus:border-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            <option value="">{text("Todos os status")}</option>
            {subscriberStatuses.map((status) => (
              <option key={status} value={status}>
                {text(STATUS_LABEL_KEYS[status])}
              </option>
            ))}
          </select>

          {/* Filtro por plano contratado */}
          <select
            aria-label={text("Plano contratado")}
            value={planFilter}
            onChange={(e) => {
              setPlanFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 max-w-full cursor-pointer rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-medium text-ink transition-colors focus:border-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            <option value="">{text("Todos os planos")}</option>
            {(plans ?? []).map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name}
              </option>
            ))}
          </select>

          {/* Exportação CSV (o botão + Vincular assinante permanece no cabeçalho superior da página) */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!filtered || filtered.length === 0}
            onClick={exportCsv}
            className="h-9 cursor-pointer sm:ml-auto"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>{text("Exportar CSV")}</span>
          </Button>
        </div>

        {/* Contador dinâmico + botão limpar filtros */}
        {subscriptions && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/70 pt-2 text-xs text-ink-secondary">
            <p className="tabular-nums">
              {hasActiveFilters
                ? `${totalFiltered} ${text("de")} ${totalLoaded} ${totalLoaded === 1 ? text("assinante") : text("assinantes")}`
                : `${totalLoaded} ${totalLoaded === 1 ? text("assinante") : text("assinantes")} ${text("no total")}`}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
              >
                <X className="size-3" aria-hidden="true" />
                {text("Limpar filtros")}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. Conteúdo principal: Erro / Loading / Vazio / Tabela (Desktop) + Cards (Mobile) */}
      {subscriptionsError ? (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3">
          <p role="alert" className="text-sm text-[var(--status-danger-ink)]">
            {text("Não foi possível carregar estes dados.")}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onRetrySubscribers}>
            {text("Tentar novamente")}
          </Button>
        </div>
      ) : !filtered || !paginated ? (
        <div className="space-y-2.5 rounded-2xl border border-border-subtle bg-surface p-4">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="flex items-center gap-3 py-1.5">
              <Skeleton className="size-9 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-1/3" />
                <Skeleton className="h-3 w-1/4" />
              </div>
              <Skeleton className="hidden h-5 w-24 md:block" />
              <Skeleton className="hidden h-5 w-20 md:block" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      ) : totalLoaded === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-[var(--accent-primary)]/25 bg-accent-soft text-[var(--accent-primary)]">
            <Users className="size-6" aria-hidden="true" />
          </span>
          <div className="max-w-md space-y-1">
            <p className="text-base font-semibold text-ink">
              {text("Nenhum assinante cadastrado.")}
            </p>
            <p className="text-sm text-ink-secondary">
              {text(
                "Vincule clientes a um plano ativo para acompanhar cobranças e benefícios do clube.",
              )}
            </p>
          </div>
          <Button
            type="button"
            className={clubPrimary}
            disabled={!canEnroll}
            onClick={onOpenEnroll}
          >
            <Plus className="size-4" aria-hidden="true" />
            {text("Vincular assinante")}
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border-subtle bg-surface px-6 py-10 text-center">
          <p className="text-sm font-medium text-ink-secondary">
            {text("Nenhum assinante encontrado com os filtros atuais.")}
          </p>
          {hasActiveFilters && (
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              {text("Limpar filtros")}
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Tabela administrativa (Desktop) */}
          <div className="hidden overflow-hidden rounded-2xl border border-border-subtle bg-surface md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-subtle bg-subtle/55 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 pr-2.5 pl-3.5">{text("Assinante")}</th>
                    <th className="px-2.5 py-2.5">{text("Plano contratado")}</th>
                    <th className="px-2.5 py-2.5 text-right">{text("Mensalidade")}</th>
                    <th className="px-2.5 py-2.5">{text("Pagamento")}</th>
                    <th className="px-2.5 py-2.5">{text("Utilização")}</th>
                    <th className="px-2.5 py-2.5">{text("Vencimento")}</th>
                    <th className="px-2.5 py-2.5">{text("Status")}</th>
                    <th className="py-2.5 pr-3.5 pl-2 text-right">{text("Ações")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/80">
                  {paginated.map((sub) => {
                    const client = clientsById.get(sub.clientId);
                    const plan = planById.get(sub.planId);
                    const clientName = sub.clientName || client?.name || "—";
                    const contact = client?.phone || client?.email || null;
                    const planName = sub.planName || plan?.name || text("Plano indisponível");
                    const priceCents =
                      typeof sub.priceCents === "number"
                        ? sub.priceCents
                        : (plan?.priceCents ?? 0);
                    const dueState = getDueState(sub);
                    const { canCharge, isCheckout } = getSubscriptionChargeAction(sub);
                    const isSelected = selectedSubscriptionId === sub.id;

                    return (
                      <tr
                        key={sub.id}
                        onClick={() => onSelectSubscription(sub)}
                        className={[
                          "group cursor-pointer transition-colors",
                          isSelected
                            ? "bg-accent-soft/60"
                            : "hover:bg-subtle/55",
                        ].join(" ")}
                      >
                        {/* 1. Assinante */}
                        <td className="max-w-[190px] py-2.5 pr-2.5 pl-3.5">
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-primary)]/20 text-[11px] font-bold text-[var(--accent-primary)]"
                              style={{
                                background:
                                  "color-mix(in srgb, var(--accent-primary) 10%, var(--surface-elevated))",
                              }}
                            >
                              {getSubscriberInitials(clientName)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-ink" title={clientName}>
                                {clientName}
                              </p>
                              <p
                                className="truncate text-[11px] text-ink-muted"
                                title={contact ?? text("Sem contato cadastrado")}
                              >
                                {contact ?? text("Sem contato cadastrado")}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* 2. Plano contratado */}
                        <td className="max-w-[155px] px-2.5 py-2.5">
                          <div className="flex min-w-0 items-center gap-2">
                            <PlanThumbnail plan={plan} planName={planName} />
                            <span className="truncate text-xs font-medium text-ink" title={planName}>
                              {planName}
                            </span>
                          </div>
                        </td>

                        {/* 3. Mensalidade */}
                        <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                          <span className="text-xs font-semibold tabular-nums text-ink">
                            {formatPriceFromCents(priceCents, locale, currency)}
                          </span>
                          <span className="ml-0.5 text-[11px] text-ink-muted">
                            {text("/mês")}
                          </span>
                        </td>

                        {/* 4. Método de pagamento */}
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary">
                            {sub.paymentMethod === "PIX" ? (
                              <QrCode
                                className="size-3.5 shrink-0 text-[var(--accent-primary)]"
                                aria-hidden="true"
                              />
                            ) : (
                              <CreditCard
                                className="size-3.5 shrink-0 text-[var(--accent-primary)]"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {sub.paymentMethod === "PIX"
                                ? "Pix"
                                : text("Cartão de crédito")}
                            </span>
                          </span>
                        </td>

                        {/* 5. Utilização (regra real do plano, sem inventar consumo) */}
                        <td className="max-w-[130px] px-2.5 py-2.5">
                          {!plan ? (
                            <span className="text-xs text-ink-muted">—</span>
                          ) : plan.maxMonthlyUses === null ? (
                            <div className="min-w-0 space-y-0.5">
                              <span className="block truncate text-xs font-medium text-ink">
                                {text("Ilimitado")}
                              </span>
                              <p className="truncate text-[11px] text-ink-muted">
                                {text("Sem limite de usos")}
                              </p>
                            </div>
                          ) : (
                            <div className="min-w-0 space-y-0.5">
                              <span className="block truncate text-xs font-medium tabular-nums text-ink">
                                {text("Máx.")} {plan.maxMonthlyUses}{" "}
                                {plan.maxMonthlyUses === 1 ? text("uso") : text("usos")}{" "}
                                {text("por mês")}
                              </span>
                              <p
                                className="truncate text-[11px] text-ink-muted"
                                title={text("Consumo não informado pela API")}
                              >
                                {text("Consumo não informado pela API")}
                              </p>
                            </div>
                          )}
                        </td>

                        {/* 6. Vencimento */}
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <div className="space-y-0.5">
                            <p className="text-xs font-medium tabular-nums text-ink">
                              {sub.currentPeriodEnd
                                ? formatDateInTimezone(sub.currentPeriodEnd, timezone, locale)
                                : "—"}
                            </p>
                            {dueState === "overdue" && (
                              <span className="inline-block text-[11px] font-semibold text-[var(--status-danger-ink)]">
                                {text("Vencido")}
                              </span>
                            )}
                            {dueState === "soon" && (
                              <span className="inline-block text-[11px] font-semibold text-[var(--status-warning-ink)]">
                                {text("Vence em breve")}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 7. Status */}
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          <SubscriberStatusBadge status={sub.status} locale={locale} />
                        </td>

                        {/* 8. Ações (Menu contextual ...) */}
                        <td
                          className="py-2.5 pr-3.5 pl-2 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Menu.Root>
                            <Menu.Trigger
                              aria-label={text("Mais ações")}
                              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-ink-secondary transition-colors hover:border-border-subtle hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                            >
                              <MoreHorizontal className="size-4" aria-hidden="true" />
                            </Menu.Trigger>
                            <Menu.Portal>
                              <Menu.Positioner
                                side="bottom"
                                align="end"
                                sideOffset={6}
                                className="z-50"
                              >
                                <Menu.Popup className="min-w-48 rounded-xl border border-border-subtle bg-surface p-1 text-ink shadow-lg outline-none">
                                  <Menu.Item
                                    onClick={() => onSelectSubscription(sub)}
                                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none transition-colors data-[highlighted]:bg-subtle"
                                  >
                                    <Eye
                                      className="size-3.5 text-[var(--accent-primary)]"
                                      aria-hidden="true"
                                    />
                                    {text("Ver detalhes")}
                                  </Menu.Item>

                                  {canCharge && (
                                    <Menu.Item
                                      onClick={() => onManageCharge(sub)}
                                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink outline-none transition-colors data-[highlighted]:bg-subtle"
                                    >
                                      {isCheckout ? (
                                        <ArrowUpRight
                                          className="size-3.5 text-[var(--status-warning-ink)]"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <QrCode
                                          className="size-3.5 text-[var(--status-warning-ink)]"
                                          aria-hidden="true"
                                        />
                                      )}
                                      {isCheckout
                                        ? text("Abrir checkout")
                                        : text("Gerenciar Pix / QR Code")}
                                    </Menu.Item>
                                  )}

                                  <Menu.Item
                                    render={
                                      <Link href={`/owner/clients/${sub.clientId}`} />
                                    }
                                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-ink-secondary outline-none transition-colors data-[highlighted]:bg-subtle data-[highlighted]:text-ink"
                                  >
                                    <ExternalLink
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                    {text("Ver perfil do cliente")}
                                  </Menu.Item>
                                </Menu.Popup>
                              </Menu.Positioner>
                            </Menu.Portal>
                          </Menu.Root>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cards compactos (Mobile) */}
          <div className="space-y-2.5 md:hidden">
            {paginated.map((sub) => {
              const client = clientsById.get(sub.clientId);
              const plan = planById.get(sub.planId);
              const clientName = sub.clientName || client?.name || "—";
              const contact = client?.phone || client?.email || null;
              const planName = sub.planName || plan?.name || text("Plano indisponível");
              const priceCents =
                typeof sub.priceCents === "number"
                  ? sub.priceCents
                  : (plan?.priceCents ?? 0);
              const dueState = getDueState(sub);
              const { canCharge, isCheckout } = getSubscriptionChargeAction(sub);

              return (
                <article
                  key={sub.id}
                  onClick={() => onSelectSubscription(sub)}
                  className="cursor-pointer space-y-3 rounded-2xl border border-border-subtle bg-surface p-3.5 transition-all hover:border-border-strong hover:shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-primary)]/20 text-xs font-bold text-[var(--accent-primary)]"
                        style={{
                          background:
                            "color-mix(in srgb, var(--accent-primary) 10%, var(--surface-elevated))",
                        }}
                      >
                        {getSubscriberInitials(clientName)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {clientName}
                        </p>
                        <p className="truncate text-xs text-ink-muted">
                          {contact ?? planName}
                        </p>
                      </div>
                    </div>
                    <SubscriberStatusBadge status={sub.status} locale={locale} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/70 pt-2.5 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <PlanThumbnail plan={plan} planName={planName} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{planName}</p>
                        <p className="text-[11px] tabular-nums text-ink-muted">
                          {text("Vencimento")} ·{" "}
                          {sub.currentPeriodEnd
                            ? formatDateInTimezone(sub.currentPeriodEnd, timezone, locale)
                            : "—"}
                          {dueState === "overdue" ? ` · ${text("Vencido")}` : ""}
                          {dueState === "soon" ? ` · ${text("Vence em breve")}` : ""}
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 text-sm font-bold tabular-nums text-ink">
                      {formatPriceFromCents(priceCents, locale, currency)}
                      <span className="ml-0.5 text-[11px] font-medium text-ink-muted">
                        {text("/mês")}
                      </span>
                    </p>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 border-t border-border-subtle/70 pt-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 cursor-pointer px-2 text-xs text-accent hover:bg-accent-soft hover:text-accent"
                      onClick={() => onSelectSubscription(sub)}
                    >
                      <Eye className="size-3.5" aria-hidden="true" />
                      {text("Ver detalhes")}
                    </Button>

                    {canCharge && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 cursor-pointer text-xs"
                        onClick={() => onManageCharge(sub)}
                      >
                        {isCheckout ? (
                          <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        ) : (
                          <QrCode className="size-3.5" aria-hidden="true" />
                        )}
                        {isCheckout ? text("Abrir checkout") : "Pix"}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* 4. Paginação */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-2.5 text-xs text-ink-secondary">
            <div className="flex flex-wrap items-center gap-3">
              <span className="tabular-nums">
                {text("Exibindo")} {startIndex + 1}–
                {Math.min(startIndex + pageSize, totalFiltered)} {text("de")} {totalFiltered}
              </span>
              <label className="inline-flex items-center gap-1.5">
                <span>{text("Por página")}</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value) as (typeof PAGE_SIZES)[number]);
                    setPage(1);
                  }}
                  className="h-7 cursor-pointer rounded-lg border border-border-subtle bg-canvas px-2 text-xs font-medium text-ink focus:border-accent focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="mr-1 tabular-nums">
                {text("Página")} {currentPage} {text("de")} {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 cursor-pointer px-2 text-xs"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">{text("Anterior")}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 cursor-pointer px-2 text-xs"
              >
                <span className="sr-only sm:not-sr-only">{text("Próxima")}</span>
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
