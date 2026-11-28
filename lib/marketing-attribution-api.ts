import { apiRequest } from "./api-client";

export type MarketingChannelKey =
  | "instagram_ads"
  | "facebook_ads"
  | "tiktok_ads"
  | "instagram_bio"
  | "google"
  | "referral"
  | "organic";

export interface MarketingFunnelRowDTO {
  channel: MarketingChannelKey;
  leads: number;
  appointments: number;
  completed: number;
  revenueInCents: number;
  avgTicketInCents: number;
}

export interface WarmLeadSummaryDTO {
  conversationId: string;
  contactName: string;
  phone: string;
  lastMessageAt: string;
  oneLineSummary: string;
}

export interface TopDigitalServiceDTO {
  serviceName: string;
  count: number;
  revenueInCents: number;
}

export interface PeakDigitalHourDTO {
  label: string;
  count: number;
  percentage: number;
}

export interface MarketingAttributionResponse {
  periodDays: number;
  aiRevenueInCents: number;
  automaticAppointmentsCount: number;
  conversionRate: number;
  estimatedMinutesSavedByAi: number;
  topDigitalServices: TopDigitalServiceDTO[];
  peakDigitalHours: PeakDigitalHourDTO[];
  warmLeads: WarmLeadSummaryDTO[];
  funnelByChannel: MarketingFunnelRowDTO[];
}

export interface DynamicCopilotSuggestion {
  module: string;
  question: string;
}

export const marketingAttributionApi = {
  getAttribution(days: number = 30, signal?: AbortSignal) {
    return apiRequest<MarketingAttributionResponse>(
      `/v1/intelligence/marketing-attribution?days=${days}`,
      { signal },
    );
  },

  getCopilotSuggestions(signal?: AbortSignal) {
    return apiRequest<{
      cached: boolean;
      suggestions: DynamicCopilotSuggestion[];
    }>("/v1/ai/copilot/suggestions", { signal });
  },

  adjustOpportunity(payload: {
    opportunityId: string;
    type: string;
    currentDraft: string;
    tone: "SHORTER" | "FRIENDLIER" | "INVITE_BOOKING" | "CUSTOM";
    instruction?: string;
    metricsPayload?: Record<string, unknown>;
    entityContext?: Record<string, unknown>;
  }) {
    return apiRequest<{
      opportunityId: string;
      type: string;
      adjustedMessage: string;
    }>("/v1/ai/copilot/adjust-opportunity", {
      method: "POST",
      body: payload,
    });
  },
};
