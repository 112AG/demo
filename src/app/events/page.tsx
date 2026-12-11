import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { listEventTypes } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Events & Celebrations",
  description: "Weddings, receptions, engagements, birthdays, anniversaries, and corporate functions at Rajpoot Lawn.",
};

export default async function EventsPage() {
  const events = await listEventTypes();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Celebrate Every Milestone
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          Events Hosted at Rajpoot Lawn
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {events.map((ev) => (
          <div key={ev.id} className="luxury-card rounded-2xl overflow-hidden flex flex-col">
            <img
              src={ev.hero_image_url || "/images/banquet-hall.jpg"}
              alt={ev.name}
              className="h-56 w-full object-cover"
            />
            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
                  {ev.name}
                </h2>
                <p className="mt-2 text-sm text-[#252525]/80">{ev.description}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#C8A96B]/20">
                <Link
                  href={`/events/${ev.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#651B2D] hover:underline"
                >
                  View Event Details <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={`/book?event=${encodeURIComponent(ev.name)}`}
                  className="rounded-full bg-[#651B2D] px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Book Now
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
