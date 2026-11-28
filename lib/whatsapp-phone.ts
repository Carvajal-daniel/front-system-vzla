import { formatPhoneDisplayE164, normalizePhoneE164 } from "./phone-e164";

/**
 * Normalização e validação unificada de telefones E.164 (libphonenumber-js)
 * para o drawer de oportunidades e disparos internos via MessagingService.
 */
export interface NormalizedWhatsAppPhone {
  raw: string;
  digits: string;
  normalized: string | null;
  formatted: string;
  valid: boolean;
  issue: string | null;
}

export function normalizeBrazilianWhatsAppPhone(
  rawPhone: string,
): NormalizedWhatsAppPhone {
  const raw = rawPhone.trim();
  const withoutJid = raw.replace(/@.*$/, "");
  const digits = withoutJid.replace(/\D/g, "");

  if (digits.length === 0) {
    return {
      raw,
      digits,
      normalized: null,
      formatted: raw || "Sem telefone",
      valid: false,
      issue: "Número vazio.",
    };
  }

  const e164 = normalizePhoneE164(withoutJid, "BR");
  if (!e164) {
    return {
      raw,
      digits,
      normalized: null,
      formatted: raw,
      valid: false,
      issue: "Número de telefone inválido para padrão internacional E.164.",
    };
  }

  return {
    raw,
    digits,
    normalized: e164,
    formatted: formatPhoneDisplayE164(e164, "BR"),
    valid: true,
    issue: null,
  };
}
