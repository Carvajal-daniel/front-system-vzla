import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api-client";
import { normalizePhoneE164 } from "@/lib/phone-e164";

export type InternalWhatsAppOrigin =
  | "AGENDA"
  | "POST_VISIT_SURVEY"
  | "CLIENTS"
  | "ASSISTANT"
  | "LOYALTY"
  | "CAMPAIGNS"
  | "INBOX"
  | "OPERATIONS"
  | "SYSTEM";

/**
 * Disparo interno único via MessagingService (POST /whatsapp/messages/dispatch).
 * Garante 0 links externos e registra a mensagem automaticamente no Inbox interno.
 */
export async function sendInternalWhatsApp(input: {
  to: string;
  content: string;
  originModule?: InternalWhatsAppOrigin;
  purpose?: "INDIVIDUAL" | "REMINDER" | "SURVEY" | "LOYALTY" | "AI_REPLY";
  contactName?: string | null;
  defaultCountry?: "BR" | "VE";
}): Promise<boolean> {
  const normalized = normalizePhoneE164(input.to, input.defaultCountry ?? "BR");
  if (!normalized) {
    toast.error("Telefone inválido para envio pelo WhatsApp interno.");
    return false;
  }
  const text = input.content.trim();
  if (!text) {
    toast.error("Mensagem vazia.");
    return false;
  }

  try {
    await apiRequest("/whatsapp/messages/dispatch", {
      method: "POST",
      body: {
        to: normalized,
        content: text,
        originModule: input.originModule ?? "CLIENTS",
        purpose: input.purpose ?? "INDIVIDUAL",
        contactName: input.contactName ?? null,
      },
    });
    toast.success("Mensagem enviada via WhatsApp interno e registrada no Inbox!");
    return true;
  } catch (err) {
    toast.error(
      err instanceof ApiError
        ? err.message
        : "Não foi possível enviar a mensagem pelo WhatsApp interno.",
    );
    return false;
  }
}
