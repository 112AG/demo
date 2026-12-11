import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isManagerUser } from "@/lib/auth/session";
import {
  getBookingByIdForActor,
  listQuotationsForBooking,
  requestBookingCancellation,
  updateBookingByAdmin,
} from "@/lib/services/bookings";
import { adminBookingUpdateSchema } from "@/lib/validation/schemas";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { id } = await context.params;
  const booking = await getBookingByIdForActor(id, user);
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const quotations = await listQuotationsForBooking(id, user);
  return NextResponse.json({ booking, quotations });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!isManagerUser(user)) {
    return NextResponse.json(
      { error: "Forbidden: admin or booking_manager role required" },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminBookingUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    const updated = await updateBookingByAdmin(id, user, parsed.data);
    return NextResponse.json({ booking: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Update failed";
    const status = msg.toLowerCase().includes("double-booking") || msg.toLowerCase().includes("conflict") || msg.toLowerCase().includes("blocked")
      ? 409
      : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = (await req.json()) as { action?: string; reason?: string };
    if (body.action === "request_cancellation") {
      await requestBookingCancellation(
        id,
        user,
        body.reason?.trim() || "Requested by customer"
      );
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Request failed" },
      { status: 400 }
    );
  }
}
