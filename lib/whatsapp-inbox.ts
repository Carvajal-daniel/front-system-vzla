import { apiRequest } from "@/lib/api-client";

export type WhatsAppConversationStatus =
  | "OPEN"
  | "WAITING_CLIENT"
  | "CONVERTED"
  | "ARCHIVED";

export type WhatsAppAssignedMode = "AI_AUTOPILOT" | "HUMAN";

export type WhatsAppClientSegment =
  | "NEW_CLIENT"
  | "RETURNING_ONCE"
  | "FREQUENT_CLIENT"
  | "VIP_SUBSCRIBER"
  | "CLUB_EXPIRED"
  | "BLOCKED_CLIENT";

export interface WhatsAppPendingPayment {
  chargeId: string | null;
  kind: "DEPOSIT" | "CLUB" | "CLUB_PIX" | "CLUB_CARD";
  amountCents: number;
  status:
    | "PENDING"
    | "PENDING_PAYMENT"
    | "CONFIRMED"
    | "EXPIRED"
    | "CANCELED"
    | "REFUNDED"
    | "RETAINED";
  expiresAt: string | null;
  pixCopyPaste?: string | null;
  checkoutUrl?: string | null;
  environment?: "SANDBOX" | "PRODUCTION" | null;
  referenceId?: string | null;
  label?: string | null;
  createdAt?: string | null;
}

export interface WhatsAppConversationItem {
  id: string;
  companyId: string;
  clientId: string | null;
  phone: string;
  contactName: string | null;
  status: WhatsAppConversationStatus;
  assignedMode: WhatsAppAssignedMode;
  isAiPaused?: boolean;
  humanHandoff?: boolean;
  aiPausedUntil?: string | null;
  unreadCount: number;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
  lastMessagePreview?: string | null;
  clientSegment?: WhatsAppClientSegment | null;
  pendingPayment?: WhatsAppPendingPayment | null;
  handoffReason?: string | null;
  messages?: WhatsAppMessageItem[];
}

export interface AiExecutedToolAction {
  tool:
    | "listar_servicos_e_profissionais"
    | "consultar_planos_assinatura"
    | "consultar_horarios_livres"
    | "consultar_meus_agendamentos"
    | "criar_agendamento"
    | "reagendar_agendamento"
    | "cancelar_agendamento"
    | "gerar_pagamento_clube"
    | "verificar_status_pagamento"
    | "request_human_handoff";
  input: Record<string, unknown>;
  ok: boolean;
  summary: string;
  data?: unknown;
}

export interface WhatsAppMessageItem {
  id: string;
  companyId: string;
  conversationId: string;
  externalMessageId: string | null;
  direction: "INBOUND" | "OUTBOUND";
  senderType: "CLIENT" | "AI_AGENT" | "OWNER";
  content: string;
  metadata: {
    aiProvider?: string;
    actions?: AiExecutedToolAction[];
    handoffRequested?: { reason?: string } | null;
    deliveryProvider?: string;
    deliveryError?: string;
    kind?: string;
    [key: string]: unknown;
  };
  sentAt: string;
}

export interface SimulateInboundResponse {
  duplicated: boolean;
  conversation: WhatsAppConversationItem;
  inboundMessage: WhatsAppMessageItem;
  outboundMessage: WhatsAppMessageItem | null;
  aiScheduled: boolean;
  aiActions: AiExecutedToolAction[];
}

// Ordena mensagens em ordem cronológica estrita (mais antigas no topo -> mais recentes embaixo).
// Em timestamps idênticos, mensagens INBOUND do cliente precedem sempre as respostas OUTBOUND da IA/equipe.
export function sortWhatsAppMessagesChronologically(
  messages: readonly WhatsAppMessageItem[],
): WhatsAppMessageItem[] {
  return [...messages].sort((a, b) => {
    const timeA = Date.parse(a.sentAt);
    const timeB = Date.parse(b.sentAt);
    if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
      return timeA - timeB;
    }
    const dirA = a.direction === "INBOUND" ? 0 : 1;
    const dirB = b.direction === "INBOUND" ? 0 : 1;
    if (dirA !== dirB) {
      return dirA - dirB;
    }
    return a.id.localeCompare(b.id);
  });
}

export const whatsappInboxApi = {
  listConversations: (
    params?: {
      search?: string;
      assignedMode?: WhatsAppAssignedMode | "ALL";
    },
    signal?: AbortSignal,
  ) => {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set("search", params.search.trim());
    if (params?.assignedMode && params.assignedMode !== "ALL") {
      query.set("assignedMode", params.assignedMode);
    }
    const qs = query.toString();
    return apiRequest<{ conversations: WhatsAppConversationItem[] }>(
      `/v1/whatsapp/conversations${qs ? `?${qs}` : ""}`,
      { signal },
    );
  },

  getMessages: (conversationId: string, signal?: AbortSignal) =>
    apiRequest<{
      conversation: WhatsAppConversationItem;
      messages: WhatsAppMessageItem[];
    }>(`/v1/whatsapp/conversations/${encodeURIComponent(conversationId)}/messages`, {
      signal,
    }),

  sendOwnerMessage: (conversationId: string, content: string) =>
    apiRequest<{
      conversation: WhatsAppConversationItem;
      message: WhatsAppMessageItem;
    }>(`/v1/whatsapp/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: "POST",
      body: { content },
    }),

  updateMode: (conversationId: string, assignedMode: WhatsAppAssignedMode) =>
    apiRequest<{ conversation: WhatsAppConversationItem }>(
      `/v1/whatsapp/conversations/${encodeURIComponent(conversationId)}/mode`,
      {
        method: "PATCH",
        body: { assignedMode },
      },
    ),

  pauseAi: async (
    conversationId: string,
    durationMinutes?: number,
  ): Promise<WhatsAppConversationItem> => {
    const res = await apiRequest<
      WhatsAppConversationItem | { conversation: WhatsAppConversationItem }
    >(
      `/v1/whatsapp/conversations/${encodeURIComponent(conversationId)}/pause-ai`,
      {
        method: "POST",
        body: durationMinutes ? { durationMinutes } : {},
      },
    );
    return "conversation" in res ? res.conversation : res;
  },

  resumeAi: async (
    conversationId: string,
  ): Promise<WhatsAppConversationItem> => {
    const res = await apiRequest<
      WhatsAppConversationItem | { conversation: WhatsAppConversationItem }
    >(
      `/v1/whatsapp/conversations/${encodeURIComponent(conversationId)}/resume-ai`,
      {
        method: "POST",
        body: {},
      },
    );
    return "conversation" in res ? res.conversation : res;
  },

  deleteConversation: (conversationId: string) =>
    apiRequest<{
      deleted: boolean;
      conversationId: string;
      deletedAt: string;
    }>(`/v1/whatsapp/conversations/${encodeURIComponent(conversationId)}`, {
      method: "DELETE",
    }),

  simulateInbound: (body: {
    phone: string;
    contactName?: string;
    content: string;
  }) =>
    apiRequest<SimulateInboundResponse>("/v1/whatsapp/simulator/inbound", {
      method: "POST",
      body,
    }),
};
