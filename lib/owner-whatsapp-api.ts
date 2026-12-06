import { apiRequest } from "@/lib/api-client";

export interface OwnerWhatsAppPhoneDTO {
  id: string;
  companyId: string;
  phone: string;
  label: string;
  verified: boolean;
  verifiedAt: string | null;
  dailyBriefingEnabled: boolean;
  nightlySummaryEnabled: boolean;
  dailyBriefingTime: string;
  nightlySummaryTime: string;
  realtimeAlertsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export const ownerWhatsappApi = {
  list: (signal?: AbortSignal) =>
    apiRequest<{ ownerPhones: OwnerWhatsAppPhoneDTO[] }>(
      "/settings/owner-whatsapp",
      { signal },
    ),

  requestCode: (input: { phone: string; label?: string }) =>
    apiRequest<{ ownerPhone: OwnerWhatsAppPhoneDTO; expiresAt: string }>(
      "/settings/owner-whatsapp/request-code",
      { method: "POST", body: input },
    ),

  verifyCode: (input: { phone: string; code: string }) =>
    apiRequest<{ ownerPhone: OwnerWhatsAppPhoneDTO }>(
      "/settings/owner-whatsapp/verify-code",
      { method: "POST", body: input },
    ),

  updatePreferences: (input: {
    id?: string;
    phone?: string;
    label?: string;
    dailyBriefingEnabled?: boolean;
    nightlySummaryEnabled?: boolean;
    dailyBriefingTime?: string;
    nightlySummaryTime?: string;
    realtimeAlertsEnabled?: boolean;
    remove?: boolean;
  }) =>
    apiRequest<{ removed: boolean; ownerPhone?: OwnerWhatsAppPhoneDTO }>(
      "/settings/owner-whatsapp/preferences",
      { method: "PATCH", body: input },
    ),
};
