"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export function AdminLoginCard({
  onSuccess,
  supabaseEnabled,
}: {
  onSuccess: () => Promise<void> | void;
  supabaseEnabled: boolean;
}) {
  const [passcode, setPasscode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [useEmailMode, setUseEmailMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const payload = useEmailMode ? { email, password } : { passcode };
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.authenticated) {
        throw new Error(data.error || "Invalid credentials.");
      }
      await onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#FAF8F3]">
      <div className="w-full max-w-md rounded-3xl bg-white border border-[#B79555]/35 shadow-xl p-7 sm:p-9">
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="md" theme="dark" showSubtitle />
          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#FAF8F3] border border-[#B79555]/30 px-3.5 py-1 text-xs font-medium text-[#641E2B]">
            <ShieldCheck className="w-4 h-4 text-[#B79555]" />
            Administrator Portal
          </div>
          <h1 className="mt-3 font-display text-2xl font-semibold text-[#282522]">
            Catalogue Management
          </h1>
          <p className="mt-1 text-xs text-[#282522]/65">
            Sign in to upload designs, organize categories, and manage banners.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {!useEmailMode ? (
            <div>
              <label
                htmlFor="admin-passcode"
                className="block text-xs font-medium text-[#282522] mb-1.5"
              >
                Admin Passcode
              </label>
              <div className="flex items-center rounded-xl border border-[#B79555]/45 bg-[#FAF8F3]/60 px-3.5 py-2.5 focus-within:border-[#641E2B] focus-within:bg-white">
                <KeyRound className="w-4 h-4 text-[#8A6D3B] mr-2.5 shrink-0" />
                <input
                  id="admin-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter admin passcode"
                  required
                  autoFocus
                  className="w-full bg-transparent text-sm text-[#282522] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#282522] mb-1">
                  Admin Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#B79555]/45 px-3.5 py-2.5 text-sm focus:border-[#641E2B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#282522] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#B79555]/45 px-3.5 py-2.5 text-sm focus:border-[#641E2B] focus:outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#641E2B] py-3 text-sm font-medium text-[#FAF8F3] hover:bg-[#4A141F] disabled:opacity-60 transition-colors shadow-sm"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Unlock Admin Controls
          </button>

          {supabaseEnabled && (
            <button
              type="button"
              onClick={() => setUseEmailMode((m) => !m)}
              className="w-full text-center text-xs text-[#641E2B] hover:underline"
            >
              {useEmailMode
                ? "Use Quick Passcode Instead"
                : "Sign in with Supabase Admin Email"}
            </button>
          )}
        </form>

        <div className="mt-6 pt-5 border-t border-[#FAF8F3] text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8A6D3B] hover:text-[#641E2B]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Public Showcase
          </Link>
        </div>
      </div>
    </div>
  );
}
