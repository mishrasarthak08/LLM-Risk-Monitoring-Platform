"use client";

import React, { useState } from "react";
import { Check, Copy, KeyRound, MailCheck, ShieldCheck, ShieldOff } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/providers/ToastContext";
import { api, getErrorMessage, MFASetupRecord, UserProfile } from "@/lib/api";

interface AccountSecurityModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile | null;
  onUserUpdated: (updated: UserProfile) => void;
}

export function AccountSecurityModal({
  open,
  onClose,
  user,
  onUserUpdated,
}: AccountSecurityModalProps) {
  const { toast } = useToast();
  const [mfaSetup, setMfaSetup] = useState<MFASetupRecord | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [showDisable, setShowDisable] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const handleClose = () => {
    setMfaSetup(null);
    setTotpCode("");
    setDisablePassword("");
    setDisableCode("");
    setShowDisable(false);
    onClose();
  };

  const handleRequestVerification = async () => {
    if (!user?.email) return;
    setSubmitting(true);
    try {
      const res = await api.requestEmailVerification(user.email);
      toast({ title: res.status || "Verification instructions dispatched.", tone: "success" });
    } catch (err: unknown) {
      toast({ title: getErrorMessage(err, "Unable to request verification."), tone: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleInitMfaSetup = async () => {
    setSubmitting(true);
    try {
      const data = await api.setupMfa();
      setMfaSetup(data);
    } catch (err: unknown) {
      toast({ title: getErrorMessage(err, "Unable to start MFA setup."), tone: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpCode.trim()) return;
    setSubmitting(true);
    try {
      await api.enableMfa(totpCode.trim());
      const fresh = await api.getMe();
      onUserUpdated(fresh);
      setMfaSetup(null);
      setTotpCode("");
      toast({ title: "Multi-factor authentication enabled.", tone: "success" });
    } catch (err: unknown) {
      toast({ title: getErrorMessage(err, "Invalid authenticator code."), tone: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disableCode.trim() || !disablePassword) return;
    setSubmitting(true);
    try {
      await api.disableMfa(disableCode.trim(), disablePassword);
      const fresh = await api.getMe();
      onUserUpdated(fresh);
      setShowDisable(false);
      setDisableCode("");
      setDisablePassword("");
      toast({ title: "Multi-factor authentication disabled.", tone: "info" });
    } catch (err: unknown) {
      toast({ title: getErrorMessage(err, "Unable to disable MFA."), tone: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const copySecret = async () => {
    if (!mfaSetup?.secret) return;
    try {
      await navigator.clipboard.writeText(mfaSetup.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      toast({ title: "Clipboard permission unavailable.", tone: "error" });
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Account Security"
      description="Manage email verification state and TOTP multi-factor authentication."
      size="md"
    >
      <div className="space-y-4 text-xs">
        {/* Account & Email Verification */}
        <div className="p-3.5 bg-canvas border border-line rounded-[3px] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <MailCheck className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
              <span className="font-medium text-ink truncate">{user?.email || "Authenticated session"}</span>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge tone={user?.email_verified ? "viridian" : "ochre"} dot>
                {user?.email_verified ? "Email Verified" : "Verification Pending"}
              </StatusBadge>
            </div>
          </div>
          {!user?.email_verified && user?.email && (
            <button
              type="button"
              onClick={handleRequestVerification}
              disabled={submitting}
              className="btn-secondary px-2.5 py-1.5 text-[11px] shrink-0"
            >
              Resend link
            </button>
          )}
        </div>

        {/* TOTP Multi-Factor Authentication */}
        <div className="p-4 bg-canvas border border-line rounded-[3px] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {user?.mfa_enabled ? (
                <ShieldCheck className="w-4 h-4 text-viridian shrink-0" aria-hidden="true" />
              ) : (
                <KeyRound className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              )}
              <div>
                <h3 className="font-semibold text-ink">TOTP Multi-Factor Authentication</h3>
                <p className="text-[11px] text-ink-muted">
                  Protects privileged owner and administrator sessions.
                </p>
              </div>
            </div>
            <StatusBadge tone={user?.mfa_enabled ? "viridian" : "neutral"} dot>
              {user?.mfa_enabled ? "Enabled" : "Off"}
            </StatusBadge>
          </div>

          {!user?.mfa_enabled && !mfaSetup && (
            <div className="pt-1">
              <button
                type="button"
                onClick={handleInitMfaSetup}
                disabled={submitting}
                className="btn-primary px-3.5 py-2 text-xs"
              >
                {submitting ? "Generating secret..." : "Set up Authenticator App"}
              </button>
            </div>
          )}

          {!user?.mfa_enabled && mfaSetup && (
            <form onSubmit={handleEnableMfa} className="space-y-3 pt-2 border-t border-line">
              <div>
                <span className="eyebrow-label block mb-1">1. Secret key for authenticator app</span>
                <div className="flex items-center gap-2 p-2 bg-code border border-line rounded-[3px]">
                  <code className="font-mono text-[11px] text-ink break-all flex-1">
                    {mfaSetup.secret}
                  </code>
                  <button
                    type="button"
                    onClick={copySecret}
                    aria-label="Copy MFA secret"
                    className="p-1 text-ink-secondary hover:text-ink"
                  >
                    {copiedSecret ? (
                      <Check className="w-3.5 h-3.5 text-viridian" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-[10px] font-mono text-ink-muted break-all">
                  URI: {mfaSetup.otpauth_uri}
                </p>
              </div>

              <div>
                <label className="eyebrow-label block mb-1" htmlFor="totp-verify-code">
                  2. Enter 6-digit verification code
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="totp-verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={12}
                    placeholder="123456"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    className="input-field w-36 px-3 py-1.5 text-xs font-mono tracking-widest"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-accent px-3.5 py-1.5 text-xs"
                  >
                    Verify & Enable
                  </button>
                  <button
                    type="button"
                    onClick={() => setMfaSetup(null)}
                    className="text-xs text-ink-secondary hover:text-ink px-2"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </form>
          )}

          {user?.mfa_enabled && !showDisable && (
            <div className="pt-1 flex items-center justify-between">
              <span className="text-[11px] text-ink-secondary">
                Sign-in challenges require a valid 6-digit TOTP code.
              </span>
              <button
                type="button"
                onClick={() => setShowDisable(true)}
                className="btn-secondary px-2.5 py-1.5 text-[11px] text-carmine"
              >
                <ShieldOff className="w-3 h-3" aria-hidden="true" />
                <span>Disable MFA</span>
              </button>
            </div>
          )}

          {user?.mfa_enabled && showDisable && (
            <form onSubmit={handleDisableMfa} className="space-y-2.5 pt-2 border-t border-line">
              <div>
                <label className="eyebrow-label block mb-1" htmlFor="mfa-disable-pw">
                  Current Password
                </label>
                <input
                  id="mfa-disable-pw"
                  type="password"
                  required
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  className="input-field w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="eyebrow-label block mb-1" htmlFor="mfa-disable-code">
                  Current 6-digit TOTP Code
                </label>
                <input
                  id="mfa-disable-code"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={12}
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  className="input-field w-full px-3 py-1.5 text-xs font-mono tracking-widest"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowDisable(false)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-danger px-3 py-1.5 text-xs"
                >
                  Confirm Disable
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}
