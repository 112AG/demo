import { NextRequest, NextResponse } from "next/server";
import { bookingInquirySchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createBookingInquiry,
  listBookingsForUser,
} from "@/lib/services/bookings";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const bookings = await listBookingsForUser(user, {
    status: searchParams.get("status") || undefined,
    search: searchParams.get("search") || undefined,
    venueId: searchParams.get("venueId") || undefined,
  });
  return NextResponse.json({ bookings });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`booking:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many booking submissions. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = bookingInquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid booking details" },
        { status: 400 }
      );
    }

    const user = await getCurrentUser();
    const booking = await createBookingInquiry(parsed.data, user);
    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Booking submission failed" },
      { status: 400 }
    );
  }
}
