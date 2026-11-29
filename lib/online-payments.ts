
import { apiRequest, ApiError } from "@/lib/api-client";

export const paymentProviders = ["NONE", "ASAAS", "MERCADO_PAGO", "SANDBOX"] as const;
export type PaymentProvider = (typeof paymentProviders)[number];
export const providerLabels: Record<PaymentProvider, string> = {
  NONE: "Sem gateway",
  ASAAS: "Asaas",
  MERCADO_PAGO: "Mercado Pago",
  SANDBOX: "Sandbox",
};

export interface GatewaySettings {
  paymentProvider: PaymentProvider;
  staticPixKey: string | null;
  hasProviderApiKey: boolean;
  hasWebhookToken: boolean;
  webhookPath?: string;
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
}

export const subscriberStatuses = ["ACTIVE", "PAST_DUE", "SUSPENDED", "PENDING_PAYMENT", "CANCELED"] as const;
export type SubscriberStatus = (typeof subscriberStatuses)[number];

export interface ClubSubscription {
  id: string;
  clientId: string;
  planId: string;
  clientName?: string;
  planName?: string;
  paymentMethod: "PIX" | "CREDIT_CARD";
  paymentProvider: Exclude<PaymentProvider, "NONE">;
  status: SubscriberStatus;
  currentPeriodEnd: string | null;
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
