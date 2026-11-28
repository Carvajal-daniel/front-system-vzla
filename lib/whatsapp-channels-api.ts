import { apiRequest } from "./api-client";

export type OfficialWhatsAppVendor = "DATAFY" | "YCLOUD";

export interface WhatsAppChannelsOverviewResponse {
  planKey: "STARTER" | "PRO" | "SCALE";
  canUseOfficialApi: boolean;
  canUseBatchCampaigns: boolean;
  activeReceptionProvider: "EVOLUTION" | "META_OFFICIAL" | null;
  aiPausedRemindersOnly: boolean;
  webhookUrl: string;
  evolution: {
    status: "CONNECTED" | "DISCONNECTED" | "QRCODE_PENDING" | string;
    phoneNumber: string | null;
    purpose: string;
  };
  official: {
    status: "CONNECTED" | "DISCONNECTED" | "QRCODE_PENDING" | string;
    vendor: OfficialWhatsAppVendor;
    phoneNumberId: string;
    phoneNumber: string | null;
    hasToken: boolean;
    purpose: string;
  };
}

export interface TestOfficialChannelResponse {
  ok: boolean;
  vendor: OfficialWhatsAppVendor;
  phoneNumberId: string;
  latencyMs: number;
  webhookUrl: string;
  message: string;
}

export const whatsappChannelsApi = {
  getOverview(signal?: AbortSignal) {
    return apiRequest<WhatsAppChannelsOverviewResponse>(
      "/v1/whatsapp/channels/overview",
      { signal },
    );
  },

  testOfficialChannel(payload: {
    vendor: OfficialWhatsAppVendor;
    apiToken: string;
    phoneNumberId: string;
  }) {
    return apiRequest<TestOfficialChannelResponse>(
      "/v1/whatsapp/channels/official/test",
      {
        method: "POST",
        body: payload,
      },
    );
  },

  saveOfficialChannel(payload: {
    vendor: OfficialWhatsAppVendor;
    apiToken: string;
    phoneNumberId: string;
    phoneNumber?: string;
    wabaId?: string;
    setAsActiveReception?: boolean;
  }) {
    return apiRequest<{
      ok: boolean;
      channelId: string;
      provider: string;
      vendor: OfficialWhatsAppVendor;
      status: string;
      purpose: string;
    }>("/v1/whatsapp/channels/official", {
      method: "PUT",
      body: payload,
    });
  },

  getSurveySettings(signal?: AbortSignal) {
    return apiRequest<{
      enablePostVisitSurvey: boolean;
      googleReviewUrl: string;
    }>("/v1/whatsapp/survey-settings", { signal });
  },

  updateSurveySettings(payload: {
    enablePostVisitSurvey?: boolean;
    googleReviewUrl?: string | null;
  }) {
    return apiRequest<{
      enablePostVisitSurvey: boolean;
      googleReviewUrl: string;
    }>("/v1/whatsapp/survey-settings", {
      method: "PATCH",
      body: payload,
    });
  },
};
