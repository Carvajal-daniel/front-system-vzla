import { apiRequest } from "./api-client";

export type CanonicalPlanKey = "STARTER" | "PRO" | "SCALE";
export type BillingCycle = "MONTHLY" | "ANNUAL";
export type PaymentMethodType = "PIX" | "CREDIT_CARD";

export interface PlanFeatureCardDTO {
  key: CanonicalPlanKey;
  displayName: string;
  monthlyPriceInCents: number;
  annualDiscountPercent: number;
  annualTotalInCents: number;
  annualMonthlyEquivalentInCents: number;
  maxActiveCollaborators: number | null;
  hasAgendaPublicPortalPix: boolean;
  hasEvolutionWhatsApp: boolean;
  hasOfficialWhatsAppApi: boolean;
  hasDedicatedOfficialApi: boolean;
  hasBatchCampaigns: boolean;
  aiSessionsLimit: number;
  loyaltyLevel: "BASIC" | "FULL";
  hasLoyaltyAutoWhatsApp: boolean;
  hasIntelligenceAndUtm: boolean;
  hasAdvancedReportsAndPrioritySupport: boolean;
}

export interface SaasInvoiceDTO {
  id: string;
  asaasPaymentId: string;
  planKey: CanonicalPlanKey;
  billingCycle: BillingCycle;
  amountInCents: number;
  paymentMethod: PaymentMethodType;
  status: "PENDING" | "CONFIRMED" | "RECEIVED" | "OVERDUE" | "REFUNDED";
  invoiceUrl: string | null;
  pixCopyPaste: string | null;
  dueDate: string;
  paidAt: string | null;
  createdAt: string;
}

export interface PlanOverviewResponse {
  environment: "sandbox" | "production";
  currentPlan: {
    key: CanonicalPlanKey;
    name: string;
    billingCycle: BillingCycle;
    status: "ACTIVE" | "OVERDUE" | "CANCELLED";
    paymentMethod: PaymentMethodType;
    currentPeriodEnd: string | null;
    gracePeriodEndsAt: string | null;
    scheduledDowngradePlan: CanonicalPlanKey | null;
  };
  usage: {
    activeCollaborators: number;
    maxActiveCollaborators: number | null;
    isOverCollaboratorLimit: boolean;
    aiSessionsUsed: number;
    aiSessionsLimit: number;
    periodMonth: string;
  };
  plans: PlanFeatureCardDTO[];
  invoices: SaasInvoiceDTO[];
}

export interface CheckoutSubscriptionResponse {
  action: "UPGRADE_ACTIVATED" | "CHECKOUT_CREATED" | "DOWNGRADE_SCHEDULED";
  mode?: "LIVE" | "SANDBOX_SIMULATED";
  environment?: "sandbox" | "production";
  planKey?: CanonicalPlanKey;
  billingCycle?: BillingCycle;
  paymentMethod?: PaymentMethodType;
  amountInCents?: number;
  invoiceStatus?: "PENDING" | "CONFIRMED";
  asaasPaymentId?: string;
  invoiceUrl?: string | null;
  pixCopyPaste?: string | null;
  dueDate?: string;
  effectiveAt?: string;
  message?: string;
}

export const billingPlanApi = {
  getOverview(signal?: AbortSignal) {
    return apiRequest<PlanOverviewResponse>("/v1/billing/plan-overview", {
      signal,
    });
  },

  checkout(payload: {
    planKey: CanonicalPlanKey;
    billingCycle: BillingCycle;
    paymentMethod: PaymentMethodType;
    cpfCnpj?: string;
    creditCardToken?: string;
  }) {
    return apiRequest<CheckoutSubscriptionResponse>(
      "/v1/billing/subscriptions/checkout",
      {
        method: "POST",
        body: payload,
      },
    );
  },
};
