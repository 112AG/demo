"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Request failed");
      return;
    }
    setDone(true);
    if (data.previewResetToken) setPreviewToken(data.previewResetToken);
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="luxury-card rounded-2xl p-8 space-y-5">
        <h1 className="font-serif text-3xl font-bold text-[#651B2D] text-center">
          Forgot Password
        </h1>
        {done ? (
          <div className="space-y-3 text-sm text-[#252525]/80">
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
              If an account matches this email, password reset instructions have
              been issued.
            </p>
            {previewToken && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                Local preview reset link:{" "}
                <Link
                  href={`/reset-password?token=${previewToken}`}
                  className="font-semibold text-[#651B2D] underline"
                >
                  Reset Password Now
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {error}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                Registered Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-full bg-[#651B2D] px-5 py-3 text-sm font-semibold text-white"
            >
              Send Reset Link
            </button>
          </form>
        )}
        <div className="text-center text-xs">
          <Link href="/login" className="text-[#651B2D] hover:underline">
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
