"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";

const VALID_TOPICS = new Set([
  "architecture-demo",
  "enterprise-quote",
  "security-review",
  "self-hosted-support",
]);

interface ContactSuccess {
  ok: true;
  referenceId: string;
  receivedAt: string;
  topic: string;
}

export function ContactForm() {
  const searchParams = useSearchParams();
  const initialTopicParam = searchParams.get("topic") ?? "architecture-demo";
  const initialTopic = VALID_TOPICS.has(initialTopicParam)
    ? initialTopicParam
    : "architecture-demo";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [topic, setTopic] = useState(initialTopic);
  const [volumeTier, setVolumeTier] = useState("100k-1m-traces-mo");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successReceipt, setSuccessReceipt] = useState<ContactSuccess | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          organization,
          topic,
          volumeTier,
          message,
          website,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        setFormError(
          typeof payload.error === "string"
            ? payload.error
            : "Unable to submit enquiry."
        );
        if (payload.fieldErrors && typeof payload.fieldErrors === "object") {
          setFieldErrors(payload.fieldErrors);
        }
        return;
      }

      setSuccessReceipt(payload as ContactSuccess);
    } catch {
      setFormError("Network error while sending request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (successReceipt) {
    return (
      <div
        role="status"
        className="border border-viridian/50 bg-surface rounded-[4px] p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center gap-2.5 text-viridian">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span className="text-xs font-mono uppercase tracking-[0.12em] font-semibold">
            Enquiry Recorded
          </span>
        </div>
        <h2 className="font-serif font-normal text-2xl sm:text-3xl text-ink">
          Architecture request logged cleanly.
        </h2>
        <p className="text-sm text-ink-secondary leading-relaxed">
          Your submission has been validated and logged on our engineering intake
          endpoint. Keep your reference identifier below for follow-up.
        </p>

        <div className="border border-line bg-canvas rounded-[3px] p-4 font-mono text-xs space-y-1.5">
          <div className="flex justify-between gap-2">
            <span className="text-ink-muted">Reference ID</span>
            <span className="font-semibold text-ink">
              {successReceipt.referenceId}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-muted">Topic</span>
            <span className="text-ink">{successReceipt.topic}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-ink-muted">Timestamp (UTC)</span>
            <span className="text-ink">{successReceipt.receivedAt}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSuccessReceipt(null);
            setMessage("");
          }}
          className="btn-secondary text-xs px-4 py-2"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="border border-line-strong bg-surface rounded-[4px] p-6 sm:p-8 space-y-5"
    >
      <div className="border-b border-line pb-4">
        <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-accent">
          ENGINEERING INTAKE · POST /api/contact
        </p>
        <h2 className="font-serif font-normal text-2xl text-ink mt-1.5">
          Request a walkthrough or commercial quote
        </h2>
      </div>

      {formError && (
        <div
          role="alert"
          className="border border-carmine/50 bg-carmine/5 rounded-[3px] p-3 flex items-start gap-2.5 text-xs text-carmine"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      {/* Hidden bot honeypot */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="contact-website">Leave empty</label>
        <input
          id="contact-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contact-name" className="block text-xs font-medium text-ink mb-1.5">
            Full name
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "error-name" : undefined}
            placeholder="Alex Rivera"
            className="input-field w-full px-3 py-2 text-sm"
          />
          {fieldErrors.name && (
            <p id="error-name" className="mt-1 text-xs text-carmine">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="contact-email" className="block text-xs font-medium text-ink mb-1.5">
            Work email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "error-email" : undefined}
            placeholder="alex@company.com"
            className="input-field w-full px-3 py-2 text-sm"
          />
          {fieldErrors.email && (
            <p id="error-email" className="mt-1 text-xs text-carmine">
              {fieldErrors.email}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="contact-org" className="block text-xs font-medium text-ink mb-1.5">
          Organization / Team
        </label>
        <input
          id="contact-org"
          name="organization"
          type="text"
          required
          value={organization}
          onChange={(e) => setOrganization(e.target.value)}
          aria-invalid={Boolean(fieldErrors.organization)}
          aria-describedby={fieldErrors.organization ? "error-org" : undefined}
          placeholder="Northstar Risk Engineering"
          className="input-field w-full px-3 py-2 text-sm"
        />
        {fieldErrors.organization && (
          <p id="error-org" className="mt-1 text-xs text-carmine">
            {fieldErrors.organization}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="contact-topic" className="block text-xs font-medium text-ink mb-1.5">
            Discussion topic
          </label>
          <select
            id="contact-topic"
            name="topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="input-field w-full px-3 py-2 text-sm"
          >
            <option value="architecture-demo">Architecture Walkthrough &amp; Demo</option>
            <option value="enterprise-quote">Enterprise &amp; Managed Quote</option>
            <option value="security-review">Security &amp; SR 11-7 Review</option>
            <option value="self-hosted-support">MIT Self-Hosting Guidance</option>
          </select>
        </div>

        <div>
          <label htmlFor="contact-volume" className="block text-xs font-medium text-ink mb-1.5">
            Estimated trace volume
          </label>
          <select
            id="contact-volume"
            name="volumeTier"
            value={volumeTier}
            onChange={(e) => setVolumeTier(e.target.value)}
            className="input-field w-full px-3 py-2 text-sm"
          >
            <option value="<100k-traces-mo">&lt; 100K traces / month</option>
            <option value="100k-1m-traces-mo">100K – 1M traces / month</option>
            <option value="1m-10m-traces-mo">1M – 10M traces / month</option>
            <option value="10m-plus-traces-mo">10M+ traces / month</option>
            <option value="self-hosted-eval">Self-hosted evaluation</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-xs font-medium text-ink mb-1.5">
          Architecture context &amp; questions
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={4}
          required
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={Boolean(fieldErrors.message)}
          aria-describedby={fieldErrors.message ? "error-message" : undefined}
          placeholder="Tell us about your current LLM providers, CI gate requirements, and VPC/self-hosting constraints."
          className="input-field w-full px-3 py-2 text-sm resize-y"
        />
        {fieldErrors.message && (
          <p id="error-message" className="mt-1 text-xs text-carmine">
            {fieldErrors.message}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="btn-primary w-full text-sm px-5 py-2.5 justify-center disabled:opacity-60"
      >
        <span>{submitting ? "Submitting enquiry..." : "Submit Engineering Enquiry"}</span>
        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
      </button>
    </form>
  );
}
