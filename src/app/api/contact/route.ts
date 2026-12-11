import { NextRequest, NextResponse } from "next/server";
import { contactMessageSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createContactMessage } from "@/lib/services/catalog";
import { getCurrentUser, isAdminUser } from "@/lib/auth/session";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false });
    return NextResponse.json({ messages: data ?? [] });
  }
  const db = getSqliteDb();
  const messages = db
    .prepare("SELECT * FROM contact_messages ORDER BY created_at DESC")
    .all();
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`contact:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many messages. Please wait before trying again." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = contactMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message" },
        { status: 400 }
      );
    }
    const created = await createContactMessage(parsed.data);
    return NextResponse.json({ message: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit message" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = (await req.json()) as { id?: string; status?: string };
  if (!body.id || !body.status) {
    return NextResponse.json({ error: "id and status required" }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin
      .from("contact_messages")
      .update({ status: body.status })
      .eq("id", body.id);
    return NextResponse.json({ ok: true });
  }
  const db = getSqliteDb();
  db.prepare("UPDATE contact_messages SET status = ? WHERE id = ?").run(
    body.status,
    body.id
  );
  return NextResponse.json({ ok: true });
}
