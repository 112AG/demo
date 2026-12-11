"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function ResetPasswordInner() {
  const sp = useSearchParams();
  const [token, setToken] = useState(sp.get("token") || "");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Password reset failed");
      return;
    }
    setDone(true);
  }

  return (
    <div className="luxury-card rounded-2xl p-8 space-y-5">
      <h1 className="font-serif text-3xl font-bold text-[#651B2D] text-center">
        Reset Password
      </h1>
      {done ? (
        <div className="space-y-4 text-center">
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            Your password has been updated.
          </p>
          <Link
            href="/login"
            className="inline-block rounded-full bg-[#651B2D] px-6 py-2.5 text-sm font-semibold text-white"
          >
            Sign In
          </Link>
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
              Reset Token *
            </label>
            <input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
              New Password (min 8 chars) *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-full bg-[#651B2D] px-5 py-3 text-sm font-semibold text-white"
          >
            Update Password
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <Suspense fallback={<div className="text-center text-sm">Loading...</div>}>
        <ResetPasswordInner />
      </Suspense>
    </div>
  );
}
