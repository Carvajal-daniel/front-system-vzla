"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, AlertTriangle, Gauge, MessageSquareText } from "lucide-react";
import { useLocale } from "@/lib/i18n/locale-context";
import { useSession } from "@/components/ui/auth-guard";
import { StatusBadge, StatusDot } from "@/components/ui/status-badge";
import { usePlanLimits } from "@/lib/use-plan-limits";
import {
  intelligenceApi,
  type BillingUsageSummaryResponse,
} from "@/lib/intelligence-api";

function UsageBar({
  label,
  used,
  limit,
  percentageOverride,
}: {
  label: string;
  used: number;
  limit: number;
  percentageOverride?: number;
}) {
  const percent =
    percentageOverride !== undefined
      ? Math.min(100, Math.max(0, percentageOverride))
      : Math.min(100, limit > 0 ? (used / limit) * 100 : 0);
  const isBlocked = limit > 0 && used >= limit;
  const isNearLimit = !isBlocked && percent >= 90;
  const isElevated = !isBlocked && !isNearLimit && percent > 80;

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between gap-3 text-xs">
        <span className="text-ink-secondary">{label}</span>
        <span className="font-semibold tabular-nums text-ink">
          {used}/{limit}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full border border-border-subtle bg-subtle">
        <div
          className={`motion-bar-grow-x h-full w-full origin-left rounded-full transition-transform duration-300 ${
            isBlocked
              ? "bg-[var(--status-danger)]"
              : isNearLimit || isElevated
                ? "bg-[var(--status-warning)]"
                : "bg-accent"
          }`}
          style={{ transform: `scaleX(${percent / 100})` }}
        />
      </div>
    </div>
  );
}

