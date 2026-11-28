/**
 * Normalização e validação de telefones brasileiros para envio via WhatsApp (Evolution API).
 * Padrão esperado: 55 + DDD (2 dígitos) + 9 dígitos de celular (total 13 dígitos).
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

  // Já possui DDI 55 + DDD + 9 dígitos (13 dígitos)
  if (digits.startsWith("55") && digits.length === 13) {
    const ddd = digits.slice(2, 4);
    const local = digits.slice(4);
    if (!local.startsWith("9")) {
      return {
        raw,
        digits,
        normalized: null,
        formatted: `+55 (${ddd}) ${local.slice(0, 5)}-${local.slice(5)}`,
        valid: false,
        issue: "Celular brasileiro deve iniciar com o dígito 9 após o DDD.",
      };
    }
    return {
      raw,
      digits,
      normalized: digits,
      formatted: `(${ddd}) ${local.slice(0, 5)}-${local.slice(5)}`,
      valid: true,
      issue: null,
    };
  }

  // Possui DDI 55 + DDD + 8 dígitos (faltando o 9º dígito)
  if (digits.startsWith("55") && digits.length === 12) {
    const ddd = digits.slice(2, 4);
    const local = digits.slice(4);
    return {
      raw,
      digits,
      normalized: null,
      formatted: `+55 (${ddd}) ${local.slice(0, 4)}-${local.slice(4)}`,
      valid: false,
      issue: "Falta o 9º dígito após o DDD (esperado 55 + DDD + 9 dígitos).",
    };
  }

  // Sem DDI: DDD (2) + 9 dígitos (11 dígitos) -> normaliza adicionando 55
  if (!digits.startsWith("55") && digits.length === 11) {
    const ddd = digits.slice(0, 2);
    const local = digits.slice(2);
    if (!local.startsWith("9")) {
      return {
        raw,
        digits,
        normalized: null,
        formatted: `(${ddd}) ${local.slice(0, 5)}-${local.slice(5)}`,
        valid: false,
        issue: "Celular brasileiro deve iniciar com o dígito 9 após o DDD.",
      };
    }
    return {
      raw,
      digits,
      normalized: `55${digits}`,
      formatted: `(${ddd}) ${local.slice(0, 5)}-${local.slice(5)}`,
      valid: true,
      issue: null,
    };
  }

  // Sem DDI e sem o 9º dígito (10 dígitos)
  if (!digits.startsWith("55") && digits.length === 10) {
    const ddd = digits.slice(0, 2);
    const local = digits.slice(2);
    return {
      raw,
      digits,
      normalized: null,
      formatted: `(${ddd}) ${local.slice(0, 4)}-${local.slice(4)}`,
      valid: false,
      issue: "Falta o DDI 55 e o 9º dígito (confira se tem DDD e 9 dígitos).",
    };
  }

  return {
    raw,
    digits,
    normalized: null,
    formatted: raw,
    valid: false,
    issue: "Número fora do padrão 55 + DDD + 9 dígitos.",
  };
}
