import {
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js";

const DEFAULT_COUNTRY: CountryCode = "BR";

/**
 * Normaliza qualquer número de telefone para o padrão internacional E.164 (ex.: +5585921842910).
 * Garante parsing consistente de números com ou sem DDI, celulares de 9 dígitos e fixos de 8 dígitos.
 */
export function normalizePhoneE164(
  raw: string | null | undefined,
  defaultCountry: CountryCode = DEFAULT_COUNTRY,
): string | null {
  if (!raw || typeof raw !== "string") {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const cleaned = trimmed.replace(/[^\d+]/g, "");
  if (!cleaned || cleaned === "+") {
    return null;
  }

  const direct = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (direct?.isValid()) {
    return direct.number;
  }

  if (!cleaned.startsWith("+")) {
    const withPlus = parsePhoneNumberFromString(`+${cleaned}`);
    if (withPlus?.isValid()) {
      return withPlus.number;
    }
  }

  if (direct?.isPossible()) {
    return direct.number;
  }

  if (!cleaned.startsWith("+")) {
    const withPlusPossible = parsePhoneNumberFromString(`+${cleaned}`);
    if (withPlusPossible?.isPossible()) {
      return withPlusPossible.number;
    }
  }

  return null;
}

export function formatPhoneDisplayE164(
  raw: string | null | undefined,
  defaultCountry: CountryCode = DEFAULT_COUNTRY,
): string {
  const normalized = normalizePhoneE164(raw, defaultCountry);
  if (!normalized) {
    return raw?.trim() ?? "";
  }
  const parsed = parsePhoneNumberFromString(normalized);
  return parsed ? parsed.formatInternational() : normalized;
}
