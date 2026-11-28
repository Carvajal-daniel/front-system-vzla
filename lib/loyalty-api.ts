import { apiRequest } from "./api-client";

export type LoyaltyRewardType =
  | "FREE_SERVICE"
  | "FREE_PRODUCT"
  | "DISCOUNT_PERCENT"
  | "DISCOUNT_FIXED";

export type LoyaltyCommissionMode = "FULL" | "NONE";
export type LoyaltyRewardStatus =
  | "EARNED"
  | "RESERVED"
  | "REDEEMED"
  | "EXPIRED"
  | "CANCELLED";

export interface LoyaltyProgramDTO {
  id: string;
  companyId: string;
  name: string;
  isActive: boolean;
  pointsTarget: number;
  expirationDays: number | null;
  rewardType: LoyaltyRewardType;
  rewardServiceId: string | null;
  rewardProductId: string | null;
  rewardValue: number;
  commissionOnFreeService: LoyaltyCommissionMode;
  autoScoreOnComplete: boolean;
}

export interface LoyaltyRewardDTO {
  id: string;
  clientId: string;
  clientName?: string;
  clientPhone?: string;
  status: LoyaltyRewardStatus;
  rewardType: LoyaltyRewardType;
  rewardName: string;
  rewardServiceId: string | null;
  rewardProductId: string | null;
  rewardValue: number;
  commissionOnFreeService: LoyaltyCommissionMode;
  reservedAppointmentId: string | null;
  redeemedOrderId: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface LoyaltyBalanceDTO {
  id: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  currentPoints: number;
  availableRewardsCount: number;
  updatedAt: string;
}

export interface LoyaltyOverviewResponse {
  program: LoyaltyProgramDTO;
  balances: LoyaltyBalanceDTO[];
  rewards: LoyaltyRewardDTO[];
  ledger: Array<{
    id: string;
    clientId: string;
    type: "EARN" | "REDEEM" | "REVERSAL" | "EXPIRE";
    pointsDelta: number;
    orderId: string | null;
    description: string;
    createdAt: string;
  }>;
}

export const loyaltyApi = {
  getOverview(signal?: AbortSignal) {
    return apiRequest<LoyaltyOverviewResponse>("/v1/loyalty/overview", {
      signal,
    });
  },

  updateProgram(payload: Partial<LoyaltyProgramDTO>) {
    return apiRequest<LoyaltyProgramDTO>("/v1/loyalty/program", {
      method: "PUT",
      body: payload,
    });
  },

  getClientAvailableRewards(phone: string, signal?: AbortSignal) {
    return apiRequest<{
      clientId: string | null;
      currentPoints: number;
      rewards: LoyaltyRewardDTO[];
    }>(`/v1/loyalty/clients/available-rewards?phone=${encodeURIComponent(phone)}`, {
      signal,
    });
  },

  reserveReward(rewardId: string, appointmentId: string) {
    return apiRequest<LoyaltyRewardDTO>(`/v1/loyalty/rewards/${rewardId}/reserve`, {
      method: "POST",
      body: { appointmentId },
    });
  },

  redeemReward(rewardId: string, orderId: string) {
    return apiRequest<LoyaltyRewardDTO>(`/v1/loyalty/rewards/${rewardId}/redeem`, {
      method: "POST",
      body: { orderId },
    });
  },

  addManualPoints(clientId: string, payload?: { points?: number; note?: string }) {
    return apiRequest<{
      clientId: string;
      currentPoints: number;
      pointsTarget: number;
      targetReached: boolean;
      whatsAppSent: boolean;
    }>(`/v1/loyalty/clients/${encodeURIComponent(clientId)}/points`, {
      method: "POST",
      body: payload ?? { points: 1 },
    });
  },

  redeemClientPoints(
    clientId: string,
    payload: {
      mode: "DEFAULT_REWARD" | "DISCOUNT_PERCENT" | "DISCOUNT_FIXED" | "PROFILE_CREDIT";
      discountValue?: number;
      customLabel?: string;
      sendWhatsApp?: boolean;
      customWhatsAppMessage?: string;
    },
  ) {
    return apiRequest<{
      reward: LoyaltyRewardDTO;
      currentPoints: number;
      pointsDeducted: number;
      whatsAppSent: boolean;
    }>(`/v1/loyalty/clients/${encodeURIComponent(clientId)}/redeem`, {
      method: "POST",
      body: payload,
    });
  },

  resetClientPoints(
    clientId: string,
    payload?: {
      recordRedemption?: boolean;
      mode?: "DEFAULT_REWARD" | "DISCOUNT_PERCENT" | "DISCOUNT_FIXED" | "PROFILE_CREDIT";
      discountValue?: number;
      customLabel?: string;
      sendWhatsApp?: boolean;
    },
  ) {
    return apiRequest<{
      clientId: string;
      previousPoints: number;
      currentPoints: number;
      reward: LoyaltyRewardDTO | null;
      whatsAppSent: boolean;
    }>(`/v1/loyalty/clients/${encodeURIComponent(clientId)}/reset`, {
      method: "POST",
      body: payload ?? {},
    });
  },
};
