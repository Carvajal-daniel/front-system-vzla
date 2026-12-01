"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  Eye,
  EyeOff,
  ExternalLink,
  FlaskConical,
  KeyRound,
  Link2,
  Loader2,
  QrCode,
  Save,
  ShieldCheck,
  MessageSquareText,
  Unlink,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/ui/auth-guard";
import { Button } from "@/components/ui/button";
import { StatusBadge, StatusDot } from "@/components/ui/status-badge";
import { ApiError, getApiBaseUrl } from "@/lib/api-client";
import { useCompanySettings } from "@/lib/use-company-settings";
import {
  authorizeMercadoPagoOAuth,
  connectExistingAsaas,
  createAsaasExpressSubaccount,
  disconnectMercadoPagoOAuth,
  getPaymentConnectionStatus,
  getPaymentGatewayConfig,
  getWebhookUrl,
  paymentError,
  providerLabels,
  updatePaymentGatewayConfig,
  type GatewaySettings,
  type PaymentConnectionStatus,
  type PaymentEnvironment,
  type PaymentProvider,
} from "@/lib/online-payments";

const paymentFieldClass =
  "min-h-10 w-full cursor-pointer rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";

interface PaymentGatewaySettingsProps {
  onStatusChange?: (status: PaymentConnectionStatus) => void;
}

function oauthErrorMessage(reason: string | null) {
  switch (reason) {
    case "OAUTH_INVALID_STATE":
      return "A sessão de autorização expirou ou é inválida. Tente conectar novamente.";
    case "OAUTH_PROVIDER_NOT_CONFIGURED":
      return "A integração OAuth do Mercado Pago ainda não está configurada no servidor.";
    case "access_denied":
      return "A autorização no Mercado Pago foi cancelada antes de concluir.";
    default:
      return "Não foi possível concluir a conexão com o Mercado Pago. Tente novamente.";
  }
}

