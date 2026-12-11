import {
  getBusinessProfile,
  listEventTypes,
  listPackages,
  listVenues,
} from "@/lib/services/catalog";
import { getCurrentUser } from "@/lib/auth/session";
import { BookingEngineClient } from "@/components/booking/BookingEngineClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Check Availability & Book Your Event",
  description: "Check live venue availability and submit an event booking inquiry at Rajpoot Lawn.",
};

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; package?: string }>;
}) {
  const sp = await searchParams;
  const [venues, eventTypes, packages, user, profile] = await Promise.all([
    listVenues(false),
    listEventTypes(),
    listPackages(false),
    getCurrentUser(),
    getBusinessProfile(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Real-Time Date & Slot Checker
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          Book Your Event at Rajpoot Lawn
        </h1>
        <p className="mt-3 text-sm text-[#252525]/75">
          Check available dates and time slots across our banquet hall,
          courtyard, and mandap spaces, then submit your event enquiry.
        </p>
      </div>

      <BookingEngineClient
        venues={venues}
        eventTypes={eventTypes}
        packages={packages}
        user={user}
        preselectedEvent={sp.event}
        preselectedPackage={sp.package}
        whatsappNumber={profile.whatsapp_number || profile.primary_phone}
      />
    </div>
  );
}
