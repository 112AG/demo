import { NextRequest, NextResponse } from "next/server";
import {
  checkVenueDateAvailability,
  getMonthCalendarSummary,
} from "@/lib/services/bookings";
import { listVenues } from "@/lib/services/catalog";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const venueId = searchParams.get("venueId") || undefined;
    const date = searchParams.get("date");
    const month = searchParams.get("month");

    if (month) {
      const days = await getMonthCalendarSummary(month, venueId);
      return NextResponse.json({ month, venueId, days });
    }

    if (date) {
      let targetVenueId = venueId;
      if (!targetVenueId) {
        const venues = await listVenues(false);
        targetVenueId = venues[0]?.id;
      }
      if (!targetVenueId) {
        return NextResponse.json({ error: "No venues found" }, { status: 404 });
      }
      const slots = await checkVenueDateAvailability(targetVenueId, date);
      return NextResponse.json({ venueId: targetVenueId, date, slots });
    }

    return NextResponse.json(
      { error: "Provide either ?date=YYYY-MM-DD or ?month=YYYY-MM" },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Availability check failed" },
      { status: 500 }
    );
  }
}
