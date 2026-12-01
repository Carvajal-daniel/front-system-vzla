"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FlaskConical,
  Globe2,
  Loader2,
  QrCode,
  Save,
  Shield,
  Zap,
} from "lucide-react";
import type { OnlinePaymentSettings } from "@/lib/company-settings";
import { getPaymentGatewayConfig, type GatewaySettings, type PaymentConnectionStatus } from "@/lib/online-payments";
import { toast } from "sonner";
import { saveCompanySettings, useCompanySettings } from "@/lib/use-company-settings";
import { useSession } from "@/components/ui/auth-guard";
import { StatusDot } from "@/components/ui/status-badge";
import { PaymentGatewaySettings } from "./payment-gateway-settings";

const STORAGE_PREFIX = "salao_online_payment_config_";

type PaymentSettingsTab = "gateways" | "deposit" | "policy";

export function OnlinePaymentSettingsPanel({ registerSave }: {
  registerSave?: (form: HTMLFormElement, entry: { dirty: boolean; saving: boolean; submit: () => void } | null) => void;
} = {}) {
  const { session } = useSession();
  const companyId = session.company.id;
  const { settings } = useCompanySettings(companyId, undefined, true, true);

  const [activeTab, setActiveTab] = useState<PaymentSettingsTab>("gateways");
  const [legacy] = useState<Partial<OnlinePaymentSettings>>(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${companyId}`);
      return raw ? (JSON.parse(raw) as Partial<OnlinePaymentSettings>) : {};
    } catch {
      return {};
    }
  });
  const [draft, setDraft] = useState<Partial<OnlinePaymentSettings>>({});
  const [saving, setSaving] = useState(false);
  const paymentForm = useRef<HTMLFormElement>(null);
  const [connectionStatus, setConnectionStatus] = useState<PaymentConnectionStatus | null>(null);
  const [gatewayConfig, setGatewayConfig] = useState<GatewaySettings | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void getPaymentGatewayConfig(controller.signal)
      .then((cfg) => {
        if (!controller.signal.aborted) setGatewayConfig(cfg);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [connectionStatus]);

  const current = {
    enabled: false,
    depositPercentage: 30,
    pixKeyType: "CNPJ",
    pixKey: "",
    autoRefundHours: 24,
    noShowPolicy:
      "Em caso de não comparecimento ou cancelamento com menos de 24 horas, o valor do sinal não será reembolsado.",
    ...(settings.onlinePayment ?? legacy),
    ...draft,
  } satisfies OnlinePaymentSettings;

  const { enabled, depositPercentage, pixKeyType, pixKey, autoRefundHours, noShowPolicy } = current;
  const [customDepositPercentage, setCustomDepositPercentage] = useState("");
  const [customDepositSelected, setCustomDepositSelected] = useState(false);
  const [customAmountMode, setCustomAmountMode] = useState<"PERCENTAGE" | "FIXED">("PERCENTAGE");
  const [customFixedAmount, setCustomFixedAmount] = useState("");
  const isDirty = Object.keys(draft).length > 0;
  const update = (patch: Partial<OnlinePaymentSettings>) =>
    setDraft((previous) => ({ ...previous, ...patch }));
  const publicPortalPath = settings.slug ? `/${encodeURIComponent(settings.slug)}` : null;

  useEffect(() => {
    const form = paymentForm.current;
    if (!form || !registerSave) return;
    registerSave(form, {
      dirty: isDirty,
      saving,
      submit: () => form.requestSubmit(),
    });
    return () => registerSave(form, null);
  }, [isDirty, registerSave, saving]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCompanySettings(companyId, { onlinePayment: current });
      try {
        localStorage.removeItem(`${STORAGE_PREFIX}${companyId}`);
      } catch {
        // Ignora indisponibilidade de localStorage
      }
      setDraft({});
      toast.success("Configurações de Pagamento Online e Sinal salvas com sucesso!");
    } catch {
      toast.error("Erro ao salvar configurações.");
    } finally {
      setSaving(false);
    }
  };

  const tabs: Array<{
    id: PaymentSettingsTab;
    label: string;
    shortLabel: string;
    icon: typeof CreditCard;
    badge?: string;
  }> = [
    {
      id: "gateways",
      label: "Gateways, Sandbox & IA",
      shortLabel: "Gateways",
      icon: CreditCard,
      badge:
        gatewayConfig?.environment === "SANDBOX" || connectionStatus?.provider === "SANDBOX"
          ? "Sandbox"
          : connectionStatus?.connected
            ? "Conectado"
            : undefined,
    },
    {
      id: "deposit",
      label: "Cobrança de Sinal (Anti-No-Show)",
      shortLabel: "Sinal",
      icon: QrCode,
      badge: enabled ? `${depositPercentage}%` : "Off",
    },
    {
      id: "policy",
      label: "Política Anti-Falta e Reembolso",
      shortLabel: "Política",
      icon: Shield,
      badge: `${autoRefundHours}h`,
    },
  ];

  const isSandboxMode =
    gatewayConfig?.environment === "SANDBOX" || connectionStatus?.provider === "SANDBOX";

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink flex items-center gap-2">
              <Globe2 className="size-6 text-accent" />
              Pagamentos &amp; Pix Automático
            </h2>
            {isSandboxMode && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200">
                <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
                Modo Sandbox / Teste
              </span>
            )}
          </div>
          <p className="mt-1 text-xs sm:text-sm text-ink-muted">
            Configure Asaas ou Mercado Pago, ambiente Sandbox/Produção, webhooks e regras de sinal Pix e Clube VIP na Recepcionista IA.
          </p>
        </div>

        {publicPortalPath && (
          <Link
            href={publicPortalPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-accent hover:text-accent transition-colors sm:self-auto"
          >
            <span>Ver Portal Público</span>
            <ExternalLink size={13} aria-hidden />
          </Link>
        )}
      </div>

      {/* Resumo de status ativo */}
      {connectionStatus?.connected && enabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-xs text-ink">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 size={16} className="shrink-0 text-[var(--status-success)]" aria-hidden />
            <span>
              Tudo pronto! O sinal de <strong>{depositPercentage}%</strong> está ativo no Portal Público com reembolso automático para cancelamentos com pelo menos <strong>{autoRefundHours}h</strong> de antecedência.
            </span>
          </div>
          {publicPortalPath && (
            <Link
              href={publicPortalPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex cursor-pointer items-center gap-1 font-bold text-accent underline"
            >
              Abrir portal
              <ExternalLink size={13} aria-hidden />
            </Link>
          )}
        </div>
      )}

      {/* Navegação por abas */}
      <div
        role="tablist"
        aria-label="Seções de Pagamento Online"
        className="flex flex-wrap gap-2 rounded-2xl border border-border-subtle bg-surface p-1.5 shadow-2xs"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 min-w-[160px] cursor-pointer items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-accent text-accent-ink shadow-xs"
                  : "text-ink-secondary hover:bg-canvas/60 hover:text-ink"
              }`}
            >
              <Icon size={15} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{tab.label}</span>
              {tab.badge && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isActive
                      ? "bg-accent-ink/15 text-accent-ink"
                      : "bg-subtle text-ink-muted"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Aba 1: Gateways & Sandbox */}
      <div className={activeTab === "gateways" ? "block" : "hidden"}>
        <PaymentGatewaySettings onStatusChange={setConnectionStatus} />
      </div>

      {/* Formulário único das Abas 2 e 3 (Sinal + Política Anti-Falta) */}
      <form
        ref={paymentForm}
        onSubmit={handleSave}
        className={activeTab === "gateways" ? "hidden" : "space-y-6"}
      >
        {/* Aba 2: Cobrança de Sinal (Anti-No-Show) */}
        {activeTab === "deposit" && (
          <div className="space-y-6">
            {/* Card de Status Principal */}
            <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className={`grid size-10 place-items-center rounded-xl shrink-0 bg-subtle ${
                    enabled ? "text-[var(--status-success)]" : "text-ink-muted"
                  }`}
                >
                  <Zap size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">
                    Exigir Pagamento Online no Agendamento Público
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Quando ativado, o cliente deve pagar o sinal via PIX para confirmar o horário (assinantes ativos do Clube VIP continuam isentos).
                  </p>
                </div>
              </div>

              <div className="flex min-h-11 items-center gap-2 self-start sm:min-h-0 sm:self-auto">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => update({ enabled: e.target.checked })}
                  className="settings-switch"
                  role="switch"
                  aria-label="Exigir pagamento online no agendamento público"
                />
                <StatusDot
                  tone={enabled ? "success" : "neutral"}
                  label={enabled ? "Ativado" : "Desativado"}
                />
              </div>
            </div>

            {/* Porcentagem do Sinal */}
            <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-5">
              <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                <QrCode size={16} className="text-accent" />
                Valor do Sinal
              </h3>

              <div>
                <label className="text-xs font-semibold text-ink-secondary block mb-2">
                  Porcentagem do Sinal Exigida
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {[20, 30, 50, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      aria-pressed={depositPercentage === pct}
                      onClick={() => { setCustomDepositSelected(false); update({ depositPercentage: pct }); }}
                      className={`min-h-11 cursor-pointer rounded-xl border py-2.5 text-xs font-bold transition-colors sm:min-h-10 ${
                        depositPercentage === pct
                          ? "border-accent bg-accent-soft text-ink shadow-xs"
                          : "border-border-subtle bg-canvas/40 text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {pct === 100 ? "100% (Total)" : `${pct}%`}
                    </button>
                  ))}
                  <button type="button" aria-pressed={customDepositSelected} onClick={() => { setCustomDepositSelected(true); setCustomDepositPercentage(""); }} className="min-h-11 cursor-pointer rounded-xl border border-border-subtle bg-canvas/40 py-2.5 text-xs font-bold text-ink-secondary hover:text-ink sm:min-h-10">Outro valor</button>
                </div>
                {customDepositSelected && <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr]">
                  <select aria-label="Tipo do valor personalizado" value={customAmountMode} onChange={(event) => setCustomAmountMode(event.target.value as "PERCENTAGE" | "FIXED")} className="min-h-10 rounded-xl border border-border-subtle bg-canvas/40 px-3 text-sm text-ink"><option value="PERCENTAGE">Porcentagem (%)</option><option value="FIXED">Valor fixo (R$)</option></select>
                  <input aria-label={customAmountMode === "PERCENTAGE" ? "Porcentagem personalizada" : "Valor fixo personalizado em reais"} type="number" min="0.01" max={customAmountMode === "PERCENTAGE" ? 100 : undefined} step={customAmountMode === "PERCENTAGE" ? 1 : 0.01} value={customAmountMode === "PERCENTAGE" ? customDepositPercentage : customFixedAmount} onChange={(event) => {
                    if (customAmountMode === "PERCENTAGE") {
                      setCustomDepositPercentage(event.target.value);
                      const value = Number(event.target.value);
                      if (value >= 1 && value <= 100) update({ depositPercentage: value });
                    } else setCustomFixedAmount(event.target.value);
                  }} className="min-h-10 rounded-xl border border-border-subtle bg-canvas/40 px-3 text-sm text-ink" placeholder={customAmountMode === "PERCENTAGE" ? "15" : "25,00"} />
                  {customAmountMode === "FIXED" && <p className="sm:col-span-2 text-xs text-ink-muted">Simulação: o cliente pagará R$ {Number(customFixedAmount || 0).toFixed(2)} de sinal.</p>}
                </div>}
                <p className="text-xs text-ink-muted mt-2">
                  Simulação: para um serviço de <strong>R$ 100,00</strong>, o cliente pagará{" "}
                  <strong>R$ {customDepositSelected && customAmountMode === "FIXED" ? Number(customFixedAmount || 0).toFixed(2) : depositPercentage.toFixed(2)}</strong> via PIX no agendamento para garantir o horário.
                </p>
              </div>

              <div className="hidden">
                <label className="text-xs font-semibold text-ink-secondary block">
                  Chave PIX para Recebimento Automático
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(["CNPJ", "EMAIL", "PHONE", "EVP"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={pixKeyType === type}
                      onClick={() => update({ pixKeyType: type })}
                      className={`min-h-10 cursor-pointer rounded-lg border py-1.5 text-xs font-semibold transition-colors ${
                        pixKeyType === type
                          ? "border-accent bg-accent text-accent-ink"
                          : "border-border-subtle bg-canvas/40 text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {type === "PHONE" ? "Telefone" : type}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  placeholder="Insira sua chave PIX aqui..."
                  value={pixKey}
                  onChange={(e) => update({ pixKey: e.target.value })}
                  className="w-full rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2.5 text-xs text-ink font-mono"
                />
                <p className="text-[11px] text-ink-muted">
                  A chave PIX também é sincronizada automaticamente com sua configuração de pagamentos para emissão de cobranças estáticas quando aplicável.
                </p>
              </div>
              <p className="rounded-xl border border-accent/20 bg-accent/5 p-3 text-sm text-ink-secondary">O QR Code Pix dinâmico é gerado automaticamente pelo gateway conectado (Asaas ou Mercado Pago).</p>
            </div>
          </div>
        )}

        {/* Aba 3: Política Anti-Falta e Reembolso */}
        {activeTab === "policy" && (
          <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs space-y-5">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2">
              <Shield size={16} className="text-accent" />
              Política Anti-Falta e Reembolso Automático
            </h3>

            <div>
              <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                Prazo Mínimo para Cancelamento com Reembolso
              </label>
              <select
                value={autoRefundHours}
                onChange={(e) => update({ autoRefundHours: Number(e.target.value) })}
                className="w-full cursor-pointer rounded-xl border border-border-subtle bg-canvas/40 px-3 py-2.5 text-xs text-ink"
              >
                <option value={6}>Até 6 horas antes do horário</option>
                <option value={12}>Até 12 horas antes do horário</option>
                <option value={24}>Até 24 horas antes do horário (Recomendado)</option>
                <option value={48}>Até 48 horas antes do horário</option>
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs space-y-1">
                <p className="font-bold text-emerald-700 dark:text-emerald-400">
                  Dentro do prazo (≥ {autoRefundHours}h antes)
                </p>
                <p className="text-ink-secondary">
                  O cancelamento (pelo link público, WhatsApp IA ou painel) registra automaticamente o <strong>reembolso do sinal</strong> e lança a devolução no Extrato Financeiro.
                </p>
              </div>
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 text-xs space-y-1">
                <p className="font-bold text-amber-700 dark:text-amber-400">
                  Fora do prazo (&lt; {autoRefundHours}h) ou No-Show
                </p>
                <p className="text-ink-secondary">
                  O sinal pago é <strong>retido</strong> conforme sua política anti-falta e registrado como <em>Sinal Retido</em> no Extrato Financeiro.
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-ink-secondary block mb-1.5">
                Texto Exibido ao Cliente no Agendamento
              </label>
              <textarea
                rows={4}
                value={noShowPolicy}
                onChange={(e) => update({ noShowPolicy: e.target.value })}
                className="w-full rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs text-ink resize-y"
              />
            </div>

            <div className="rounded-xl border border-border-subtle bg-canvas/30 p-3 text-xs text-ink-secondary flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 text-[var(--status-warning)] mt-0.5" />
              <span>
                Este aviso será exibido com destaque antes do cliente concluir a reserva no Portal Público do seu estabelecimento.
              </span>
            </div>
          </div>
        )}

        {/* Rodapé com botão de salvar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-3 shadow-2xs">
          <p className="text-xs text-ink-muted">
            {isDirty
              ? "Você tem alterações não salvas nas regras de sinal e política anti-falta."
              : "Todas as configurações de sinal e política estão sincronizadas com o banco."}
          </p>
          <button
            type="submit"
            disabled={saving || !isDirty}
            className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent-hover transition-colors disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save size={14} />
                Salvar Configurações
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
