"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  CirclePause,
  Clock3,
  CreditCard,
  Crown,
  ExternalLink,
  Info,
  Mail,
  Phone,
  QrCode,
  Repeat,
  Scissors,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SlideOverDrawer } from "@/components/ui/slide-over-drawer";
import { formatDateInTimezone, formatPriceFromCents } from "@/lib/format";
import type { Locale } from "@/lib/i18n";
import { clubLabel } from "@/lib/i18n/club";
import {
  providerLabels,
  resolveClubPlanCoverUrl,
  type BillingClient,
  type ClubPlan,
  type ClubSubscription,
  type SubscriberStatus,
} from "@/lib/online-payments";
import type { Service } from "@/lib/types/service";
import { summarizeClubDays } from "./club-plan-dialog";

const STATUS_LABEL_KEYS = {
  ACTIVE: "Ativo",
  PAST_DUE: "Em atraso",
  SUSPENDED: "Suspenso",
  PENDING_PAYMENT: "Aguardando pagamento",
  CANCELED: "Cancelado",
} as const satisfies Record<SubscriberStatus, Parameters<ReturnType<typeof clubLabel>>[0]>;

export function getSubscriberInitials(name?: string): string {
  const parts = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getSubscriptionChargeAction(subscription: ClubSubscription): {
  canCharge: boolean;
  isCheckout: boolean;
} {
  if (subscription.status === "ACTIVE" || subscription.status === "CANCELED") {
    return { canCharge: false, isCheckout: false };
  }
  const isCheckout =
    subscription.status === "PENDING_PAYMENT" &&
    Boolean(subscription.checkoutUrl?.startsWith("https://"));
  const isPix =
    subscription.paymentMethod === "PIX" && subscription.paymentProvider !== "MERCADO_PAGO";
  return { canCharge: isCheckout || isPix, isCheckout };
}

export function SubscriberStatusBadge({
  status,
  locale,
}: {
  status: SubscriberStatus;
  locale: Locale;
}) {
  const text = clubLabel(locale);

  const meta =
    status === "ACTIVE"
      ? {
          Icon: CheckCircle2,
          classes:
            "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-ink)]",
        }
      : status === "PENDING_PAYMENT"
        ? {
            Icon: Clock3,
            classes:
              "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]",
          }
        : status === "PAST_DUE"
          ? {
              Icon: AlertTriangle,
              classes:
                "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]",
            }
          : status === "SUSPENDED"
            ? {
                Icon: CirclePause,
                classes:
                  "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]",
              }
            : {
                Icon: XCircle,
                classes:
                  "border-[var(--status-neutral-border)] bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]",
              };

  const { Icon, classes } = meta;

  return (
    <span
      className={`inline-flex w-fit items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${classes}`}
    >
      <Icon className="size-3 shrink-0" aria-hidden="true" />
      {text(STATUS_LABEL_KEYS[status])}
    </span>
  );
}

export interface ClubSubscriberDrawerProps {
  subscription: ClubSubscription | null;
  plan?: ClubPlan;
  client?: BillingClient;
  services: Service[];
  locale: Locale;
  currency: string;
  timezone: string;
  onClose: () => void;
  onManageCharge: (subscription: ClubSubscription) => void;
}

export function ClubSubscriberDrawer({
  subscription,
  plan,
  client,
  services,
  locale,
  currency,
  timezone,
  onClose,
  onManageCharge,
}: ClubSubscriberDrawerProps) {
  const text = clubLabel(locale);
  const [failedCoverSrc, setFailedCoverSrc] = useState<string | null>(null);

  if (!subscription) {
    return (
      <SlideOverDrawer
        open={false}
        title={text("Detalhes do assinante")}
        onClose={onClose}
      >
        <div />
      </SlideOverDrawer>
    );
  }

  const clientName = subscription.clientName || client?.name || "—";
  const planName = subscription.planName || plan?.name || text("Plano indisponível");
  const priceCents =
    typeof subscription.priceCents === "number"
      ? subscription.priceCents
      : (plan?.priceCents ?? 0);

  const resolvedCover = resolveClubPlanCoverUrl(plan?.coverImageUrl);
  const showCover = Boolean(resolvedCover && failedCoverSrc !== resolvedCover);
  const { canCharge, isCheckout } = getSubscriptionChargeAction(subscription);

  const includedServiceNames = (plan?.includedServiceIds ?? []).map(
    (id) => services.find((service) => service.id === id)?.name ?? text("Serviço indisponível"),
  );

  const graceLabel = plan
    ? `${plan.gracePeriodDays} ${plan.gracePeriodDays === 1 ? text("dia") : text("dias")}`
    : "—";
  const monthlyLimitLabel = !plan
    ? "—"
    : plan.maxMonthlyUses === null
      ? text("Ilimitado")
      : `${plan.maxMonthlyUses} ${plan.maxMonthlyUses === 1 ? text("uso") : text("usos")}`;

  // Formata data YYYY-MM-DD (nextBillingDate) preservando o dia local sem deslocamento de fuso.
  const formatBillingDate = (isoDate?: string | null) => {
    if (!isoDate) return "—";
    if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      const [y, m, d] = isoDate.split("-");
      return `${d}/${m}/${y}`;
    }
    return formatDateInTimezone(isoDate, timezone, locale);
  };

  return (
    <SlideOverDrawer
      open
      title={text("Detalhes do assinante")}
      description={text("Acompanhe os dados do plano, ciclo vigente e cobrança desta assinatura.")}
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* 1. Identificação do assinante */}
        <section className="rounded-2xl border border-border-subtle bg-subtle/40 p-4">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[var(--accent-primary)]/25 text-sm font-bold text-[var(--accent-primary)]"
              style={{
                background:
                  "color-mix(in srgb, var(--accent-primary) 12%, var(--surface-elevated))",
              }}
            >
              {getSubscriberInitials(clientName)}
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="break-words text-base font-semibold tracking-tight text-ink">
                  {clientName}
                </h3>
                <SubscriberStatusBadge status={subscription.status} locale={locale} />
              </div>

              <div className="space-y-1 text-xs text-ink-secondary">
                {client?.phone ? (
                  <p className="flex items-center gap-1.5">
                    <Phone className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                    <span className="tabular-nums">{client.phone}</span>
                  </p>
                ) : null}
                {client?.email ? (
                  <p className="flex items-center gap-1.5 break-all">
                    <Mail className="size-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
                    <span>{client.email}</span>
                  </p>
                ) : null}
                {!client?.phone && !client?.email && (
                  <p className="text-ink-muted">{text("Sem contato cadastrado")}</p>
                )}
              </div>

              <div className="pt-1">
                <Link
                  href={`/owner/clients/${subscription.clientId}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent transition-opacity hover:opacity-80"
                >
                  <span>{text("Ver perfil do cliente")}</span>
                  <ExternalLink className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Plano contratado e ciclo */}
        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            {text("Plano contratado")}
          </h4>

          <div className="flex items-center gap-3">
            <div
              className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-border-subtle"
              style={
                !showCover
                  ? {
                      background:
                        "linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 75%, var(--surface-subtle)) 0%, var(--surface-subtle) 100%)",
                    }
                  : undefined
              }
            >
              {showCover && resolvedCover ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={resolvedCover}
                  alt={planName}
                  onError={() => setFailedCoverSrc(resolvedCover)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-[var(--accent-primary)]">
                  <Crown className="size-5" aria-hidden="true" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{planName}</p>
              <p className="text-base font-bold tracking-tight tabular-nums text-ink">
                {formatPriceFromCents(priceCents, locale, currency)}
                <span className="ml-1 text-xs font-medium text-ink-muted">{text("/mês")}</span>
              </p>
            </div>
          </div>

          <dl className="space-y-2 border-t border-border-subtle pt-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-secondary">{text("Periodicidade")}</dt>
              <dd className="font-medium text-ink">{text("Mensal")}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-secondary">{text("Início do ciclo")}</dt>
              <dd className="font-medium tabular-nums text-ink">
                {subscription.currentPeriodStart
                  ? formatDateInTimezone(subscription.currentPeriodStart, timezone, locale)
                  : "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-secondary">{text("Próximo vencimento")}</dt>
              <dd className="font-medium tabular-nums text-ink">
                {subscription.currentPeriodEnd
                  ? formatDateInTimezone(subscription.currentPeriodEnd, timezone, locale)
                  : "—"}
              </dd>
            </div>
            {subscription.nextBillingDate && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-secondary">{text("Próxima cobrança")}</dt>
                <dd className="font-medium tabular-nums text-ink">
                  {formatBillingDate(subscription.nextBillingDate)}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-ink-secondary">{text("Pagamento")}</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium text-ink">
                {subscription.paymentMethod === "PIX" ? (
                  <QrCode className="size-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                ) : (
                  <CreditCard
                    className="size-3.5 text-[var(--accent-primary)]"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {subscription.paymentMethod === "PIX"
                    ? "Pix"
                    : text("Cartão de crédito")}
                </span>
                <span className="text-ink-muted">
                  · {providerLabels[subscription.paymentProvider]}
                </span>
              </dd>
            </div>
          </dl>
        </section>

        {/* 3. Benefícios do plano */}
        {plan && (
          <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4">
            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <Scissors className="size-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{text("Benefícios do plano")}</span>
            </h4>

            {includedServiceNames.length > 0 ? (
              <ul className="space-y-1.5">
                {includedServiceNames.map((serviceName, index) => (
                  <li
                    key={`${subscription.id}-svc-${index}`}
                    className="flex items-start gap-2 text-xs leading-snug text-ink"
                  >
                    <Check
                      className="mt-0.5 size-3.5 shrink-0 text-[var(--accent-primary)]"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 break-words">{serviceName}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted">{text("Nenhum serviço incluso")}</p>
            )}

            <dl className="space-y-2 rounded-xl border border-border-subtle/70 bg-subtle/55 px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex shrink-0 items-center gap-1.5 text-ink-secondary">
                  <CalendarDays className="size-3.5 text-ink-muted" aria-hidden="true" />
                  <span>{text("Dias permitidos")}</span>
                </dt>
                <dd className="min-w-0 truncate text-right font-medium text-ink">
                  {summarizeClubDays(plan.allowedDaysOfWeek, locale)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex shrink-0 items-center gap-1.5 text-ink-secondary">
                  <Clock3 className="size-3.5 text-ink-muted" aria-hidden="true" />
                  <span>{text("Tolerância de atraso")}</span>
                </dt>
                <dd className="text-right font-medium tabular-nums text-ink">{graceLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex shrink-0 items-center gap-1.5 text-ink-secondary">
                  <Repeat className="size-3.5 text-ink-muted" aria-hidden="true" />
                  <span>{text("Limite mensal de usos")}</span>
                </dt>
                <dd className="text-right font-medium tabular-nums text-ink">
                  {monthlyLimitLabel}
                </dd>
              </div>
            </dl>
          </section>
        )}

        {/* 4. Gestão financeira e ação real de Pix / Checkout */}
        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            {text("Gestão financeira")}
          </h4>

          {canCharge ? (
            <div className="space-y-3 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--status-warning-ink)]">
                  {text("Pagamento pendente")}
                </p>
                <p className="text-xs text-[var(--status-warning-ink)]/90">
                  {isCheckout
                    ? text("Conclua a adesão através do link de checkout do Mercado Pago.")
                    : text(
                        "Gere ou abra o código Pix para concluir a confirmação desta assinatura.",
                      )}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                className="w-full cursor-pointer bg-accent text-accent-ink hover:bg-accent-hover"
                onClick={() => onManageCharge(subscription)}
              >
                {isCheckout ? (
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                ) : (
                  <QrCode className="size-4" aria-hidden="true" />
                )}
                {isCheckout ? text("Abrir checkout") : text("Gerenciar Pix / QR Code")}
              </Button>
            </div>
          ) : subscription.status === "ACTIVE" ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] p-3 text-xs text-[var(--status-success-ink)]">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold">{text("Cobrança em dia")}</p>
                <p className="opacity-90">
                  {text("Sem pendências de pagamento neste ciclo.")}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2.5 text-xs">
              <span className="text-ink-secondary">{text("Status")}</span>
              <SubscriberStatusBadge status={subscription.status} locale={locale} />
            </div>
          )}
        </section>

        {/* 5. Aviso transparente sobre histórico de utilização e cobranças */}
        <section className="rounded-2xl border border-dashed border-border-subtle bg-subtle/35 p-3.5">
          <div className="flex items-start gap-2.5 text-xs text-ink-secondary">
            <Info className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold text-ink">
                {text("Histórico de utilização e pagamentos")}
              </p>
              <p className="leading-relaxed">
                {text(
                  "O detalhamento individual de usos consumidos e histórico de faturas ainda não está exposto pela API de assinaturas.",
                )}
              </p>
            </div>
          </div>
        </section>
      </div>
    </SlideOverDrawer>
  );
}
