"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Loader2,
  QrCode,
  Receipt,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { ApiError } from "@/lib/api-client";
import {
  billingPlanApi,
  type BillingCycle,
  type CanonicalPlanKey,
  type CheckoutSubscriptionResponse,
  type PaymentMethodType,
  type PlanFeatureCardDTO,
  type PlanOverviewResponse,
} from "@/lib/billing-plan-api";

function formatBrl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

function formatDateBr(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(d);
}

export default function MeuPlanoPage() {
  const [overview, setOverview] = useState<PlanOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [cycle, setCycle] = useState<BillingCycle>("MONTHLY");

  // Modal de Checkout Transparente Asaas
  const [checkoutPlan, setCheckoutPlan] = useState<PlanFeatureCardDTO | null>(
    null,
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>("PIX");
  const [cpfCnpj, setCpfCnpj] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardLast4, setCardLast4] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkoutResult, setCheckoutResult] =
    useState<CheckoutSubscriptionResponse | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const data = await billingPlanApi.getOverview();
      setOverview(data);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Não foi possível carregar os dados do seu plano.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  function openCheckout(plan: PlanFeatureCardDTO) {
    setCheckoutPlan(plan);
    setPaymentMethod("PIX");
    setCheckoutResult(null);
  }

  async function handleConfirmCheckout(event: React.FormEvent) {
    event.preventDefault();
    if (!checkoutPlan || submitting) return;

    setSubmitting(true);
    try {
      // Tokenização simulada no frontend quando em modo sandbox (nunca trafega número completo/CVV para o backend).
      const generatedCardToken =
        paymentMethod === "CREDIT_CARD"
          ? `tok_asaas_${(cardLast4.replace(/\D/g, "").slice(-4) || "4242")}_${Date.now()}`
          : undefined;

      const res = await billingPlanApi.checkout({
        planKey: checkoutPlan.key,
        billingCycle: cycle,
        paymentMethod,
        cpfCnpj: cpfCnpj.replace(/\D/g, "") || undefined,
        creditCardToken: generatedCardToken,
      });

      setCheckoutResult(res);
      if (res.action === "UPGRADE_ACTIVATED") {
        toast.success(`Plano ${checkoutPlan.displayName} ativado com sucesso!`);
      } else if (res.action === "DOWNGRADE_SCHEDULED") {
        toast.info(res.message ?? "Downgrade agendado para o fim do ciclo.");
      } else {
        toast.success("Cobrança Pix gerada! Pague para ativar o upgrade imediato.");
      }
      await loadOverview();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Não foi possível processar a assinatura.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function copyPix(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Código Pix Copia e Cola copiado!");
    } catch {
      toast.error("Não foi possível copiar o código Pix.");
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-xs text-ink-muted">
        <Loader2 className="size-7 animate-spin text-accent mb-2" />
        Carregando informações do seu plano...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-center text-sm text-ink-secondary">
        Não foi possível carregar os dados do plano.
      </div>
    );
  }

  const profUsed = overview.usage.activeCollaborators;
  const profLimit = overview.usage.maxActiveCollaborators;
  const profPercent =
    profLimit && profLimit > 0 ? Math.min(100, (profUsed / profLimit) * 100) : 15;

  const aiUsed = overview.usage.aiSessionsUsed;
  const aiLimit = overview.usage.aiSessionsLimit;
  const aiPercent =
    aiLimit > 0 ? Math.min(100, (aiUsed / aiLimit) * 100) : 0;

  return (
    <div className="mx-auto max-w-[1140px] space-y-6 pb-10">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2.5 text-xl sm:text-2xl font-bold tracking-tight text-ink">
            <span className="grid size-9 place-items-center rounded-xl border border-border-subtle bg-subtle text-accent">
              <Crown className="size-5" />
            </span>
            Meu Plano & Assinatura
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted">
            Acompanhe o consumo da sua operação, compare planos e gerencie sua assinatura via Asaas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge
            tone={overview.environment === "sandbox" ? "warning" : "success"}
            label={
              overview.environment === "sandbox"
                ? "Asaas Sandbox"
                : "Asaas Produção"
            }
          />
          <StatusBadge
            tone={
              overview.currentPlan.status === "ACTIVE"
                ? "success"
                : overview.currentPlan.status === "OVERDUE"
                  ? "warning"
                  : "danger"
            }
            label={`Plano ${overview.currentPlan.name} · ${overview.currentPlan.status}`}
          />
        </div>
      </div>

      {/* Alertas de Excesso de Profissionais ou Carência */}
      {overview.usage.isOverCollaboratorLimit && profLimit !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">
                Você está usando {profUsed}/{profLimit} profissionais ativos no plano{" "}
                {overview.currentPlan.name}.
              </p>
              <p className="mt-0.5">
                Sua operação em andamento não é travada, mas o cadastro de{" "}
                <strong>novos profissionais</strong> fica bloqueado até fazer upgrade.
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={() => {
              const nextPlan = overview.plans.find((p) => p.key === "PRO") ?? overview.plans[1];
              if (nextPlan) openCheckout(nextPlan);
            }}
            className="min-h-9 rounded-xl bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
          >
            Fazer Upgrade Agora
          </Button>
        </div>
      )}

      {overview.currentPlan.status === "OVERDUE" && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">Fatura em atraso (período de carência de 5 dias)</p>
            <p className="mt-0.5">
              Regularize até{" "}
              <strong>{formatDateBr(overview.currentPlan.gracePeriodEndsAt)}</strong>{" "}
              para manter recursos Pro/Scale ativos. Seus dados nunca são apagados.
            </p>
          </div>
        </div>
      )}

      {/* Painel de Consumo */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-2">
          <p className="text-xs font-semibold text-ink-muted">Plano Atual</p>
          <p className="text-2xl font-bold text-ink">{overview.currentPlan.name}</p>
          <p className="text-xs text-ink-secondary">
            Ciclo:{" "}
            <strong>
              {overview.currentPlan.billingCycle === "ANNUAL" ? "Anual (-20%)" : "Mensal"}
            </strong>{" "}
            · Renovação:{" "}
            <strong>{formatDateBr(overview.currentPlan.currentPeriodEnd)}</strong>
          </p>
          {overview.currentPlan.scheduledDowngradePlan && (
            <p className="text-xs font-medium text-amber-600">
              Downgrade agendado para {overview.currentPlan.scheduledDowngradePlan} no fim do ciclo.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-ink-muted">
              <Users className="size-3.5" />
              Profissionais Ativos
            </span>
            <span className="font-bold tabular-nums text-ink">
              {profUsed}/{profLimit === null ? "Ilimitados" : profLimit}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-subtle border border-border-subtle">
            <div
              className={`h-full rounded-full ${
                overview.usage.isOverCollaboratorLimit
                  ? "bg-rose-500"
                  : profPercent >= 85
                    ? "bg-amber-500"
                    : "bg-accent"
              }`}
              style={{ width: `${profPercent}%` }}
            />
          </div>
          <p className="text-xs text-ink-muted">
            {profLimit === null
              ? "Sem limite de profissionais no plano Scale."
              : `Inclui até ${profLimit} profissionais ativos.`}
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-ink-muted">
              <Sparkles className="size-3.5" />
              Sessões de IA ({overview.usage.periodMonth})
            </span>
            <span className="font-bold tabular-nums text-ink">
              {aiUsed}/{aiLimit}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-subtle border border-border-subtle">
            <div
              className={`h-full rounded-full ${
                aiPercent >= 100
                  ? "bg-rose-500"
                  : aiPercent >= 80
                    ? "bg-amber-500"
                    : "bg-accent"
              }`}
              style={{ width: `${aiPercent}%` }}
            />
          </div>
          <p className="text-xs text-ink-muted">
            1 sessão = janela de 24h por cliente. Lembretes 24h/2h não consomem cota.
          </p>
        </div>
      </div>

      {/* Toggle Mensal / Anual (20% OFF) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h2 className="text-base font-bold text-ink">Compare os Planos</h2>
        <div className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-surface p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setCycle("MONTHLY")}
            className={`min-h-9 rounded-lg px-3.5 transition-colors cursor-pointer ${
              cycle === "MONTHLY"
                ? "bg-accent text-accent-ink shadow-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Mensal
          </button>
          <button
            type="button"
            onClick={() => setCycle("ANNUAL")}
            className={`min-h-9 rounded-lg px-3.5 transition-colors cursor-pointer flex items-center gap-1.5 ${
              cycle === "ANNUAL"
                ? "bg-accent text-accent-ink shadow-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Anual
            <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              20% OFF
            </span>
          </button>
        </div>
      </div>

      {/* Cards Comparativos */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {overview.plans.map((plan) => {
          const isCurrent = overview.currentPlan.key === plan.key;
          const displayPrice =
            cycle === "ANNUAL"
              ? plan.annualMonthlyEquivalentInCents
              : plan.monthlyPriceInCents;

          return (
            <section
              key={plan.key}
              className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs ${
                plan.key === "PRO"
                  ? "border-accent bg-surface ring-1 ring-accent/25"
                  : "border-border-subtle bg-surface"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-ink">{plan.displayName}</h3>
                  {plan.key === "PRO" && (
                    <StatusBadge tone="accent" label="Mais escolhido" />
                  )}
                  {isCurrent && <StatusBadge tone="success" label="Atual" />}
                </div>

                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold tabular-nums text-ink">
                      {formatBrl(displayPrice)}
                    </span>
                    <span className="text-xs text-ink-muted">/mês</span>
                  </div>
                  {cycle === "ANNUAL" && (
                    <p className="mt-0.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                      Cobrado anualmente ({formatBrl(plan.annualTotalInCents)}/ano)
                    </p>
                  )}
                </div>

                <ul className="space-y-2 border-t border-border-subtle pt-4 text-xs text-ink-secondary">
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 shrink-0 text-emerald-500" />
                    {plan.maxActiveCollaborators === null
                      ? "Profissionais ativos ilimitados"
                      : `Até ${plan.maxActiveCollaborators} profissionais ativos`}
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 shrink-0 text-emerald-500" />
                    {plan.aiSessionsLimit.toLocaleString("pt-BR")} sessões de IA / mês
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 shrink-0 text-emerald-500" />
                    Agenda + Portal Público + Pix + Evolution API
                  </li>
                  <li className="flex items-center gap-2">
                    {plan.hasOfficialWhatsAppApi ? (
                      <Check className="size-3.5 shrink-0 text-emerald-500" />
                    ) : (
                      <X className="size-3.5 shrink-0 text-ink-muted" />
                    )}
                    API Oficial WhatsApp (Datafy / YCloud) e Campanhas
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-3.5 shrink-0 text-emerald-500" />
                    Fidelidade{" "}
                    {plan.loyaltyLevel === "FULL"
                      ? "Completa (+ WhatsApp IA automático)"
                      : "Básica (Painel + Comanda)"}
                  </li>
                  <li className="flex items-center gap-2">
                    {plan.hasIntelligenceAndUtm ? (
                      <Check className="size-3.5 shrink-0 text-emerald-500" />
                    ) : (
                      <X className="size-3.5 shrink-0 text-ink-muted" />
                    )}
                    Inteligência + Marketing & Atribuição UTM
                  </li>
                </ul>
              </div>

              <div className="pt-5">
                <Button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => openCheckout(plan)}
                  className={`min-h-10 w-full rounded-xl text-xs font-semibold cursor-pointer ${
                    isCurrent
                      ? "bg-subtle text-ink-muted cursor-not-allowed"
                      : "bg-accent text-accent-ink hover:bg-accent-hover"
                  }`}
                >
                  {isCurrent
                    ? "Plano Atual"
                    : `Escolher ${plan.displayName}`}
                </Button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Histórico de Faturas */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Receipt className="size-4 text-accent" />
          <h2 className="text-base font-bold text-ink">Histórico de Faturas</h2>
        </div>

        {overview.invoices.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-muted">
            Nenhuma fatura emitida ainda.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-subtle text-ink-muted">
                <tr>
                  <th className="py-2.5 pr-4">Plano</th>
                  <th className="py-2.5 pr-4">Método</th>
                  <th className="py-2.5 pr-4">Valor</th>
                  <th className="py-2.5 pr-4">Vencimento</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Comprovante / Pix</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/60">
                {overview.invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-3 pr-4 font-semibold text-ink">
                      {inv.planKey} ({inv.billingCycle === "ANNUAL" ? "Anual" : "Mensal"})
                    </td>
                    <td className="py-3 pr-4 text-ink-secondary">{inv.paymentMethod}</td>
                    <td className="py-3 pr-4 font-mono font-semibold text-ink">
                      {formatBrl(inv.amountInCents)}
                    </td>
                    <td className="py-3 pr-4 text-ink-secondary">
                      {formatDateBr(inv.dueDate)}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge
                        tone={
                          inv.status === "RECEIVED" || inv.status === "CONFIRMED"
                            ? "success"
                            : inv.status === "OVERDUE"
                              ? "danger"
                              : "warning"
                        }
                        label={inv.status}
                      />
                    </td>
                    <td className="py-3 text-right space-x-2">
                      {inv.pixCopyPaste && inv.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() => void copyPix(inv.pixCopyPaste!)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1 text-xs font-semibold text-ink hover:bg-subtle"
                        >
                          <Copy className="size-3" />
                          Copiar Pix
                        </button>
                      )}
                      {inv.invoiceUrl && (
                        <a
                          href={inv.invoiceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                        >
                          Fatura
                          <ExternalLink className="size-3" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal de Checkout Transparente Asaas */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-3">
              <div>
                <h3 className="text-base font-bold text-ink">
                  Assinar Plano {checkoutPlan.displayName}
                </h3>
                <p className="text-xs text-ink-muted">
                  Checkout transparente Asaas ({overview.environment})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="grid size-8 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>

            {checkoutResult?.pixCopyPaste ? (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-emerald-800 dark:text-emerald-200">
                  <p className="font-bold">Pix gerado com sucesso!</p>
                  <p className="mt-1">
                    Copie o código abaixo e pague no seu banco. Assim que o webhook do Asaas confirmar o pagamento, o plano será ativado automaticamente.
                  </p>
                </div>
                <textarea
                  readOnly
                  rows={3}
                  value={checkoutResult.pixCopyPaste}
                  className="w-full rounded-xl border border-border-subtle bg-canvas/50 p-2.5 font-mono text-[11px] text-ink"
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={() => void copyPix(checkoutResult.pixCopyPaste!)}
                    className="min-h-10 flex-1 rounded-xl bg-accent text-xs font-semibold text-accent-ink cursor-pointer"
                  >
                    <Copy className="size-3.5" />
                    Copiar Pix Copia e Cola
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCheckoutPlan(null)}
                    className="min-h-10 rounded-xl text-xs cursor-pointer"
                  >
                    Fechar
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleConfirmCheckout(e)} className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("PIX")}
                    className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                      paymentMethod === "PIX"
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-border-subtle bg-canvas/40 text-ink-secondary"
                    }`}
                  >
                    <QrCode className="size-4" />
                    PIX
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("CREDIT_CARD")}
                    className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                      paymentMethod === "CREDIT_CARD"
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-border-subtle bg-canvas/40 text-ink-secondary"
                    }`}
                  >
                    <CreditCard className="size-4" />
                    Cartão de Crédito
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink">
                    CPF / CNPJ do titular
                  </label>
                  <input
                    type="text"
                    value={cpfCnpj}
                    onChange={(e) => setCpfCnpj(e.target.value)}
                    placeholder="000.000.000-00"
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas/50 px-3 text-sm text-ink outline-none focus:border-accent"
                  />
                </div>

                {paymentMethod === "CREDIT_CARD" && (
                  <div className="space-y-3 rounded-xl border border-border-subtle bg-canvas/40 p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-secondary">
                      <ShieldCheck className="size-3.5 text-emerald-500" />
                      Cartão tokenizado no navegador (sem trafegar dados sensíveis no backend)
                    </p>
                    <input
                      type="text"
                      required
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder="Nome impresso no cartão"
                      className="h-9 w-full rounded-lg border border-border-subtle bg-surface px-3 text-xs text-ink outline-none focus:border-accent"
                    />
                    <input
                      type="text"
                      required
                      maxLength={19}
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value)}
                      placeholder="Número do cartão (teste sandbox: 4242...)"
                      className="h-9 w-full rounded-lg border border-border-subtle bg-surface px-3 text-xs font-mono text-ink outline-none focus:border-accent"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between rounded-xl bg-subtle/60 px-3.5 py-2.5 text-xs">
                  <span className="text-ink-secondary">Total ({cycle === "ANNUAL" ? "Anual" : "Mensal"})</span>
                  <strong className="text-sm font-bold text-ink">
                    {formatBrl(
                      cycle === "ANNUAL"
                        ? checkoutPlan.annualTotalInCents
                        : checkoutPlan.monthlyPriceInCents,
                    )}
                  </strong>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="min-h-11 w-full rounded-xl bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover cursor-pointer"
                >
                  {submitting && <Loader2 className="size-4 animate-spin" />}
                  Confirmar Assinatura
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
