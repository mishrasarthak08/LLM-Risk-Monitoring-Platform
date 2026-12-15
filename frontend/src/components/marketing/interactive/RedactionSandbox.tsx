"use client";

import React, { useMemo, useState } from "react";
import { ShieldCheck, Lock } from "lucide-react";
import { redactPreviewString } from "@/lib/redactor-demo";

const PRESETS = [
  {
    label: "SSN + Email",
    text: "Verify applicant Sarah Jenkins (SSN 123-45-6789, sarah.jenkins@northstar-bank.com) for Tier-2 underwriting review.",
  },
  {
    label: "Payment Card (Luhn)",
    text: "Refund rejected on Visa card 4532-0151-1283-0366 or alternate card 4111111111111111 for invoice #INV-992.",
  },
  {
    label: "Secrets & JWT",
    text: "Authorization: Bearer sk_live_demo_991122334455 using key vai_live_abCdeFgHiJkLmNoPqRsT1234 and session eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyXzEifQ.signatureTokenPart",
  },
];

export function RedactionSandbox() {
  const [rawInput, setRawInput] = useState<string>(PRESETS[0].text);
  const result = useMemo(() => redactPreviewString(rawInput), [rawInput]);

  return (
    <div className="border border-line-strong bg-surface rounded-[4px] overflow-hidden">
      <div className="px-4 py-3 border-b border-line bg-subtle/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-viridian shrink-0" aria-hidden="true" />
          <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-ink-muted">
            CLIENT-SIDE REDACTION SANDBOX · sdk/typescript/src/index.ts
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setRawInput(preset.text)}
              className={`px-2.5 py-1 text-[11px] font-mono rounded-[3px] border transition-colors ${
                rawInput === preset.text
                  ? "bg-primary-bg text-primary-fg border-transparent"
                  : "bg-canvas text-ink-secondary border-line hover:text-ink"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-line">
        {/* Raw Local Memory */}
        <div className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="redactor-raw-input"
              className="text-[11px] font-mono uppercase tracking-[0.1em] text-carmine font-medium"
            >
              1. Raw Application Payload (In Memory)
            </label>
            <span className="text-[11px] font-mono text-ink-muted">
              Editable
            </span>
          </div>
          <textarea
            id="redactor-raw-input"
            rows={5}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            className="input-field w-full p-3 text-xs font-mono leading-relaxed resize-y"
            placeholder="Paste sample text with SSN, Luhn card, email, JWT, or Bearer token..."
          />
          <p className="text-xs text-ink-muted">
            Try typing any Luhn-valid 16-digit card, <code className="font-mono text-ink">vai_live_*</code> token, <code className="font-mono text-ink">eyJ...</code> JWT, or email address.
          </p>
        </div>

        {/* Masked Network Egress */}
        <div className="p-4 sm:p-5 space-y-3 bg-canvas/50">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.1em] text-viridian font-medium">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              2. Masked Egress (POST /traces/ingest)
            </span>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded border border-viridian/40 text-viridian">
              {result.totalRedacted} token(s) scrubbed
            </span>
          </div>

          <pre className="p-3 border border-line bg-surface rounded-[3px] text-xs font-mono leading-relaxed text-ink whitespace-pre-wrap break-words min-h-[118px]">
            {result.redactedText || "(empty payload)"}
          </pre>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
            {[
              { label: "SSNs", val: result.counts.ssns },
              { label: "Cards", val: result.counts.paymentCards },
              { label: "Emails", val: result.counts.emails },
              { label: "API Keys", val: result.counts.apiKeys },
              { label: "JWTs", val: result.counts.jwts },
              { label: "Bearer", val: result.counts.bearerTokens },
            ].map((item) => (
              <div
                key={item.label}
                className="p-2 border border-line bg-surface rounded-[2px] text-center"
              >
                <p className="text-[10px] font-mono text-ink-muted uppercase">
                  {item.label}
                </p>
                <p
                  className={`mt-0.5 font-mono text-xs font-semibold tabular-nums ${
                    item.val > 0 ? "text-viridian" : "text-ink-muted"
                  }`}
                >
                  {item.val}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
