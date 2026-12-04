
import { apiRequest, ApiError, getApiBaseUrl } from "@/lib/api-client";

export const paymentProviders = ["NONE", "ASAAS", "MERCADO_PAGO", "SANDBOX"] as const;
export type PaymentProvider = (typeof paymentProviders)[number];
export const paymentEnvironments = ["SANDBOX", "PRODUCTION"] as const;
export type PaymentEnvironment = (typeof paymentEnvironments)[number];
export const providerLabels: Record<PaymentProvider, string> = {
  NONE: "Sem gateway",
  ASAAS: "Asaas",
  MERCADO_PAGO: "Mercado Pago",
  SANDBOX: "Sandbox",
};

export interface GatewaySettings {
  paymentProvider: PaymentProvider;
  environment: PaymentEnvironment;
  enablePixDeposit: boolean;
  enableClubCheckout: boolean;
  staticPixKey: string | null;
  hasProviderApiKey: boolean;
  hasWebhookToken: boolean;
  webhookPath?: string;
}

export interface UpdateGatewayConfigInput {
  paymentProvider: PaymentProvider;
  environment?: PaymentEnvironment;
  enablePixDeposit?: boolean;
  enableClubCheckout?: boolean;
  providerApiKey?: string;
  webhookToken?: string;
  staticPixKey?: string | null;
}

export interface SimulatePaymentApprovalResult {
  processed: boolean;
  idempotent: boolean;
  outcome: string;
  chargeId: string | null;
}

export interface PaymentConnectionStatus {
  provider: PaymentProvider;
  connected: boolean;
  accountLabel: string | null;
  walletId: string | null;
  mpUserId: string | null;
  depositEnabled: boolean;
  depositPercentage: number;
  autoRefundHours: number;
  capabilities: {
    mercadoPagoOAuthAvailable: boolean;
    asaasExpressAvailable: boolean;
  };
}

export interface AsaasExpressSubaccountInput {
  name: string;
  email: string;
  cpfCnpj: string;
  mobilePhone: string;
  incomeValue: number;
  address?: string;
  addressNumber?: string;
  postalCode?: string;
}

export interface AsaasExpressSubaccountResult {
  provider: "ASAAS";
  connected: boolean;
  accountLabel: string;
  walletId: string;
}

export function getPaymentConnectionStatus(signal?: AbortSignal) {
  return apiRequest<PaymentConnectionStatus>("/payments/connection-status", { signal });
}

export function getPaymentGatewayConfig(signal?: AbortSignal) {
  return apiRequest<GatewaySettings>("/payments/config", { signal });
}

export function updatePaymentGatewayConfig(payload: UpdateGatewayConfigInput) {
  return apiRequest<GatewaySettings>("/payments/config", {
    method: "PUT",
    body: payload,
  });
}

export function getPaymentChargeStatus(chargeId: string, signal?: AbortSignal) {
  return apiRequest<PixChargeStatus & { paidAt?: string | null }>(
    `/payments/${encodeURIComponent(chargeId)}/status`,
    { signal },
  );
}

export function simulatePaymentApproval(chargeId: string) {
  return apiRequest<SimulatePaymentApprovalResult>(
    `/payments/${encodeURIComponent(chargeId)}/simulate-approval`,
    { method: "POST" },
  );
}

// Monta a URL completa do webhook unificado (POST /webhooks/payments/:provider) para cópia em 1 clique.
export function getWebhookUrl(
  provider: PaymentProvider,
  companyId: string,
  webhookPath?: string,
): string {
  const baseUrl = getApiBaseUrl();
  if (webhookPath) {
    return `${baseUrl}${webhookPath.startsWith("/") ? webhookPath : `/${webhookPath}`}`;
  }
  if (provider === "MERCADO_PAGO") {
    return `${baseUrl}/webhooks/payments/mercado-pago?companyId=${encodeURIComponent(companyId)}`;
  }
  if (provider === "ASAAS") {
    return `${baseUrl}/webhooks/payments/asaas`;
  }
  if (provider === "SANDBOX") {
    return `${baseUrl}/webhooks/payments/sandbox`;
  }
  return `${baseUrl}/webhooks/payments/:provider`;
}

