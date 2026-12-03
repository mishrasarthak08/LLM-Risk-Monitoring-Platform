"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";

interface AuthResponse {
  access_token: string;
  token_type: string;
  user: {
    id: string;
    email: string;
    full_name: string;
    is_active: boolean;
  };
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailId = useId();
  const passwordId = useId();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const formBody = new URLSearchParams();
      formBody.append("username", email.trim());
      formBody.append("password", password);

      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formBody.toString(),
      });

      if (!response.ok) {
        const text = await response.text();
        let detail = "Incorrect email or password.";
        try {
          const parsed = JSON.parse(text) as { detail?: string };
          if (parsed.detail) detail = parsed.detail;
        } catch {
          if (text) detail = text;
        }
        throw new Error(detail);
      }

      const data = (await response.json()) as AuthResponse;
      localStorage.setItem("veritas_token", data.access_token);
      localStorage.setItem("veritas_user", JSON.stringify(data.user));
      localStorage.removeItem("veritas_project_id");

      router.push("/dashboard");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to sign in right now."
      );
    } finally {
      setLoading(false);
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
          className="mt-5 p-3 rounded border border-carmine/30 bg-carmine/10 text-carmine text-xs flex items-start gap-2"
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
    </div>
  );
}
