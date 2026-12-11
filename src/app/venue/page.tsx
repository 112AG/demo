import Link from "next/link";
import { listVenues } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Venue Spaces",
  description: "Explore the banquet hall, courtyard, and mandap spaces at Rajpoot Lawn.",
};

export default async function VenuePage() {
  const venues = await listVenues(false);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-14">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Architectural Elegance
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          Venue Spaces at Rajpoot Lawn
        </h1>
        <p className="mt-3 text-sm text-[#252525]/75">
          Every zone can be reserved individually or as a full-venue experience.
          Guest capacity and custom pricing are configurable by our management
          team.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        {venues.map((v) => (
          <div key={v.id} className="luxury-card rounded-2xl overflow-hidden flex flex-col">
            <img
              src={v.image_url || "/images/banquet-hall.jpg"}
              alt={v.name}
              className="h-72 w-full object-cover"
            />
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
                  {v.name}
                </h2>
                {v.tagline && (
                  <p className="mt-1 text-xs font-semibold text-[#C8A96B] uppercase tracking-wider">
                    {v.tagline}
                  </p>
                )}
                <p className="mt-3 text-sm text-[#252525]/80 leading-relaxed">
                  {v.description}
                </p>
              </div>
              <div className="pt-4 border-t border-[#C8A96B]/20 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#252525]/70">
                  <span>
                    Capacity:{" "}
                    <strong>
                      {v.max_capacity
                        ? `${v.min_capacity ?? 50}–${v.max_capacity} Guests`
                        : "Configurable on Quotation"}
                    </strong>
                  </span>
                </div>
                <Link
                  href="/book"
                  className="rounded-full bg-[#651B2D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4B1220]"
                >
                  Check Availability
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
