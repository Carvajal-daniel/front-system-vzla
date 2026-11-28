import { apiRequest } from "./api-client";

export type NotificationCategory =
  | "AGENDA"
  | "FINANCE"
  | "LOYALTY_CLIENTS"
  | "AI_INSIGHTS";

export interface NotificationItemDTO {
  id: string;
  category: NotificationCategory;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  title: string;
  description: string;
  actionLabel: string | null;
  actionUrl: string | null;
  entityType: string | null;
  entityId: string | null;
  dedupeKey: string;
  readAt: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface NotificationsListResponse {
  unreadCounts: Record<"ALL" | NotificationCategory, number>;
  items: NotificationItemDTO[];
}

export const notificationsApi = {
  list(category?: NotificationCategory, signal?: AbortSignal) {
    const qs = category ? `?category=${category}` : "";
    return apiRequest<NotificationsListResponse>(`/v1/notifications${qs}`, {
      signal,
    });
  },
  markRead(id: string) {
    return apiRequest<{ ok: boolean }>(`/v1/notifications/${id}/read`, {
      method: "PATCH",
    });
  },
  resolve(id: string) {
    return apiRequest<{ ok: boolean }>(`/v1/notifications/${id}/resolve`, {
      method: "PATCH",
    });
  },
  markAllRead(category?: NotificationCategory) {
    return apiRequest<{ ok: boolean }>("/v1/notifications/read-all", {
      method: "POST",
      body: category ? { category } : {},
    });
  },
};