export function authorizeMercadoPagoOAuth() {
  return apiRequest<{ authorizationUrl: string }>("/payments/oauth/mercadopago/authorize");
}

export function disconnectMercadoPagoOAuth() {
  return apiRequest<{ disconnected: boolean; provider: PaymentProvider }>(
    "/payments/oauth/mercadopago/disconnect",
    { method: "POST" },
  );
}

export function createAsaasExpressSubaccount(payload: AsaasExpressSubaccountInput) {
  return apiRequest<AsaasExpressSubaccountResult>("/payments/onboarding/asaas/subaccount", {
    method: "POST",
    body: payload,
  });
}

export interface ConnectExistingAsaasInput {
  apiKey: string;
  staticPixKey?: string | null;
}

export interface ConnectExistingAsaasResult {
  provider: "ASAAS";
  connected: boolean;
  accountLabel: string;
  walletId: string | null;
}

export function connectExistingAsaas(payload: ConnectExistingAsaasInput) {
  return apiRequest<ConnectExistingAsaasResult>("/payments/onboarding/asaas/connect-existing", {
    method: "POST",
    body: payload,
  });
}

export interface ClubPlan {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  billingCycle: "MONTHLY";
  includedServiceIds: string[];
  allowedDaysOfWeek: number[] | null;
  gracePeriodDays: number;
  maxMonthlyUses: number | null;
  allowMultipleBookingsPerDay?: boolean;
  active: boolean;
  coverImageUrl?: string | null;
}

// Resolve caminhos relativos de upload (/uploads/...) usando a URL base da API.
export function resolveClubPlanCoverUrl(coverImageUrl?: string | null): string | null {
  if (!coverImageUrl) return null;
  const trimmed = coverImageUrl.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${getApiBaseUrl()}${normalized}`;
}

export function uploadClubPlanCover(planId: string, file: Blob, filename = "cover.webp") {
  const formData = new FormData();
  formData.append("file", file, filename);
  return apiRequest<ClubPlan>(`/subscription-plans/${encodeURIComponent(planId)}/cover`, {
    method: "POST",
    body: formData,
  });
}

export const subscriberStatuses = ["ACTIVE", "PAST_DUE", "SUSPENDED", "PENDING_PAYMENT", "CANCELED"] as const;
export type SubscriberStatus = (typeof subscriberStatuses)[number];

export interface ClubSubscription {
  id: string;
  clientId: string;
  planId: string;
  clientName?: string;
  planName?: string;
  priceCents?: number;
  paymentMethod: "PIX" | "CREDIT_CARD";
  paymentProvider: Exclude<PaymentProvider, "NONE">;
  status: SubscriberStatus;
  currentPeriodStart?: string | null;
  currentPeriodEnd: string | null;
  nextBillingDate?: string | null;
  checkoutUrl: string | null;
}

export interface BillingClient {
  id: string;
  name: string;
  phone: string;
  email: string | null;
}

export function getBillingClients(signal?: AbortSignal, search?: string) {
  return apiRequest<{ clients: BillingClient[] }>("/v1/clients", { query: { search }, signal }).then(({ clients }) => clients);
}

export interface PixRequest {
  referenceType: "ORDER" | "SUBSCRIPTION";
  referenceId: string;
  clientId: string;
  document?: string;
}

export interface PixChargeStatus {
  id: string;
  status: "PENDING" | "CONFIRMED" | "EXPIRED" | "CANCELED";
  expiresAt: string | null;
}

export interface PixCharge extends PixChargeStatus {
  amountCents: number;
  paymentProvider: PaymentProvider;
  pixQrCodeBase64: string | null;
  pixCopyPaste: string | null;
}

export function paymentError(error: unknown, fallback: string) {
  return error instanceof ApiError && error.status > 0 && error.status < 500
    ? error.message
    : fallback;
}

export function billingDocument(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 11 || digits.length === 14 ? digits : undefined;
}
