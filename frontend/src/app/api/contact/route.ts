import { NextRequest, NextResponse } from "next/server";

const ALLOWED_TOPICS = new Set([
  "architecture-demo",
  "enterprise-quote",
  "security-review",
  "self-hosted-support",
]);

const ALLOWED_VOLUMES = new Set([
  "<100k-traces-mo",
  "100k-1m-traces-mo",
  "1m-10m-traces-mo",
  "10m-plus-traces-mo",
  "self-hosted-eval",
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 8;

interface RateLimitBucket {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitBucket>();

function getClientKey(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

function isRateLimited(clientKey: string, now: number): boolean {
  const existing = rateLimitStore.get(clientKey);
  const recent = existing
    ? existing.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS)
    : [];

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitStore.set(clientKey, { timestamps: recent });
    return true;
  }

  recent.push(now);
  rateLimitStore.set(clientKey, { timestamps: recent });

  if (rateLimitStore.size > 1000) {
    for (const [key, bucket] of rateLimitStore.entries()) {
      const kept = bucket.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (kept.length === 0) {
        rateLimitStore.delete(key);
      }
    }
  }
  return false;
}

function generateReferenceId(): string {
  const randomPart = crypto.randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
  const year = new Date().getUTCFullYear();
  return `VRT-${year}-${randomPart}`;
}

export async function POST(request: NextRequest) {
  const now = Date.now();
  const clientKey = getClientKey(request);

  if (isRateLimited(clientKey, now)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many enquiries sent from this address. Please wait a few minutes.",
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": "600",
        },
      }
    );
  }

  let body: Record<string, unknown>;
  try {
    const rawText = await request.text();
    if (rawText.length > 16_384) {
      return NextResponse.json(
        { ok: false, error: "Request payload exceeds maximum allowed size." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { ok: false, error: "Invalid request payload." },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Malformed JSON request body." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  // Honeypot check: silent clean acknowledgement for automated bot fills
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json(
      {
        ok: true,
        referenceId: generateReferenceId(),
        receivedAt: new Date(now).toISOString(),
        topic: "architecture-demo",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  const fieldErrors: Record<string, string> = {};

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const organization =
    typeof body.organization === "string" ? body.organization.trim() : "";
  const topic = typeof body.topic === "string" ? body.topic.trim() : "";
  const volumeTier =
    typeof body.volumeTier === "string" ? body.volumeTier.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (name.length < 2 || name.length > 100) {
    fieldErrors.name = "Please enter your full name (2–100 characters).";
  }

  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    fieldErrors.email = "Please enter a valid work email address.";
  }

  if (organization.length < 2 || organization.length > 120) {
    fieldErrors.organization = "Please enter your organization or team name.";
  }

  if (!ALLOWED_TOPICS.has(topic)) {
    fieldErrors.topic = "Please select a valid enquiry topic.";
  }

  if (!ALLOWED_VOLUMES.has(volumeTier)) {
    fieldErrors.volumeTier = "Please select an estimated trace or deployment scope.";
  }

  if (message.length < 10 || message.length > 2000) {
    fieldErrors.message =
      "Please share brief project context (10–2000 characters).";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "Please correct the highlighted fields and try again.",
        fieldErrors,
      },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const referenceId = generateReferenceId();
  const receivedAt = new Date(now).toISOString();

  // Structured sanitized server log without logging free-form sensitive details
  console.info(
    JSON.stringify({
      event: "veritas_contact_enquiry",
      referenceId,
      receivedAt,
      topic,
      volumeTier,
      organizationLength: organization.length,
      emailDomain: email.split("@")[1] || "unknown",
    })
  );

  return NextResponse.json(
    {
      ok: true,
      referenceId,
      receivedAt,
      topic,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