export function PaymentGatewaySettings({ onStatusChange }: PaymentGatewaySettingsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { session } = useSession();
  const { settings } = useCompanySettings(session.company.id, undefined, true, true);

  const [status, setStatus] = useState<PaymentConnectionStatus | null>(null);
  const [gatewayConfig, setGatewayConfig] = useState<GatewaySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [oauthBanner, setOauthBanner] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Ações Mercado Pago
  const [connectingMp, setConnectingMp] = useState(false);
  const [disconnectingMp, setDisconnectingMp] = useState(false);

  // Modal Asaas Express
  const [asaasModalOpen, setAsaasModalOpen] = useState(false);
  const [submittingAsaas, setSubmittingAsaas] = useState(false);
  const [asaasError, setAsaasError] = useState("");
  const [asaasName, setAsaasName] = useState("");
  const [asaasEmail, setAsaasEmail] = useState("");
  const [asaasCpfCnpj, setAsaasCpfCnpj] = useState("");
  const [asaasPhone, setAsaasPhone] = useState("");
  const [asaasIncome, setAsaasIncome] = useState("10000");
  const [asaasAddress, setAsaasAddress] = useState("");
  const [asaasAddressNumber, setAsaasAddressNumber] = useState("");
  const [asaasPostalCode, setAsaasPostalCode] = useState("");

  // Acordeão de conexão Asaas existente via API Key (sem exigir token de webhook)
  const [manualAsaasOpen, setManualAsaasOpen] = useState(false);
  const [manualApiKey, setManualApiKey] = useState("");
  const [manualStaticPixKey, setManualStaticPixKey] = useState("");
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState("");

  // Toggle Sandbox
  const [togglingSandbox, setTogglingSandbox] = useState(false);

  // Configuração unificada de Gateway, Ambiente, Credenciais e Automação IA
  const [selectedProvider, setSelectedProvider] = useState<PaymentProvider>("NONE");
  const [selectedEnvironment, setSelectedEnvironment] = useState<PaymentEnvironment>("SANDBOX");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [webhookTokenInput, setWebhookTokenInput] = useState("");
  const [showWebhookToken, setShowWebhookToken] = useState(false);
  const [enablePixDeposit, setEnablePixDeposit] = useState(true);
  const [enableClubCheckout, setEnableClubCheckout] = useState(true);
  const [savingGatewayForm, setSavingGatewayForm] = useState(false);
  const [gatewayFormError, setGatewayFormError] = useState("");
  const [savingAiToggle, setSavingAiToggle] = useState<"pix" | "club" | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const loadPaymentData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError("");
      try {
        const [connectionStatus, config] = await Promise.all([
          getPaymentConnectionStatus(signal),
          getPaymentGatewayConfig(signal),
        ]);
        if (signal?.aborted) return;
        setStatus(connectionStatus);
        setGatewayConfig(config);
        setSelectedProvider(config.paymentProvider);
        setSelectedEnvironment(config.paymentProvider === "SANDBOX" ? "SANDBOX" : config.environment ?? "SANDBOX");
        setEnablePixDeposit(config.enablePixDeposit ?? true);
        setEnableClubCheckout(config.enableClubCheckout ?? true);
        setManualStaticPixKey(config.staticPixKey ?? "");
        onStatusChange?.(connectionStatus);
      } catch {
        if (!signal?.aborted) {
          setLoadError("Não foi possível carregar o status de conexão dos pagamentos.");
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [onStatusChange],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadPaymentData(controller.signal);
    return () => controller.abort();
  }, [loadPaymentData]);

  // Detecta o retorno OAuth do Mercado Pago (?oauth=success ou ?oauth=error) e limpa a URL.
  useEffect(() => {
    const oauthResult = searchParams.get("oauth");
    if (!oauthResult) return;

    if (oauthResult === "success") {
      const message = "Conta Mercado Pago conectada com sucesso! Seus recebimentos online já estão ativos.";
      setOauthBanner({ type: "success", message });
      toast.success(message);
      void loadPaymentData();
    } else if (oauthResult === "error") {
      const message = oauthErrorMessage(searchParams.get("reason"));
      setOauthBanner({ type: "error", message });
      toast.error(message);
    }

    router.replace("/owner/settings?tab=payments", { scroll: false });
  }, [searchParams, router, loadPaymentData]);

  const openAsaasModal = () => {
    const brAddress = settings.address && "postalCode" in settings.address ? settings.address : null;
    setAsaasName(session.company.companyName || "");
    setAsaasEmail(session.email || "");
    setAsaasPhone(session.phone || "");
    setAsaasCpfCnpj(settings.documents?.businessDoc || settings.documents?.personalDoc || "");
    setAsaasAddress(brAddress?.street || "");
    setAsaasAddressNumber(brAddress?.number || "");
    setAsaasPostalCode(brAddress?.postalCode || "");
    setAsaasIncome("10000");
    setAsaasError("");
    setAsaasModalOpen(true);
  };

  const handleConnectMercadoPago = async () => {
    if (connectingMp) return;
    setConnectingMp(true);
    try {
      const { authorizationUrl } = await authorizeMercadoPagoOAuth();
      window.location.assign(authorizationUrl);
    } catch (error) {
      const message =
        error instanceof ApiError && error.code === "OAUTH_PROVIDER_NOT_CONFIGURED"
          ? "A conexão 1 clique com o Mercado Pago ainda não foi habilitada no servidor."
          : paymentError(error, "Não foi possível iniciar a conexão com o Mercado Pago.");
      toast.error(message);
      setConnectingMp(false);
    }
  };

  const handleDisconnectMercadoPago = async () => {
    if (disconnectingMp) return;
    setDisconnectingMp(true);
    try {
      await disconnectMercadoPagoOAuth();
      toast.success("Conta Mercado Pago desconectada.");
      await loadPaymentData();
    } catch (error) {
      toast.error(paymentError(error, "Não foi possível desconectar a conta Mercado Pago."));
    } finally {
      setDisconnectingMp(false);
    }
  };

  const handleCreateAsaasSubaccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingAsaas) return;
    setAsaasError("");

    const incomeNumber = Number(asaasIncome.replace(",", "."));
    if (!Number.isFinite(incomeNumber) || incomeNumber <= 0) {
      setAsaasError("Informe um faturamento mensal estimado válido.");
      return;
    }

    setSubmittingAsaas(true);
    try {
      await createAsaasExpressSubaccount({
        name: asaasName.trim(),
        email: asaasEmail.trim(),
        cpfCnpj: asaasCpfCnpj.trim(),
        mobilePhone: asaasPhone.trim(),
        incomeValue: incomeNumber,
        ...(asaasAddress.trim() ? { address: asaasAddress.trim() } : {}),
        ...(asaasAddressNumber.trim() ? { addressNumber: asaasAddressNumber.trim() } : {}),
        ...(asaasPostalCode.trim() ? { postalCode: asaasPostalCode.trim() } : {}),
      });
      toast.success("Conta Asaas criada e ativada com sucesso! O Pix já está pronto para receber.");
      setAsaasModalOpen(false);
      await loadPaymentData();
    } catch (error) {
      const message =
        error instanceof ApiError && error.code === "ASAAS_MASTER_NOT_CONFIGURED"
          ? "A criação automática de conta Asaas ainda não foi configurada no servidor. Use a opção de chave manual abaixo."
          : paymentError(error, "Não foi possível criar a conta Asaas automática.");
      setAsaasError(message);
    } finally {
      setSubmittingAsaas(false);
    }
  };

  const handleSaveManualAsaas = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingManual) return;
    const trimmedKey = manualApiKey.trim();
    if (trimmedKey.length < 12) {
      setManualError("Informe uma API Key válida do Asaas.");
      return;
    }
    setSavingManual(true);
    setManualError("");
    try {
      await connectExistingAsaas({
        apiKey: trimmedKey,
        staticPixKey: manualStaticPixKey.trim() || null,
      });
      setManualApiKey("");
      toast.success("Conta Asaas conectada com sucesso!");
      await loadPaymentData();
    } catch (error) {
      setManualError(paymentError(error, "Não foi possível validar a API Key do Asaas."));
    } finally {
      setSavingManual(false);
    }
  };

  const handleToggleSandbox = async () => {
    if (togglingSandbox || !status) return;
    setTogglingSandbox(true);
    const enabling = status.provider !== "SANDBOX";
    try {
      await updatePaymentGatewayConfig({
        paymentProvider: enabling ? "SANDBOX" : "NONE",
        environment: enabling ? "SANDBOX" : selectedEnvironment,
        enablePixDeposit,
        enableClubCheckout,
        staticPixKey: gatewayConfig?.staticPixKey ?? null,
      });
      toast.success(
        enabling
          ? "Modo Sandbox ativado para testes locais sem dinheiro real."
          : "Modo Sandbox desativado.",
      );
      await loadPaymentData();
    } catch (error) {
      toast.error(paymentError(error, "Não foi possível alterar o modo Sandbox."));
    } finally {
      setTogglingSandbox(false);
    }
  };

  const handleSaveGatewayConfig = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingGatewayForm) return;
    setGatewayFormError("");

    const trimmedApiKey = apiKeyInput.trim();
    const trimmedWebhookToken = webhookTokenInput.trim();
    const effectiveEnv: PaymentEnvironment =
      selectedProvider === "SANDBOX" ? "SANDBOX" : selectedEnvironment;

    // Validação preventiva alinhada às regras do backend (/payments/config) antes de enviar.
    if (selectedProvider === "ASAAS") {
      const hasExisting = gatewayConfig?.paymentProvider === "ASAAS" && gatewayConfig.hasProviderApiKey;
      if (!trimmedApiKey && !hasExisting) {
        setGatewayFormError("Informe a API Key do Asaas (mínimo 12 caracteres).");
        return;
      }
      if (trimmedApiKey && trimmedApiKey.length < 12) {
        setGatewayFormError("A API Key do Asaas deve ter pelo menos 12 caracteres.");
        return;
      }
    }

    if (selectedProvider === "MERCADO_PAGO") {
      const hasExistingKey = gatewayConfig?.paymentProvider === "MERCADO_PAGO" && gatewayConfig.hasProviderApiKey;
      const hasExistingHook = gatewayConfig?.paymentProvider === "MERCADO_PAGO" && gatewayConfig.hasWebhookToken;
      if ((!trimmedApiKey && !hasExistingKey) || (!trimmedWebhookToken && !hasExistingHook)) {
        setGatewayFormError("Informe o Access Token e a chave secreta do webhook do Mercado Pago (ou conecte via OAuth abaixo).");
        return;
      }
      if (trimmedApiKey && trimmedApiKey.length < 12) {
        setGatewayFormError("O Access Token do Mercado Pago deve ter pelo menos 12 caracteres.");
        return;
      }
      if (trimmedWebhookToken && trimmedWebhookToken.length < 32) {
        setGatewayFormError("A chave secreta do webhook do Mercado Pago deve ter pelo menos 32 caracteres.");
        return;
      }
    }

    setSavingGatewayForm(true);
    try {
      await updatePaymentGatewayConfig({
        paymentProvider: selectedProvider,
        environment: effectiveEnv,
        enablePixDeposit,
        enableClubCheckout,
        ...(trimmedApiKey ? { providerApiKey: trimmedApiKey } : {}),
        ...(trimmedWebhookToken ? { webhookToken: trimmedWebhookToken } : {}),
        staticPixKey: gatewayConfig?.staticPixKey ?? null,
      });
      setApiKeyInput("");
      setWebhookTokenInput("");
      toast.success("Configurações de pagamento e ambiente salvas com sucesso!");
      await loadPaymentData();
    } catch (error) {
      const message = paymentError(error, "Não foi possível salvar a configuração do gateway.");
      setGatewayFormError(message);
      toast.error(message);
    } finally {
      setSavingGatewayForm(false);
    }
  };

  // Persiste os toggles independentes da Recepcionista IA sem reenviar providerApiKey (evita PAYMENT_PROVIDER_IN_USE).
  const handleToggleAiSetting = async (field: "pix" | "club", nextValue: boolean) => {
    if (savingAiToggle) return;
    const prevPix = enablePixDeposit;
    const prevClub = enableClubCheckout;
    const nextPix = field === "pix" ? nextValue : prevPix;
    const nextClub = field === "club" ? nextValue : prevClub;

    setEnablePixDeposit(nextPix);
    setEnableClubCheckout(nextClub);
    setSavingAiToggle(field);

    try {
      const updated = await updatePaymentGatewayConfig({
        paymentProvider: gatewayConfig?.paymentProvider ?? selectedProvider,
        environment: gatewayConfig?.environment ?? selectedEnvironment,
        enablePixDeposit: nextPix,
        enableClubCheckout: nextClub,
      });
      setGatewayConfig(updated);
      toast.success(
        field === "pix"
          ? nextValue
            ? "Cobrança automática de Sinal via Pix na IA ativada."
            : "Cobrança automática de Sinal via Pix na IA desativada."
          : nextValue
            ? "Venda automática do Clube VIP via IA ativada."
            : "Venda automática do Clube VIP via IA desativada.",
      );
    } catch (error) {
      setEnablePixDeposit(prevPix);
      setEnableClubCheckout(prevClub);
      toast.error(paymentError(error, "Não foi possível atualizar a automação da Recepcionista IA."));
    } finally {
      setSavingAiToggle(null);
    }
  };

  const handleCopyWebhookUrl = async () => {
    const url = getWebhookUrl(
      selectedProvider,
      session.company.id,
      selectedProvider === gatewayConfig?.paymentProvider ? gatewayConfig?.webhookPath : undefined,
    );
    try {
      await navigator.clipboard.writeText(url);
      setCopiedWebhook(true);
      toast.success("URL de Webhook copiada!");
      window.setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      toast.error("Não foi possível copiar automaticamente. Selecione e copie a URL.");
    }
  };

  const isMpConnected = status?.provider === "MERCADO_PAGO" && status.connected;
  const isAsaasConnected = status?.provider === "ASAAS" && status.connected;
  const isSandboxActive = status?.provider === "SANDBOX" && status.connected;
  const isSandboxEnvironment =
    gatewayConfig?.environment === "SANDBOX" || status?.provider === "SANDBOX";
  const effectiveEnvironment: PaymentEnvironment =
    selectedProvider === "SANDBOX" ? "SANDBOX" : selectedEnvironment;
  const webhookUrlPreview = getWebhookUrl(
    selectedProvider,
    session.company.id,
    selectedProvider === gatewayConfig?.paymentProvider ? gatewayConfig?.webhookPath : undefined,
  );
  const mpOAuthAvailable = status ? status.capabilities.mercadoPagoOAuthAvailable : true;
  const asaasExpressAvailable = status ? status.capabilities.asaasExpressAvailable : true;
  const highlightFallbackOptions = Boolean(
    status && !status.connected && (!mpOAuthAvailable || !asaasExpressAvailable),
  );

  return (
    <section className="space-y-4" aria-labelledby="payment-hub-heading">
      {/* Banner de retorno OAuth */}
      {oauthBanner && (
        <div
          role={oauthBanner.type === "error" ? "alert" : "status"}
          className="flex items-start justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-sm text-ink"
        >
          <div className="flex items-start gap-2.5">
            {oauthBanner.type === "success" ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--status-success)]" aria-hidden />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-[var(--status-danger)]" aria-hidden />
            )}
            <span>{oauthBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setOauthBanner(null)}
            aria-label="Fechar aviso"
            className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-lg p-1 text-ink-secondary hover:bg-subtle hover:text-ink sm:min-h-8 sm:min-w-8"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Banner de Status Atual no Topo */}
      <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs transition-colors">
        {loading ? (
          <div className="flex items-center gap-3 text-sm text-ink-secondary">
            <Loader2 className="size-4 animate-spin text-accent" aria-hidden />
            Carregando status de recebimento online…
          </div>
        ) : loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="alert" className="text-sm text-[var(--status-danger-ink)]">
              {loadError}
            </p>
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer"
              onClick={() => void loadPaymentData()}
            >
              Tentar novamente
            </Button>
          </div>
        ) : status?.connected ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-subtle text-[var(--status-success)]">
                <CheckCircle2 className="size-5" aria-hidden />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 id="payment-hub-heading" className="text-sm font-bold text-ink">
                    Recebimentos Online Ativos
                  </h3>
                  <StatusBadge tone="success" label={providerLabels[status.provider]} />
                  {isSandboxEnvironment ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200">
                      <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
                      Modo Sandbox / Teste
                    </span>
                  ) : (
                    <StatusDot tone="success" label="Produção (ao vivo)" />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-ink-secondary">
                  {status.accountLabel
                    ? `Conta conectada: ${status.accountLabel}`
                    : isSandboxEnvironment
                      ? "Modo de testes ativo — cobranças e aprovações simuladas sem dinheiro real."
                      : "Sua conta está conectada e pronta para receber Pix e assinaturas."}
                </p>
              </div>
            </div>
            {(status.mpUserId || status.walletId) && (
              <span className="self-start rounded-lg bg-subtle px-2.5 py-1 font-mono text-xs text-ink-secondary sm:self-center">
                {status.mpUserId ? `ID MP: ${status.mpUserId}` : `Carteira: ${status.walletId}`}
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-subtle text-[var(--status-warning)]">
              <AlertCircle className="size-5" aria-hidden />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 id="payment-hub-heading" className="text-sm font-bold text-ink">
                  Recebimentos Online Pendentes de Conexão
                </h3>
                {isSandboxEnvironment ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200">
                    <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
                    Ambiente Sandbox / Teste
                  </span>
                ) : (
                  <StatusDot tone="neutral" label="Aguardando configuração" />
                )}
              </div>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Conecte sua conta do Mercado Pago em 1 clique, configure sua API Key do Asaas ou ative o modo Sandbox para testes sem dinheiro real.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Configuração do Gateway, Ambiente, Webhook e Automação da Recepcionista IA */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Formulário de Gateway, Ambiente e Credenciais */}
        <form
          onSubmit={handleSaveGatewayConfig}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-2 text-base font-bold text-ink">
                  <KeyRound className="size-4 text-accent" aria-hidden="true" />
                  Configuração do Gateway &amp; Ambiente
                </h4>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Defina o provedor ativo, alterne entre Sandbox e Produção e configure sua chave de API.
                </p>
              </div>
              {effectiveEnvironment === "SANDBOX" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200">
                  <FlaskConical className="size-3.5 shrink-0" aria-hidden="true" />
                  Modo de Teste (Sandbox)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                  Produção
                </span>
              )}
            </div>

            {/* Seletor de Gateway Ativo */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-ink-secondary">
                Gateway ativo
              </span>
              <div
                role="radiogroup"
                aria-label="Gateway de pagamento ativo"
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
              >
                {(
                  [
                    { id: "ASAAS", label: "Asaas" },
                    { id: "MERCADO_PAGO", label: "Mercado Pago" },
                    { id: "SANDBOX", label: "Sandbox" },
                    { id: "NONE", label: "Desativado" },
                  ] as const
                ).map((option) => {
                  const active = selectedProvider === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        setSelectedProvider(option.id);
                        if (option.id === "SANDBOX") {
                          setSelectedEnvironment("SANDBOX");
                        }
                        setGatewayFormError("");
                      }}
                      className={`min-h-10 cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                        active
                          ? "border-accent bg-accent text-accent-ink shadow-xs"
                          : "border-border-subtle bg-canvas/40 text-ink-secondary hover:border-border-strong hover:text-ink"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Seletor de Ambiente (Sandbox / Teste vs. Produção) */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-ink-secondary">
                Ambiente de execução
              </span>
              <div
                role="radiogroup"
                aria-label="Ambiente de pagamento"
                className="grid grid-cols-2 gap-2"
              >
                {(
                  [
                    {
                      id: "SANDBOX" as const,
                      label: "Sandbox / Teste",
                      hint: "Simulação sem cobrança real",
                    },
                    {
                      id: "PRODUCTION" as const,
                      label: "Produção",
                      hint: "Cobranças reais via Pix e Cartão",
                    },
                  ]
                ).map((env) => {
                  const isLockedToSandbox = selectedProvider === "SANDBOX" && env.id === "PRODUCTION";
                  const active = effectiveEnvironment === env.id;
                  return (
                    <button
                      key={env.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={isLockedToSandbox}
                      onClick={() => setSelectedEnvironment(env.id)}
                      className={`flex min-h-12 cursor-pointer flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-45 ${
                        active
                          ? env.id === "SANDBOX"
                            ? "border-amber-500/60 bg-amber-500/12 text-ink dark:border-amber-400/50 dark:bg-amber-500/20"
                            : "border-emerald-500/55 bg-emerald-500/10 text-ink dark:border-emerald-400/45 dark:bg-emerald-500/15"
                          : "border-border-subtle bg-canvas/40 text-ink-secondary hover:border-border-strong hover:text-ink"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-bold text-ink">
                        {env.id === "SANDBOX" ? (
                          <FlaskConical className="size-3.5 text-amber-600 dark:text-amber-300" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        )}
                        {env.label}
                      </span>
                      <span className="mt-0.5 text-[11px] text-ink-muted">{env.hint}</span>
                    </button>
                  );
                })}
              </div>

              {effectiveEnvironment === "SANDBOX" && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200">
                  <FlaskConical className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300" aria-hidden="true" />
                  <span>
                    <strong>Ambiente de teste ativo:</strong> os Pix gerados na Agenda, Portal e WhatsApp podem ser aprovados manualmente pelo simulador sem movimentar valores reais.
                  </span>
                </div>
              )}
            </div>

            {/* Chave de API / Token (oculta segredos salvos) */}
            {(selectedProvider === "ASAAS" || selectedProvider === "MERCADO_PAGO") && (
              <div className="space-y-3 rounded-xl border border-border-subtle bg-canvas/40 p-3.5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="gateway-api-key" className="text-xs font-semibold text-ink">
                      {selectedProvider === "ASAAS"
                        ? "Chave de API do Asaas (API Key)"
                        : "Access Token do Mercado Pago"}
                    </label>
                    {gatewayConfig?.paymentProvider === selectedProvider && gatewayConfig.hasProviderApiKey && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        Chave configurada
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="gateway-api-key"
                      type={showApiKey ? "text" : "password"}
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      autoComplete="new-password"
                      placeholder={
                        gatewayConfig?.paymentProvider === selectedProvider && gatewayConfig.hasProviderApiKey
                          ? "•••••••••••••••••••• (preencha apenas para substituir)"
                          : selectedProvider === "ASAAS"
                            ? "$aact_..."
                            : "APP_USR-..."
                      }
                      className={`${paymentFieldClass} pr-10 font-mono text-xs`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      aria-label={showApiKey ? "Ocultar chave" : "Mostrar chave"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink"
                    >
                      {showApiKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                {selectedProvider === "MERCADO_PAGO" && (
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="gateway-webhook-token" className="text-xs font-semibold text-ink">
                        Chave secreta do Webhook (Mercado Pago)
                      </label>
                      {gatewayConfig?.paymentProvider === "MERCADO_PAGO" && gatewayConfig.hasWebhookToken && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                          Token configurado
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="gateway-webhook-token"
                        type={showWebhookToken ? "text" : "password"}
                        value={webhookTokenInput}
                        onChange={(e) => setWebhookTokenInput(e.target.value)}
                        autoComplete="new-password"
                        placeholder={
                          gatewayConfig?.paymentProvider === "MERCADO_PAGO" && gatewayConfig.hasWebhookToken
                            ? "•••••••••••••••••••• (preencha apenas para substituir)"
                            : "Assinatura secreta (mín. 32 caracteres)"
                        }
                        className={`${paymentFieldClass} pr-10 font-mono text-xs`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowWebhookToken((v) => !v)}
                        aria-label={showWebhookToken ? "Ocultar token do webhook" : "Mostrar token do webhook"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink"
                      >
                        {showWebhookToken ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* URL de Webhook (POST /webhooks/payments/:provider) com botão copiar em 1 clique */}
            <div className="space-y-1.5 rounded-xl border border-border-subtle bg-subtle/50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Link2 className="size-3.5 text-accent" aria-hidden="true" />
                  URL do Webhook (<code className="font-mono text-[11px]">POST /webhooks/payments/:provider</code>)
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyWebhookUrl()}
                  className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {copiedWebhook ? (
                    <>
                      <Check className="size-3.5 text-[var(--status-success)]" aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" aria-hidden="true" />
                      Copiar URL
                    </>
                  )}
                </button>
              </div>
              <code className="block break-all rounded-lg border border-border-subtle bg-surface px-2.5 py-2 font-mono text-[11px] text-ink-secondary">
                {webhookUrlPreview}
              </code>
              <p className="text-[11px] text-ink-muted">
                Cadastre esta URL no painel do seu gateway para confirmar pagamentos Pix e assinaturas em tempo real.
              </p>
            </div>

            {gatewayFormError && (
              <p role="alert" className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger-ink)]">
                {gatewayFormError}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-3">
            <Button
              type="submit"
              disabled={savingGatewayForm || loading}
              className="min-h-10 cursor-pointer bg-accent text-xs font-semibold text-accent-ink hover:bg-accent-hover"
            >
              {savingGatewayForm ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Salvando…
                </>
              ) : (
                <>
                  <Save className="size-4" aria-hidden="true" />
                  Salvar configuração do gateway
                </>
              )}
            </Button>
          </div>
        </form>

        {/* Toggles Independentes da Recepcionista IA */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="space-y-4">
            <div>
              <h4 className="flex items-center gap-2 text-base font-bold text-ink">
                <Bot className="size-4 text-accent" aria-hidden="true" />
                Pagamentos Automáticos na Recepcionista IA
              </h4>
              <p className="mt-0.5 text-xs text-ink-muted">
                Controle de forma independente o que a Recepcionista IA pode cobrar automaticamente pelo WhatsApp.
              </p>
            </div>

            <div className="space-y-3">
              {/* Toggle 1: Sinal via Pix na IA */}
              <div className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-canvas/40 p-3.5">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/12 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                    <QrCode className="size-4" aria-hidden="true" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-ink">
                      Cobrança automática de Sinal via Pix na IA
                    </p>
                    <p className="text-[11px] leading-relaxed text-ink-secondary">
                      Pré-reserva o horário por 15 minutos (<code className="font-mono">PENDING_PAYMENT</code>) e envia o código Pix Copia e Cola no WhatsApp para clientes não isentos.
                    </p>
                  </div>
                </div>
                <label className="flex shrink-0 cursor-pointer items-center pt-0.5">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label="Cobrança automática de Sinal via Pix na IA"
                    checked={enablePixDeposit}
                    disabled={loading || savingAiToggle !== null}
                    onChange={(e) => void handleToggleAiSetting("pix", e.target.checked)}
                    className="settings-switch disabled:cursor-not-allowed"
                  />
                </label>
              </div>

              {/* Toggle 2: Venda do Clube VIP via IA */}
              <div className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-canvas/40 p-3.5">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    <Crown className="size-4" aria-hidden="true" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-ink">
                      Venda automática do Clube VIP via IA (Pix + Link de Cartão)
                    </p>
                    <p className="text-[11px] leading-relaxed text-ink-secondary">
                      Permite que a Recepcionista IA apresente o plano em destaque, ofereça renovação e gere cobrança Pix (1 mês) ou link recorrente de cartão.
                    </p>
                  </div>
                </div>
                <label className="flex shrink-0 cursor-pointer items-center pt-0.5">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label="Venda automática do Clube VIP via IA"
                    checked={enableClubCheckout}
                    disabled={loading || savingAiToggle !== null}
                    onChange={(e) => void handleToggleAiSetting("club", e.target.checked)}
                    className="settings-switch disabled:cursor-not-allowed"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border-subtle bg-subtle/40 px-3.5 py-2.5 text-[11px] text-ink-secondary">
            Assinantes ativos do <strong>Clube VIP</strong> permanecem sempre isentos de sinal na agenda e na Recepcionista IA, mesmo em serviços fora da cobertura do plano.
          </div>
        </div>
      </div>

      {/* Hub de Provedores (Conexão Expressa 1-Clique) */}
      <div data-motion="stagger" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card Mercado Pago (1 Clique) */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-2 text-base font-bold text-ink">
                  <ShieldCheck className="size-5 text-accent" aria-hidden />
                  Mercado Pago
                </h4>
                <p className="mt-1 text-xs text-ink-muted">
                  Conecte sua conta Mercado Pago em 1 clique com renovação automática de credenciais.
                </p>
              </div>
              {isMpConnected && (
                <StatusBadge tone="success" label="Conta Mercado Pago conectada" className="shrink-0" />
              )}
            </div>

            {isMpConnected ? (
              <div className="space-y-1.5 rounded-xl border border-border-subtle bg-subtle/50 p-3 text-xs">
                <p className="font-semibold text-ink">
                  {status?.accountLabel || "Conta vinculada via OAuth"}
                </p>
                {status?.mpUserId && (
                  <p className="font-mono text-xs text-ink-muted">
                    ID da conta: {status.mpUserId}
                  </p>
                )}
                {gatewayConfig?.webhookPath && (
                  <div className="pt-1">
                    <p className="text-xs text-ink-muted">URL do webhook:</p>
                    <code className="mt-0.5 block break-all rounded-lg bg-surface px-2 py-1 text-xs text-ink-secondary">
                      {getApiBaseUrl() + gatewayConfig.webhookPath}
                    </code>
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs text-ink-secondary">
                Ideal para quem já usa Mercado Pago no dia a dia. Sem copiar tokens ou configurar chaves manualmente.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {isMpConnected ? (
              <Button
                type="button"
                variant="outline"
                disabled={disconnectingMp}
                onClick={() => void handleDisconnectMercadoPago()}
                className="cursor-pointer border-[var(--status-danger-border)] text-[var(--status-danger-ink)] hover:bg-[var(--status-danger-bg)]"
              >
                {disconnectingMp ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Unlink className="size-4" aria-hidden />
                )}
                {disconnectingMp ? "Desconectando…" : "Desconectar"}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={connectingMp || !mpOAuthAvailable}
                onClick={() => void handleConnectMercadoPago()}
                variant="outline"
                className="w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
              >
                {connectingMp ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <ExternalLink className="size-4" aria-hidden />
                )}
                {connectingMp ? "Redirecionando…" : "Conectar com Mercado Pago"}
              </Button>
            )}
          </div>
        </div>

        {/* Card Asaas (Ativação Expressa + Fallback Manual) */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="flex items-center gap-2 text-base font-bold text-ink">
                  <MessageSquareText className="size-5 text-accent" aria-hidden />
                  Asaas Pix &amp; Assinaturas
                </h4>
                <p className="mt-1 text-xs text-ink-muted">
                  Crie sua subconta Asaas automaticamente em segundos para receber sinais via Pix e mensalidades do Clube VIP.
                </p>
              </div>
              {isAsaasConnected && (
                <StatusBadge tone="success" label="Conta Asaas conectada" className="shrink-0" />
              )}
            </div>

            {isAsaasConnected ? (
              <div className="space-y-1 rounded-xl border border-border-subtle bg-subtle/50 p-3 text-xs">
                <p className="font-semibold text-ink">
                  {status?.accountLabel || "Conta Asaas ativa"}
                </p>
                {status?.walletId && (
                  <p className="font-mono text-xs text-ink-muted">
                    Wallet ID: {status.walletId}
                  </p>
                )}
              </div>
            ) : (
              <p className="rounded-xl border border-border-subtle bg-canvas/40 p-3 text-xs text-ink-secondary">
                Suporta Pix dinâmico com expiração curta (15 min) para sinais anti-no-show no Portal Público e cobranças recorrentes.
              </p>
            )}
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={!asaasExpressAvailable}
                onClick={openAsaasModal}
                variant="outline"
                className="w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
              >
                <MessageSquareText className="size-4" aria-hidden />
                {isAsaasConnected ? "Recriar / Atualizar Conta Asaas" : "Ativar Conta Asaas Automática"}
              </Button>
            </div>

            {/* Conexão direta de conta Asaas existente via API Key (sem exigir webhook token) */}
            <div
              className={`border-t border-border-subtle pt-2.5 ${
                highlightFallbackOptions && !isAsaasConnected
                  ? "rounded-xl border border-accent/35 bg-accent/5 p-3"
                  : ""
              }`}
            >
              <button
                type="button"
                onClick={() => setManualAsaasOpen((open) => !open)}
                className="flex w-full cursor-pointer items-center justify-between gap-1.5 text-xs font-semibold text-ink hover:text-accent"
              >
                <span className="flex items-center gap-1.5">
                  <KeyRound className="size-3.5 text-accent" aria-hidden />
                  Já possui conta Asaas? Conectar via API Key
                </span>
                {manualAsaasOpen || (highlightFallbackOptions && !isAsaasConnected) ? (
                  <ChevronUp className="size-3.5" aria-hidden />
                ) : (
                  <ChevronDown className="size-3.5" aria-hidden />
                )}
              </button>

              {(manualAsaasOpen || (highlightFallbackOptions && !isAsaasConnected)) && (
                <form onSubmit={handleSaveManualAsaas} className="mt-3 space-y-3 rounded-xl border border-border-subtle bg-canvas/40 p-3.5">
                  <label className="block space-y-1 text-xs font-medium text-ink">
                    API Key do Asaas
                    <input
                      type="password"
                      value={manualApiKey}
                      onChange={(e) => setManualApiKey(e.target.value)}
                      minLength={12}
                      maxLength={1000}
                      required
                      autoComplete="new-password"
                      placeholder={
                        gatewayConfig?.paymentProvider === "ASAAS" && gatewayConfig.hasProviderApiKey
                          ? "Cole uma nova API Key para atualizar"
                          : "$aact_..."
                      }
                      className={paymentFieldClass}
                    />
                    <span className="block text-xs font-normal text-ink-muted">
                      Encontre no painel do Asaas em <strong>Integrações → Chaves de API</strong>. O webhook é configurado automaticamente.
                    </span>
                  </label>
                  <label className="block space-y-1 text-xs font-medium text-ink">
                    Chave Pix estática (opcional)
                    <input
                      type="text"
                      value={manualStaticPixKey}
                      onChange={(e) => setManualStaticPixKey(e.target.value)}
                      maxLength={77}
                      placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                      className={paymentFieldClass}
                    />
                  </label>
                  {manualError && (
                    <p role="alert" className="text-xs text-[var(--status-danger-ink)]">
                      {manualError}
                    </p>
                  )}
                  <Button
                    type="submit"
                    disabled={savingManual}
                    variant="outline"
                    className="cursor-pointer"
                  >
                    {savingManual ? "Validando e conectando…" : "Conectar conta Asaas"}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Card Modo Sandbox (Testes) */}
      <div
        className={`flex flex-col gap-3 rounded-2xl border bg-surface p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between ${
          highlightFallbackOptions && !isSandboxActive
            ? "border-border-strong bg-subtle/40"
            : "border-border-subtle"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`grid size-10 shrink-0 place-items-center rounded-xl bg-subtle ${
              isSandboxActive ? "text-accent" : "text-ink-muted"
            }`}
          >
            <FlaskConical className="size-5" aria-hidden />
          </div>
          <div>
            <h4 className="text-sm font-bold text-ink">Modo Sandbox (Testes Locais)</h4>
            <p className="mt-0.5 text-xs text-ink-muted">
              Ative para testar reservas com sinal Pix e o Clube VIP sem movimentar dinheiro real.
            </p>
          </div>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-start sm:min-h-0 sm:self-center">
          <input
            type="checkbox"
            role="switch"
            checked={isSandboxActive}
            disabled={togglingSandbox || loading}
            onChange={() => void handleToggleSandbox()}
            className="settings-switch disabled:cursor-not-allowed"
          />
          <StatusDot
            tone={isSandboxActive ? "accent" : "neutral"}
            label={togglingSandbox ? "Atualizando…" : isSandboxActive ? "Sandbox ativo" : "Ativar Sandbox"}
          />
        </label>
      </div>

      {/* Modal Enxuto de Criação Expressa de Subconta Asaas */}
      {asaasModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="asaas-express-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border-subtle bg-surface p-5 shadow-xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="asaas-express-modal-title" className="text-lg font-bold text-ink">
                  Ativar Conta Asaas Automática
                </h3>
                <p className="mt-1 text-xs text-ink-muted">
                  Confirmamos seus dados cadastrados e ativamos o recebimento via Pix na hora, sem precisar copiar chaves.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAsaasModalOpen(false)}
                aria-label="Fechar modal"
                className="cursor-pointer rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAsaasSubaccount} className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-semibold text-ink sm:col-span-2">
                  Nome da barbearia / razão social
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    value={asaasName}
                    onChange={(e) => setAsaasName(e.target.value)}
                    className={paymentFieldClass}
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-ink">
                  CPF ou CNPJ *
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    placeholder="000.000.000-00 ou 00.000.000/0000-00"
                    value={asaasCpfCnpj}
                    onChange={(e) => setAsaasCpfCnpj(e.target.value)}
                    className={paymentFieldClass}
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-ink">
                  Faturamento mensal estimado (R$) *
                  <input
                    type="number"
                    required
                    min={100}
                    step="100"
                    value={asaasIncome}
                    onChange={(e) => setAsaasIncome(e.target.value)}
                    placeholder="10000"
                    className={paymentFieldClass}
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-ink">
                  E-mail financeiro *
                  <input
                    type="email"
                    required
                    value={asaasEmail}
                    onChange={(e) => setAsaasEmail(e.target.value)}
                    className={paymentFieldClass}
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-ink">
                  Celular / WhatsApp *
                  <input
                    type="tel"
                    required
                    value={asaasPhone}
                    onChange={(e) => setAsaasPhone(e.target.value)}
                    className={paymentFieldClass}
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-ink">
                  CEP (opcional)
                  <input
                    type="text"
                    value={asaasPostalCode}
                    onChange={(e) => setAsaasPostalCode(e.target.value)}
                    placeholder="00000-000"
                    className={paymentFieldClass}
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-ink">
                  Número (opcional)
                  <input
                    type="text"
                    value={asaasAddressNumber}
                    onChange={(e) => setAsaasAddressNumber(e.target.value)}
                    placeholder="123"
                    className={paymentFieldClass}
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-ink sm:col-span-2">
                  Endereço (opcional)
                  <input
                    type="text"
                    value={asaasAddress}
                    onChange={(e) => setAsaasAddress(e.target.value)}
                    placeholder="Rua, Avenida..."
                    className={paymentFieldClass}
                  />
                </label>
              </div>

              {asaasError && (
                <p role="alert" className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger-ink)]">
                  {asaasError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAsaasModalOpen(false)}
                  className="cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={submittingAsaas}
                  className="cursor-pointer bg-accent text-accent-ink hover:bg-accent-hover"
                >
                  {submittingAsaas ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                      Ativando conta…
                    </>
                  ) : (
                    <>
                      <MessageSquareText className="size-4" aria-hidden />
                      Ativar Pix agora
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
