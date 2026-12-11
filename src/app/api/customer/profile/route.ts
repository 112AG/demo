import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = (await req.json()) as {
    fullName?: string;
    phone?: string;
    city?: string;
    address?: string;
  };

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin
      .from("profiles")
      .update({
        ...(body.fullName ? { full_name: body.fullName } : {}),
        ...(body.phone !== undefined ? { phone: body.phone } : {}),
      })
      .eq("id", user.id);

    await admin
      .from("customers")
      .update({
        ...(body.fullName ? { full_name: body.fullName } : {}),
        ...(body.phone !== undefined ? { phone: body.phone } : {}),
        ...(body.city !== undefined ? { city: body.city } : {}),
        ...(body.address !== undefined ? { address: body.address } : {}),
      })
      .eq("user_id", user.id);

    return NextResponse.json({ ok: true });
  }

  const db = getSqliteDb();
  if (body.fullName || body.phone !== undefined) {
    db.prepare(
      "UPDATE profiles SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), updated_at = datetime('now') WHERE id = ?"
    ).run(body.fullName ?? null, body.phone ?? null, user.id);
  }
  db.prepare(
    "UPDATE customers SET full_name = COALESCE(?, full_name), phone = COALESCE(?, phone), city = COALESCE(?, city), address = COALESCE(?, address), updated_at = datetime('now') WHERE user_id = ?"
  ).run(
    body.fullName ?? null,
    body.phone ?? null,
    body.city ?? null,
    body.address ?? null,
    user.id
  );
  return NextResponse.json({ ok: true });
}
