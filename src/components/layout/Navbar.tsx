"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, CalendarCheck, User, ShieldCheck } from "lucide-react";
import type { AuthSessionUser } from "@/types/domain";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/venue", label: "Venue" },
  { href: "/events", label: "Events" },
  { href: "/packages", label: "Packages" },
  { href: "/gallery", label: "Gallery" },
  { href: "/restaurant", label: "Rajpoot Dhaba" },
  { href: "/contact", label: "Contact" },
];

export function Navbar({
  user,
  businessName,
}: {
  user: AuthSessionUser | null;
  businessName: string;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isStaff =
    user &&
    ["super_admin", "admin", "booking_manager", "staff"].includes(
      user.primaryRole
    );

  return (
    <header className="no-print sticky top-0 z-50 border-b border-[#C8A96B]/30 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C8A96B] bg-[#651B2D] text-[#FAF7F0] font-serif text-xl font-bold tracking-wider">
            RL
          </div>
          <div>
            <span className="block font-serif text-xl sm:text-2xl font-bold tracking-wide text-[#651B2D] group-hover:text-[#4B1220] transition-colors">
              {businessName.toUpperCase()}
            </span>
            <span className="block text-[10px] uppercase tracking-[0.22em] text-[#C8A96B] font-semibold">
              Weddings • Banquets • Rajpoot Dhaba
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors ${
                  active
                    ? "text-[#651B2D] font-semibold border-b-2 border-[#C8A96B] pb-0.5"
                    : "text-[#252525]/80 hover:text-[#651B2D]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          {user ? (
            <>
              {isStaff && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#651B2D]/30 px-3.5 py-2 text-xs font-semibold text-[#651B2D] hover:bg-[#651B2D]/5 transition"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin Panel
                </Link>
              )}
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C8A96B] px-3.5 py-2 text-xs font-semibold text-[#252525] hover:bg-[#FAF7F0] transition"
              >
                <User className="h-3.5 w-3.5 text-[#651B2D]" />
                {user.fullName.split(" ")[0]}
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-full border border-[#C8A96B]/70 px-4 py-2 text-xs font-semibold text-[#651B2D] hover:bg-[#FAF7F0] transition"
            >
              Sign In
            </Link>
          )}
          <Link
            href="/book"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#651B2D] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#4B1220] transition"
          >
            <CalendarCheck className="h-3.5 w-3.5 text-[#C8A96B]" />
            Book Your Event
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle navigation menu"
          className="lg:hidden rounded-lg p-2 text-[#651B2D] hover:bg-[#FAF7F0]"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#C8A96B]/25 bg-white px-4 py-4 space-y-2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2.5 text-sm font-medium text-[#252525] hover:bg-[#FAF7F0] hover:text-[#651B2D]"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-3 border-t border-[#C8A96B]/20 flex flex-col gap-2">
            <Link
              href="/book"
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 rounded-full bg-[#651B2D] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <CalendarCheck className="h-4 w-4 text-[#C8A96B]" />
              Book Your Event
            </Link>
            {user ? (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="text-center rounded-full border border-[#C8A96B] px-3 py-2 text-xs font-semibold text-[#252525]"
                >
                  My Dashboard
                </Link>
                {isStaff && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="text-center rounded-full border border-[#651B2D] px-3 py-2 text-xs font-semibold text-[#651B2D]"
                  >
                    Admin Panel
                  </Link>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="text-center rounded-full border border-[#C8A96B] px-4 py-2 text-sm font-semibold text-[#651B2D]"
              >
                Customer / Admin Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
