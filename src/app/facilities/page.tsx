import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { listFacilities } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Facilities",
  description: "Explore climate control, chandeliers, wedding stage, mandap, and dining facilities at Rajpoot Lawn.",
};

export default async function FacilitiesPage() {
  const facilities = await listFacilities();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Guest Comfort & Infrastructure
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          Venue Facilities
        </h1>
        <p className="mt-3 text-sm text-[#252525]/75">
          Thoughtfully equipped indoor and courtyard amenities designed for
          smooth Indian weddings and family gatherings.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {facilities.map((f) => (
          <div key={f.id} className="luxury-card rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#651B2D]/10 text-[#651B2D]">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C8A96B]">
                {f.category}
              </span>
            </div>
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              {f.title}
            </h2>
            <p className="text-sm text-[#252525]/80 leading-relaxed">
              {f.description}
            </p>
          </div>
        ))}
      </div>

      <div className="text-center">
        <Link
          href="/book"
          className="inline-flex rounded-full bg-[#651B2D] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#4B1220]"
        >
          Plan Your Event With Us
        </Link>
      </div>
    </div>
  );
}
