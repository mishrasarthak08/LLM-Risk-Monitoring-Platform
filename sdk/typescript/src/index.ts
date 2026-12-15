/**
 * VERITAS AI — Official Node.js / TypeScript SDK
 */

export interface VeritasConfig {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface SpanData {
  name: string;
  span_type: string;
  latency_ms: number;
  tokens?: number;
  input_data?: any;
  output_data?: any;
  error_message?: string;
}

export interface TracePayload {
  feature_name: string;
  model_name?: string;
  input_payload?: any;
  output_text?: string;
  input_tokens?: number;
  output_tokens?: number;
  latency_ms: number;
  status: "SUCCESS" | "ERROR" | "REFUSAL";
  error_message?: string;
  metadata_json?: any;
  spans?: SpanData[];
}

const SSN_REGEX = /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b/g;
const FORMATTED_CARD_REGEX = /\b(?:\d{4}[- ]){3}\d{4}\b/g;
const DIGITS_CARD_REGEX = /\b\d{13,19}\b/g;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,15}\b/g;
const BEARER_REGEX = /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi;
const JWT_REGEX = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const API_KEY_REGEX =
  /\b(?:vai_(?:live|test)_[A-Za-z0-9_-]{16,}|sk-proj-[A-Za-z0-9_-]{16,}|sk-ant-[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/g;

const SENSITIVE_KEY_SET = new Set([
  "password",
  "passwd",
  "secret",
  "secret_key",
  "api_key",
  "apikey",
  "x-api-key",
  "authorization",
  "access_token",
  "refresh_token",
  "id_token",
  "private_key",
  "cookie",
]);

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function redactSensitiveString(str: string): string {
  return str
    .replace(BEARER_REGEX, "Bearer [REDACTED_TOKEN]")
    .replace(JWT_REGEX, "[REDACTED_JWT]")
    .replace(API_KEY_REGEX, "[REDACTED_SECRET]")
    .replace(EMAIL_REGEX, "[REDACTED_EMAIL]")
    .replace(SSN_REGEX, "[REDACTED_SSN]")
    .replace(FORMATTED_CARD_REGEX, "[REDACTED_CARD]")
    .replace(DIGITS_CARD_REGEX, (m) => (passesLuhn(m) ? "[REDACTED_CARD]" : m));
}

export function redactSensitiveData(obj: any, depth = 0): any {
  if (depth >= 32) {
    return "[REDACTED_DEPTH_LIMIT]";
  }
  if (typeof obj === "string") {
    return redactSensitiveString(obj);
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => redactSensitiveData(item, depth + 1));
  }
  if (typeof obj === "object" && obj !== null) {
    const res: any = {};
    for (const key of Object.keys(obj)) {
      if (SENSITIVE_KEY_SET.has(key.toLowerCase().trim())) {
        res[key] = "[REDACTED_SECRET]";
      } else {
        res[key] = redactSensitiveData(obj[key], depth + 1);
      }
    }
    return res;
  }
  return obj;
}

function validateBaseUrl(rawUrl: string): string {
  const cleaned = rawUrl.replace(/\/$/, "");
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error("Invalid VERITAS baseUrl.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("baseUrl must use https:// or http:// (localhost only).");
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "::1";
  if (parsed.protocol === "http:" && !isLoopback) {
    throw new Error("HTTPS is required for remote VERITAS endpoints.");
  }
  return cleaned;
}

export class Veritas {
  private apiKey: string;
  private baseUrl: string;
  private timeoutMs: number;
  private maxRetries: number;
  private inflight: Set<Promise<boolean>> = new Set();

  constructor(config: VeritasConfig) {
    if (!config.apiKey || !config.apiKey.trim()) {
      throw new Error("VERITAS API key is required.");
    }
    this.apiKey = config.apiKey.trim();
    this.baseUrl = validateBaseUrl(config.baseUrl || "http://localhost:8000/api/v1");
    this.timeoutMs = config.timeoutMs || 5000;
    this.maxRetries = Math.max(1, config.maxRetries ?? 3);
  }

  async sendTrace(payload: TracePayload): Promise<boolean> {
    const sanitized = redactSensitiveData(payload);
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await fetch(`${this.baseUrl}/traces/ingest`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": this.apiKey,
            "User-Agent": "veritas-node-sdk/2.0.0",
          },
          body: JSON.stringify(sanitized),
          redirect: "error",
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        if (response.ok) return true;
        if (response.status >= 400 && response.status < 500) {
          return false;
        }
      } catch (err) {
        if (attempt === this.maxRetries) {
          console.warn("VERITAS telemetry delivery failed:", redactSensitiveString(String(err)));
        }
      }
      if (attempt < this.maxRetries) {
        await new Promise((r) => setTimeout(r, 250 * 2 ** (attempt - 1)));
      }
    }
    return false;
  }

  async flush(): Promise<void> {
    await Promise.allSettled(Array.from(this.inflight));
  }

  async trace<T>(
    name: string,
    fn: (logger: {
      logInput: (data: any) => void;
      logOutput: (data: any) => void;
      logTokens: (input: number, output: number) => void;
    }) => Promise<T>
  ): Promise<T> {
    const start = performance.now();
    let inputPayload: any = undefined;
    let outputText: string = "";
    let inTok = 0;
    let outTok = 0;
    let status: "SUCCESS" | "ERROR" = "SUCCESS";
    let errMsg: string | undefined = undefined;

    try {
      const result = await fn({
        logInput: (data) => {
          inputPayload = redactSensitiveData(data);
        },
        logOutput: (data) => {
          const clean = redactSensitiveData(data);
          outputText = typeof clean === "string" ? clean : JSON.stringify(clean);
        },
        logTokens: (inp, outp) => {
          inTok = inp;
          outTok = outp;
        },
      });
      if (!outputText && result !== undefined) {
        const cleanResult = redactSensitiveData(result);
        outputText = typeof cleanResult === "string" ? cleanResult : JSON.stringify(cleanResult);
      }
      return result;
    } catch (error: any) {
      status = "ERROR";
      errMsg = redactSensitiveString(error?.message || String(error));
      throw error;
    } finally {
      const duration = Math.max(1, Math.round(performance.now() - start));
      const delivery = this.sendTrace({
        feature_name: name,
        input_payload: inputPayload,
        output_text: outputText,
        input_tokens: inTok,
        output_tokens: outTok,
        latency_ms: duration,
        status,
        error_message: errMsg,
      }).finally(() => {
        this.inflight.delete(delivery);
      });
      this.inflight.add(delivery);
    }
  }
}

