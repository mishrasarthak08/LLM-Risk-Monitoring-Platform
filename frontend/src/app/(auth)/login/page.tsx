"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { API_BASE_URL, api, getErrorMessage } from "@/lib/api";
import { Modal } from "@/components/ui/Modal";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forgot/Reset Password Modal
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState<"request" | "reset">("request");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);
  const [recoverySubmitting, setRecoverySubmitting] = useState(false);

  const emailId = useId();
  const passwordId = useId();
  const mfaInputId = useId();
  const recEmailId = useId();
  const recTokenId = useId();
  const recNewPwId = useId();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const formBody = new URLSearchParams();
      formBody.append("username", email.trim());
      formBody.append("password", password);

      const headers: Record<string, string> = {
        "Content-Type": "application/x-www-form-urlencoded",
      };
      if (mfaRequired && mfaCode.trim()) {
        headers["X-MFA-Code"] = mfaCode.trim();
      }

      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        credentials: "include",
        headers,
        body: formBody.toString(),
      });

      if (!response.ok) {
        const mfaHeader = response.headers.get("x-mfa-required");
        const text = await response.text();
        let detail = "Incorrect email or password.";
        try {
          const parsed = JSON.parse(text) as { detail?: string };
          if (parsed.detail) detail = parsed.detail;
        } catch {
          if (text) detail = text;
        }
        if (mfaHeader === "true" || detail.toLowerCase().includes("mfa")) {
          setMfaRequired(true);
        }
        throw new Error(detail);
      }

      await response.json();
      localStorage.removeItem("veritas_project_id");

      router.push("/dashboard");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoverySubmitting(true);
    setRecoveryMessage(null);
    try {
      if (recoveryMode === "request") {
        const res = await api.forgotPassword(recoveryEmail.trim());
        setRecoveryMessage(res.status);
      } else {
        await api.resetPassword(resetToken.trim(), newPassword);
        setRecoveryMessage("Password updated cleanly. You may sign in with your new password.");
        setRecoveryMode("request");
        setResetToken("");
        setNewPassword("");
      }
    } catch (err: unknown) {
      setRecoveryMessage(getErrorMessage(err, "Unable to process password recovery request."));
    } finally {
      setRecoverySubmitting(false);
    }
  };

  return (
    <div>
      <h2 className="font-serif font-normal text-3xl tracking-[-0.02em] text-ink">
        Welcome back to Veritas
      </h2>
      <p className="text-xs text-ink-secondary mt-1.5">
        Sign in to monitor production telemetry, prompt releases, and datasets.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 p-3 rounded-[3px] border border-carmine/30 bg-carmine/10 text-carmine text-xs flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor={emailId}
            className="block text-xs font-medium text-ink-secondary mb-1.5"
          >
            Work email
          </label>
          <input
            id={emailId}
            type="email"
            required
            autoComplete="email"
            placeholder="jane@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-field w-full px-3 py-2 text-xs"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor={passwordId}
              className="block text-xs font-medium text-ink-secondary"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => {
                setRecoveryEmail(email);
                setRecoveryMessage(null);
                setShowRecovery(true);
              }}
              className="text-[11px] font-medium text-accent hover:underline underline-offset-4"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <input
              id={passwordId}
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field w-full px-3 py-2 text-xs pr-9"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink transition-colors"
            >
              {showPassword ? (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mfaRequired && (
          <div className="p-3.5 rounded-[3px] border border-accent/35 bg-accent/5 space-y-2 animate-panel">
            <label
              htmlFor={mfaInputId}
              className="flex items-center gap-1.5 text-xs font-medium text-ink"
            >
              <KeyRound className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              <span>6-digit Authenticator Code</span>
            </label>
            <input
              id={mfaInputId}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={12}
              placeholder="123456"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              className="input-field w-full px-3 py-2 text-xs font-mono tracking-widest"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full justify-center py-2.5 text-xs mt-2 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            <span>Sign in to workspace</span>
          )}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-line flex items-center justify-between text-xs text-ink-secondary">
        <span>New to Veritas?</span>
        <Link
          href="/register"
          className="font-medium text-accent hover:underline underline-offset-4"
        >
          Create your workspace
        </Link>
      </div>

      {/* Password Recovery Modal */}
      <Modal
        open={showRecovery}
        onClose={() => setShowRecovery(false)}
        title="Password Recovery"
        description="Request a password reset token or apply an issued recovery token."
        size="sm"
      >
        <div className="space-y-4 text-xs">
          <div
            role="tablist"
            className="inline-flex items-center border border-line-control bg-canvas rounded-[4px] p-0.5 text-[11px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={recoveryMode === "request"}
              onClick={() => setRecoveryMode("request")}
              className={`px-2.5 py-1 rounded-[3px] ${
                recoveryMode === "request"
                  ? "bg-primary-bg text-primary-fg font-medium"
                  : "text-ink-secondary"
              }`}
            >
              Request Link
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={recoveryMode === "reset"}
              onClick={() => setRecoveryMode("reset")}
              className={`px-2.5 py-1 rounded-[3px] ${
                recoveryMode === "reset"
                  ? "bg-primary-bg text-primary-fg font-medium"
                  : "text-ink-secondary"
              }`}
            >
              Reset with Token
            </button>
          </div>

          {recoveryMessage && (
            <div className="p-3 bg-canvas border border-line rounded-[3px] text-ink-secondary">
              {recoveryMessage}
            </div>
          )}

          <form onSubmit={handleRecoverySubmit} className="space-y-3">
            {recoveryMode === "request" ? (
              <div>
                <label
                  htmlFor={recEmailId}
                  className="block text-xs font-medium text-ink-secondary mb-1"
                >
                  Account Email
                </label>
                <input
                  id={recEmailId}
                  type="email"
                  required
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  className="input-field w-full px-3 py-2 text-xs"
                />
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor={recTokenId}
                    className="block text-xs font-medium text-ink-secondary mb-1"
                  >
                    Recovery Token
                  </label>
                  <input
                    id={recTokenId}
                    type="text"
                    required
                    minLength={16}
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="input-field w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label
                    htmlFor={recNewPwId}
                    className="block text-xs font-medium text-ink-secondary mb-1"
                  >
                    New Password (min 12 chars)
                  </label>
                  <input
                    id={recNewPwId}
                    type="password"
                    required
                    minLength={12}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="input-field w-full px-3 py-2 text-xs"
                  />
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowRecovery(false)}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={recoverySubmitting}
                className="btn-primary px-4 py-1.5 text-xs disabled:opacity-50"
              >
                {recoverySubmitting
                  ? "Submitting..."
                  : recoveryMode === "request"
                  ? "Send Instructions"
                  : "Reset Password"}
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
