"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, LogIn } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [adminInitialized, setAdminInitialized] = useState<boolean>(true);
  const [setupMode, setSetupMode] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.adminInitialized === false) {
          setAdminInitialized(false);
        }
      })
      .catch(() => {});
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      const role = data.user?.primaryRole;
      if (["super_admin", "admin", "booking_manager", "staff"].includes(role)) {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleInitialAdminSetup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/setup-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Setup failed");
        return;
      }
      router.push("/admin");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <div className="luxury-card rounded-2xl p-8 space-y-6">
        <div className="text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
            Rajpoot Lawn Portal
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#651B2D]">
            {setupMode ? "Initialize Super Admin" : "Sign In"}
          </h1>
          <p className="mt-1 text-xs text-[#252525]/70">
            {setupMode
              ? "Create the first owner/super_admin account. Locks automatically once created."
              : "Access your bookings, quotations, receipts, or staff dashboard."}
          </p>
        </div>

        {!adminInitialized && !setupMode && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
            <p className="font-semibold">
              First-time setup: No administrator account exists yet.
            </p>
            <button
              type="button"
              onClick={() => setSetupMode(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#651B2D] px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Create Initial Super Admin
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        <form
          onSubmit={setupMode ? handleInitialAdminSetup : handleLogin}
          className="space-y-4"
        >
          {setupMode && (
            <>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                  Owner / Admin Name *
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
                  placeholder="Full name"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                  Phone *
                </label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
                  placeholder="Mobile number"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
              Password *
            </label>
            <input
              type="password"
              required
              minLength={setupMode ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#651B2D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#4B1220]"
          >
            <LogIn className="h-4 w-4 text-[#C8A96B]" />
            {loading
              ? "Please wait..."
              : setupMode
              ? "Create Super Admin Account"
              : "Sign In"}
          </button>
        </form>

        <div className="pt-2 border-t border-[#C8A96B]/20 flex items-center justify-between text-xs">
          <Link href="/forgot-password" className="text-[#651B2D] hover:underline">
            Forgot Password?
          </Link>
          <Link href="/register" className="font-semibold text-[#651B2D] hover:underline">
            Create Customer Account
          </Link>
        </div>
      </div>
    </div>
  );
}
