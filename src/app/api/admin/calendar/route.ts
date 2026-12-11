import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdminUser, isManagerUser } from "@/lib/auth/session";
import { blockedDateSchema } from "@/lib/validation/schemas";
import { addBlockedDate, removeBlockedDate } from "@/lib/services/admin";
import { listBlockedDates } from "@/lib/services/bookings";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const venueId = new URL(req.url).searchParams.get("venueId") || undefined;
  const blockedDates = await listBlockedDates(venueId);
  return NextResponse.json({ blockedDates });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = blockedDateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid block date payload" },
        { status: 400 }
      );
    }
    const created = await addBlockedDate(user, parsed.data);
    return NextResponse.json({ blockedDate: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to block date" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await removeBlockedDate(user, id);
  return NextResponse.json({ ok: true });
}
