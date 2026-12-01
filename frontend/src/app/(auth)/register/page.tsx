"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Mail, User, Building, ArrowRight, AlertCircle, Eye, EyeOff } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [orgName, setOrgName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email: email,
          organization_name: orgName,
          password: password,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || "Registration failed.");
      }

      const data = await response.json();
      localStorage.setItem("veritas_token", data.access_token);
      localStorage.setItem("veritas_user", JSON.stringify(data.user));
      localStorage.removeItem("veritas_project_id");

      router.push("/onboarding");
    } catch (err: any) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-serif tracking-tight text-ink">
          Create your <span className="italic text-accent">workspace</span>
        </h2>
        <p className="mt-1 text-xs text-ink-secondary">
          Set up your organization and start tracing in minutes
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-berry/10 border border-berry/25 flex items-center space-x-2 text-xs text-berry animate-enter">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleRegister} className="space-y-3.5">
        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1.5">
            Full name
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jane Doe"
              className="input-field w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1.5">
            Work email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@company.com"
              className="input-field w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1.5">
            Organization name
          </label>
          <div className="relative">
            <Building className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Acme AI"
              className="input-field w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-secondary mb-1.5">
            Password (8+ characters)
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="input-field w-full pl-9 pr-10 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              aria-label="Toggle password visibility"
              className="absolute right-3 top-2 text-ink-muted hover:text-ink"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full mt-2 py-2.5 px-4 text-xs inline-flex items-center justify-center space-x-2 disabled:opacity-50"
        >
          <span>{loading ? "Creating account..." : "Create workspace"}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>

      <div className="pt-4 border-t border-line text-center text-xs text-ink-secondary">
        Already have an account?{" "}
        <Link href="/login" className="text-ink font-medium hover:underline">
          Sign in
        </Link>
      </div>
    </div>
  );
}
