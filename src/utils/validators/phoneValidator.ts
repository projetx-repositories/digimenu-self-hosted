import { env } from "@/config/env";

const CONGO_INTL_PHONE_REGEX = /^\+24206\d{7}$/;
export const E164_PHONE_REGEX = /^\+[1-9]\d{7,14}$/;

export interface DialCodeOption {
  code: string;
  flag: string;
  label: string;
}

export const SUPPORTED_DIAL_CODES: readonly DialCodeOption[] = [
  { code: "+242", flag: "🇨🇬", label: "Congo (+242)" },
  { code: "+243", flag: "🇨🇩", label: "RD Congo (+243)" },
  { code: "+237", flag: "🇨🇲", label: "Cameroun (+237)" },
  { code: "+225", flag: "🇨🇮", label: "Côte d'Ivoire (+225)" },
  { code: "+221", flag: "🇸🇳", label: "Sénégal (+221)" },
  { code: "+241", flag: "🇬🇦", label: "Gabon (+241)" },
  { code: "+33", flag: "🇫🇷", label: "France (+33)" },
  { code: "+32", flag: "🇧🇪", label: "Belgique (+32)" },
  { code: "+1", flag: "🇺🇸", label: "USA / Canada (+1)" },
] as const;

function normalizeRawPhone(phone: string): string {
  return phone.trim();
}

export const CONGO_PHONE_REGEX = CONGO_INTL_PHONE_REGEX;

export function normalizeCongoPhone(phone: string): string {
  return normalizeRawPhone(phone);
}

export function validateCongoPhone(phone: string): boolean {
  if (!phone || typeof phone !== "string") {
    return false;
  }

  return CONGO_INTL_PHONE_REGEX.test(normalizeRawPhone(phone));
}

export function formatCongoPhone(phone: string): string {
  return normalizeCongoPhone(phone);
}

export function validateE164Phone(phone: string): boolean {
  if (!phone || typeof phone !== "string") {
    return false;
  }

  return E164_PHONE_REGEX.test(normalizeRawPhone(phone));
}

export function formatCustomerPhone(phone: string): string {
  return normalizeRawPhone(phone);
}

export function validateCustomerPhone(
  phone: string,
  customRegex?: string | null,
): boolean {
  if (!phone || typeof phone !== "string") {
    return false;
  }

  const cleaned = normalizeRawPhone(phone);
  if (env.phone.mode === "congo_strict") {
    return validateCongoPhone(cleaned);
  }

  if (!E164_PHONE_REGEX.test(cleaned)) {
    return false;
  }

  const effectiveRegex = customRegex?.trim() || env.phone.customRegex;
  if (effectiveRegex) {
    try {
      return new RegExp(effectiveRegex).test(cleaned);
    } catch {
      return true;
    }
  }

  return true;
}
