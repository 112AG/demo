import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isManagerUser, userHasAnyRole } from "@/lib/auth/session";
import {
  getBookingRules,
  getBusinessProfile,
  getHomepageCms,
  listFaqs,
  listTestimonials,
  listVenues,
  updateBusinessSetting,
} from "@/lib/services/catalog";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const [profile, cms, rules, venues, faqs, testimonials] = await Promise.all([
    getBusinessProfile(),
    getHomepageCms(),
    getBookingRules(),
    listVenues(true),
    listFaqs(),
    listTestimonials(),
  ]);
  return NextResponse.json({ profile, cms, rules, venues, faqs, testimonials });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    type: string;
    payload: Record<string, unknown>;
  };

  if (body.type === "business_profile" || body.type === "booking_rules") {
    if (!userHasAnyRole(user, ["super_admin", "admin"])) {
      return NextResponse.json(
        { error: "Only super_admin or admin can modify settings" },
        { status: 403 }
      );
    }
    const group =
      body.type === "business_profile" ? "public_profile" : "booking_rules";
    await updateBusinessSetting(body.type, group, body.payload, user.id);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "homepage_cms") {
    await updateBusinessSetting("homepage_cms", "cms", body.payload, user.id);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "venue_update") {
    const p = body.payload;
    if (!p.id) return NextResponse.json({ error: "Venue id required" }, { status: 400 });
    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient()!;
      await admin
        .from("venues")
        .update({
          min_capacity: p.min_capacity ?? null,
          max_capacity: p.max_capacity ?? null,
          base_price_inr: p.base_price_inr ?? null,
          tagline: p.tagline ?? null,
          description: p.description,
        })
        .eq("id", p.id);
    } else {
      const db = getSqliteDb();
      db.prepare(
        `UPDATE venues
         SET min_capacity = ?, max_capacity = ?, base_price_inr = ?, tagline = ?, description = COALESCE(?, description)
         WHERE id = ?`
      ).run(
        p.min_capacity !== undefined && p.min_capacity !== "" ? Number(p.min_capacity) : null,
        p.max_capacity !== undefined && p.max_capacity !== "" ? Number(p.max_capacity) : null,
        p.base_price_inr !== undefined && p.base_price_inr !== "" ? Number(p.base_price_inr) : null,
        p.tagline ? String(p.tagline) : null,
        p.description ? String(p.description) : null,
        String(p.id)
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (body.type === "faq_create") {
    const p = body.payload;
    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient()!;
      await admin.from("faqs").insert({
        category: String(p.category || "general"),
        question: String(p.question),
        answer: String(p.answer),
      });
    } else {
      const db = getSqliteDb();
      db.prepare(
        "INSERT INTO faqs (id, category, question, answer) VALUES (?, ?, ?, ?)"
      ).run(
        crypto.randomUUID(),
        String(p.category || "general"),
        String(p.question),
        String(p.answer)
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (body.type === "testimonial_create") {
    const p = body.payload;
    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient()!;
      await admin.from("testimonials").insert({
        author_name: String(p.author_name),
        event_type: String(p.event_type),
        event_date_label: p.event_date_label ? String(p.event_date_label) : null,
        rating: Number(p.rating || 5),
        quote: String(p.quote),
        is_verified: true,
      });
    } else {
      const db = getSqliteDb();
      db.prepare(
        "INSERT INTO testimonials (id, author_name, event_type, event_date_label, rating, quote, is_verified) VALUES (?, ?, ?, ?, ?, ?, 1)"
      ).run(
        crypto.randomUUID(),
        String(p.author_name),
        String(p.event_type),
        p.event_date_label ? String(p.event_date_label) : null,
        Number(p.rating || 5),
        String(p.quote)
      );
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported CMS operation" }, { status: 400 });
}
