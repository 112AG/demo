import { NextResponse } from "next/server";
import { getCurrentUser, isAdminUser } from "@/lib/auth/session";
import { listBookingsForUser } from "@/lib/services/bookings";

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const bookings = await listBookingsForUser(user);
  const headers = [
    "Reference",
    "Customer Name",
    "Phone",
    "Email",
    "Event Category",
    "Event Date",
    "Venue",
    "Slot",
    "Guests",
    "Status",
    "Quoted Total (INR)",
    "Total Paid (INR)",
    "Created At",
  ];
  const lines = [
    headers.map(csvEscape).join(","),
    ...bookings.map((b) =>
      [
        b.booking_reference,
        b.customer_name,
        b.customer_phone,
        b.customer_email,
        b.event_category,
        b.event_date,
        b.venue_name ?? b.venue_id,
        b.slot_label ?? b.slot_id,
        b.guest_count,
        b.status,
        b.quoted_total_inr ?? "",
        b.total_paid_inr,
        b.created_at,
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rajpoot-lawn-bookings.csv"`,
    },
  });
}
