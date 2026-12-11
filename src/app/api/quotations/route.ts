import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isManagerUser } from "@/lib/auth/session";
import {
  createQuotationForBooking,
  listQuotationsForBooking,
} from "@/lib/services/bookings";
import { quotationCreateSchema } from "@/lib/validation/schemas";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const bookingId = new URL(req.url).searchParams.get("bookingId");
  if (!bookingId) {
    return NextResponse.json({ error: "bookingId required" }, { status: 400 });
  }
  const quotations = await listQuotationsForBooking(bookingId, user);
  return NextResponse.json({ quotations });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = quotationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid quotation input" },
        { status: 400 }
      );
    }

    const quotation = await createQuotationForBooking(user, parsed.data);
    return NextResponse.json({ quotation }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create quotation" },
      { status: 400 }
    );
  }
}
