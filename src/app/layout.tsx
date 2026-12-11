import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { getBusinessProfile } from "@/lib/services/catalog";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "Rajpoot Lawn | Luxury Wedding Venue & Banquet Hall",
    template: "%s | Rajpoot Lawn",
  },
  description:
    "Celebrate Your Special Moments at Rajpoot Lawn. Air-conditioned chandelier banquet hall, royal wedding stage, crimson floral mandap, and associated Rajpoot Dhaba hospitality.",
  keywords: [
    "Rajpoot Lawn",
    "Rajpoot Dhaba",
    "Wedding Venue",
    "Banquet Hall",
    "Reception Hall",
    "Engagement Venue",
  ],
  openGraph: {
    title: "Rajpoot Lawn | Luxury Wedding Venue & Banquet Hall",
    description:
      "Celebrate Your Special Moments at Rajpoot Lawn. Explore our banquet hall, mandap pavilion, event packages, and availability calendar.",
    type: "website",
    images: ["/images/hero-exterior.jpg"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [profile, user] = await Promise.all([
    getBusinessProfile().catch(() => null),
    getCurrentUser().catch(() => null),
  ]);

  return (
    <html lang="en">
      <body
        suppressHydrationWarning
        className="min-h-screen flex flex-col bg-[#FAF7F0] text-[#252525] antialiased"
      >
        <Navbar user={user} businessName={profile?.business_name || "Rajpoot Lawn"} />
        <main className="flex-1">{children}</main>
        <Footer profile={profile} />
      </body>
    </html>
  );
}
