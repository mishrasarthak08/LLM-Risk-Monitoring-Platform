/**
 * Browser-safe mirror of VERITAS AI SDK client-side PII & secret redactor
 * Matches regex patterns & Luhn verification in sdk/python/veritas/redactor.py
 * and sdk/typescript/src/index.ts.
 */

const SSN_REGEX = /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/g;
const FORMATTED_CARD_REGEX = /\b(?:\d{4}[- ]){3}\d{4}\b/g;
const DIGITS_CARD_REGEX = /\b\d{13,19}\b/g;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,15}\b/g;
const BEARER_REGEX = /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi;
const JWT_REGEX = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const API_KEY_REGEX =
  /\b(?:vai_(?:live|test)_[A-Za-z0-9_-]{16,}|sk-proj-[A-Za-z0-9_-]{16,}|sk-ant-[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/g;

export interface RedactionSummary {
  redactedText: string;
  counts: {
    bearerTokens: number;
    jwts: number;
    apiKeys: number;
    emails: number;
    ssns: number;
    paymentCards: number;
  };
  totalRedacted: number;
}

export function passesLuhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function redactPreviewString(input: string): RedactionSummary {
  const counts = {
    bearerTokens: 0,
    jwts: 0,
    apiKeys: 0,
    emails: 0,
    ssns: 0,
    paymentCards: 0,
  };

  let output = input.replace(BEARER_REGEX, () => {
    counts.bearerTokens += 1;
    return "Bearer [REDACTED_TOKEN]";
  });

  output = output.replace(JWT_REGEX, () => {
    counts.jwts += 1;
    return "[REDACTED_JWT]";
  });

  output = output.replace(API_KEY_REGEX, () => {
    counts.apiKeys += 1;
    return "[REDACTED_SECRET]";
  });

  output = output.replace(EMAIL_REGEX, () => {
    counts.emails += 1;
    return "[REDACTED_EMAIL]";
  });

  output = output.replace(SSN_REGEX, () => {
    counts.ssns += 1;
    return "[REDACTED_SSN]";
  });

  output = output.replace(FORMATTED_CARD_REGEX, () => {
    counts.paymentCards += 1;
    return "[REDACTED_CARD]";
  });

  output = output.replace(DIGITS_CARD_REGEX, (match) => {
    if (passesLuhn(match)) {
      counts.paymentCards += 1;
      return "[REDACTED_CARD]";
    }
    return match;
  });

  const totalRedacted =
    counts.bearerTokens +
    counts.jwts +
    counts.apiKeys +
    counts.emails +
    counts.ssns +
    counts.paymentCards;

  return { redactedText: output, counts, totalRedacted };
}