export function PlanUsagePopover({
  variant = "default",
}: {
  variant?: "default" | "on-gradient";
} = {}) {
  const onGradient = variant === "on-gradient";
  const { t, locale } = useLocale();
  const es = locale === "es";
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const { limits, activeProfessionals, isOverProfessionalsLimit } =
    usePlanLimits();
  const [billingUsage, setBillingUsage] =
    useState<BillingUsageSummaryResponse | null>(null);

  const loadBillingUsage = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await intelligenceApi.getBillingUsage(signal);
      setBillingUsage(data);
    } catch {
      // Falha silenciosa: não exibe dados inventados se o endpoint estiver indisponível
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadBillingUsage(controller.signal);
    return () => controller.abort();
  }, [loadBillingUsage, session.company.id]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void loadBillingUsage(controller.signal);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      controller.abort();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, loadBillingUsage]);

  const aiUsed = billingUsage?.aiSessions.used ?? 0;
  const aiLimit = billingUsage?.aiSessions.limit ?? limits.maxAiConversations;
  const aiPercent =
    billingUsage?.aiSessions.percentage ??
    (aiLimit > 0 ? Math.round((aiUsed / aiLimit) * 100) : 0);

  const outboundUsed = billingUsage?.outboundMessages.used ?? 0;
  const outboundLimit =
    billingUsage?.outboundMessages.limit ?? limits.maxWhatsAppMessages;
  const outboundPercent =
    billingUsage?.outboundMessages.percentage ??
    (outboundLimit > 0 ? Math.round((outboundUsed / outboundLimit) * 100) : 0);

  const profLimit = limits.maxProfessionals;
  const profPercent =
    profLimit > 0 ? Math.round((activeProfessionals / profLimit) * 100) : 0;

  // Seleciona a métrica com maior percentual de consumo para rotular explicitamente no chip do header
  const metrics = [
    {
      label: es ? "Atenciones automáticas" : "Atendimentos automáticos",
      used: aiUsed,
      limit: aiLimit,
      percent: aiPercent,
    },
    {
      label: es ? "Envíos" : "Disparos",
      used: outboundUsed,
      limit: outboundLimit,
      percent: outboundPercent,
    },
    {
      label: t.product.professionals,
      used: activeProfessionals,
      limit: profLimit,
      percent: profPercent,
    },
  ];
  const peakMetric = metrics.reduce((best, current) =>
    current.percent > best.percent ? current : best,
  );
  const peakPercent = Math.min(100, Math.max(0, Math.round(peakMetric.percent)));
  const planName = billingUsage?.planName ?? limits.name;

  // Exibe "Assine Agora" somente quando o contrato real (/v1/billing/usage) confirma plano Trial.
  const isTrialPlan =
    billingUsage !== null &&
    billingUsage.planName.trim().toLowerCase() === "trial";

  // Regra B4: usado > limite = "Acima do limite" com tooltip descritivo; 90%–100% = "Quase no limite"
  const isOverLimit =
    isOverProfessionalsLimit ||
    (peakMetric.limit > 0 && peakMetric.used > peakMetric.limit);
  const isQuotaBlocked = Boolean(billingUsage?.isBlocked) || isOverLimit;
  const isNearLimit =
    !isOverLimit && (Boolean(billingUsage?.isBlocked) || peakPercent >= 90);
  const isOver80 = !isOverLimit && !isNearLimit && peakPercent > 80;

  const statusText = isOverLimit
    ? es
      ? "Por encima del límite"
      : "Acima do limite"
    : isNearLimit
      ? es
        ? "Casi al límite"
        : "Quase no limite"
      : null;

  const tooltipText = isOverLimit
    ? es
      ? `Usas ${peakMetric.used} ${peakMetric.label.toLowerCase()}; el plan ${planName} incluye ${peakMetric.limit}`
      : `Você usa ${peakMetric.used} ${peakMetric.label.toLowerCase()}; o plano ${planName} inclui ${peakMetric.limit}`
    : billingUsage
      ? `${peakMetric.label}: ${peakMetric.used}/${peakMetric.limit} (${peakPercent}%)${statusText ? ` — ${statusText}` : ""}`
      : t.product.usageShort;

  return (
    <div className="relative inline-flex items-center">
      <div
        className={`inline-flex items-center p-0.5 ${
          onGradient
            ? "rounded-2xl border-0 ring-0 bg-slate-200 text-slate-950 dark:bg-[#121317] dark:text-white shadow-sm"
            : "rounded-lg border border-border-subtle bg-surface shadow-xs"
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-haspopup="dialog"
          title={tooltipText}
          aria-label={tooltipText}
          className={`inline-flex min-h-10 min-w-10 items-center justify-center gap-2 px-2 text-xs font-medium transition-colors cursor-pointer sm:min-h-8 sm:min-w-8 sm:px-2.5 ${
            onGradient
              ? "rounded-xl text-slate-950 hover:bg-slate-100 dark:text-white dark:hover:bg-[#1C1E24] focus:outline-none focus-visible:ring-0"
              : "rounded-md text-ink hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          }`}
        >
          <Gauge
            className={`size-4 shrink-0 ${
              onGradient ? "text-slate-900 dark:text-white" : "text-ink-secondary"
            }`}
            aria-hidden="true"
          />

          {billingUsage || isOverLimit ? (
            <>
              {/* Abaixo de md: ícone + percentual ou status curto */}
              <span
                className={`text-xs font-semibold tabular-nums md:hidden ${
                  onGradient ? "text-slate-950 dark:text-white" : "text-ink"
                }`}
              >
                {peakPercent}%
              </span>

              {/* A partir de md: métrica medida + barra; acima do limite ou 90–100% exibe indicador textual */}
              <span className="hidden items-center gap-2 md:inline-flex">
                <span
                  className={`whitespace-nowrap text-xs font-medium ${
                    onGradient ? "text-slate-900 dark:text-white" : "text-ink-secondary"
                  }`}
                >
                  {peakMetric.label}{" "}
                  <strong
                    className={`font-semibold tabular-nums ${
                      onGradient ? "text-slate-950 dark:text-white" : "text-ink"
                    }`}
                  >
                    {peakMetric.used}/{peakMetric.limit}
                  </strong>
                </span>
                <span
                  className={`h-1.5 w-12 overflow-hidden rounded-full ${
                    onGradient
                      ? "border-0 bg-slate-300 dark:bg-slate-700"
                      : "border border-border-subtle bg-subtle"
                  }`}
                >
                  <span
                    className={`motion-bar-grow-x block h-full w-full origin-left rounded-full transition-transform duration-300 ${
                      onGradient
                        ? isQuotaBlocked || isNearLimit || isOver80
                          ? "bg-red-600"
                          : "bg-blue-600"
                        : isQuotaBlocked
                          ? "bg-[var(--status-danger)]"
                          : isNearLimit || isOver80
                            ? "bg-[var(--status-warning)]"
                            : "bg-accent"
                    }`}
                    style={{ transform: `scaleX(${peakPercent / 100})` }}
                  />
                </span>
                {statusText &&
                  (onGradient ? (
                    // Pílula de alerta legível nos dois temas (Light/Dark) sem borda sobre o chip da barra superior.
                    <span className="hidden items-center gap-1.5 rounded-full border-0 bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800 dark:bg-red-500/20 dark:text-red-200 lg:inline-flex">
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 rounded-full bg-red-600 dark:bg-red-400"
                      />
                      <span className="whitespace-nowrap">{statusText}</span>
                    </span>
                  ) : (
                    <StatusDot
                      tone={isQuotaBlocked ? "danger" : "warning"}
                      label={statusText}
                      className="hidden lg:inline-flex"
                    />
                  ))}
              </span>
            </>
          ) : (
            <span
              className={`text-xs font-medium ${
                onGradient ? "text-slate-900 dark:text-white" : "text-ink-secondary"
              }`}
            >
              {t.product.usageShort}
            </span>
          )}
        </button>

        {isTrialPlan && (
          <Link
            href="/configuracoes/meu-plano"
            className={`hidden min-h-8 items-center gap-1.5 px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer xl:inline-flex ${
              onGradient
                ? "rounded-xl bg-blue-600 text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-0"
                : "rounded-md bg-accent text-accent-ink hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            }`}
          >
            <MessageSquareText className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{es ? "Suscribirse ahora" : "Assine Agora"}</span>
          </Link>
        )}
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <section
            role="dialog"
            aria-label={t.product.planTitle}
            className="motion-popover absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-1.5rem))] space-y-3.5 rounded-xl border border-border-subtle bg-surface p-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border-subtle pb-3">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {t.product.planTitle}
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {billingUsage?.periodMonth
                    ? `Ciclo ${billingUsage.periodMonth}`
                    : es
                      ? "Uso del período actual"
                      : "Consumo do período atual"}
                </p>
              </div>
              <StatusBadge
                tone={isQuotaBlocked ? "danger" : isNearLimit || isOver80 ? "warning" : "accent"}
                label={billingUsage?.planName ?? limits.name}
              />
            </div>

            {isQuotaBlocked && (
              <div className="flex items-start gap-2 rounded-lg border border-border-subtle bg-subtle/60 p-2.5 text-xs text-ink">
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0 text-[var(--status-danger)]"
                  aria-hidden="true"
                />
                <span>
                  {billingUsage?.isBlocked
                    ? "Você atingiu 100% da cota mensal de atendimentos automáticos ou disparos WhatsApp. Faça upgrade para liberar novos atendimentos."
                    : `Você atingiu o limite de profissionais ativos do seu plano (${activeProfessionals}/${limits.maxProfessionals}).`}
                </span>
              </div>
            )}

            {(isNearLimit || isOver80) && (
              <div className="flex items-start gap-2 rounded-lg border border-border-subtle bg-subtle/60 p-2.5 text-xs text-ink">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-[var(--status-warning)]"
                  aria-hidden="true"
                />
                <span>
                  {isNearLimit
                    ? "Seu consumo está quase no limite (90% ou mais). Considere fazer upgrade para evitar pausas."
                    : "Seu consumo mensal de atendimentos automáticos ou mensagens WhatsApp ultrapassou 80% da cota do plano. Considere fazer upgrade para evitar pausas."}
                </span>
              </div>
            )}

            <div className="space-y-3">
              <UsageBar
                label={es ? "Atenciones automáticas" : "Atendimentos automáticos"}
                used={aiUsed}
                limit={aiLimit}
                percentageOverride={aiPercent}
              />
              <UsageBar
                label={es ? "Envíos WhatsApp" : "Disparos WhatsApp"}
                used={outboundUsed}
                limit={outboundLimit}
                percentageOverride={outboundPercent}
              />
              <UsageBar
                label={t.product.professionals}
                used={activeProfessionals}
                limit={limits.maxProfessionals}
              />
            </div>

            <p className="sr-only">{session.company.companyName}</p>

            <Link
              href="/configuracoes/meu-plano"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-accent px-3.5 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors shadow-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-10"
            >
              <MessageSquareText className="size-3.5" aria-hidden="true" />
              <span>
                {isTrialPlan
                  ? es
                    ? "Suscribirse ahora"
                    : "Assine Agora"
                  : t.product.upgradeAction}
              </span>
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
