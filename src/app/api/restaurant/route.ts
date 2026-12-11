import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  menuItemMutationSchema,
  tableReservationSchema,
} from "@/lib/validation/schemas";
import {
  createTableReservation,
  listMenuCategories,
  listMenuItems,
} from "@/lib/services/catalog";
import { getCurrentUser, isAdminUser, isManagerUser } from "@/lib/auth/session";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  const isStaff = isAdminUser(user);
  const includeAll =
    new URL(req.url).searchParams.get("all") === "1" && isStaff;

  const [categories, items] = await Promise.all([
    listMenuCategories(),
    listMenuItems(includeAll),
  ]);

  let reservations: unknown[] = [];
  if (isStaff) {
    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient()!;
      const { data } = await admin
        .from("restaurant_table_reservations")
        .select("*")
        .order("reservation_date", { ascending: true });
      reservations = data ?? [];
    } else {
      const db = getSqliteDb();
      reservations = db
        .prepare(
          "SELECT * FROM restaurant_table_reservations ORDER BY reservation_date ASC"
        )
        .all();
    }
  }

  return NextResponse.json({ categories, items, reservations });
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (body.kind === "menu_item") {
    const user = await getCurrentUser();
    if (!user || !isManagerUser(user)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const parsed = menuItemMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid menu item" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (isSupabaseConfigured()) {
      const admin = createSupabaseAdminClient()!;
      if (d.id) {
        const { data, error } = await admin
          .from("restaurant_menu_items")
          .update({
            category_id: d.categoryId,
            name: d.name,
            description: d.description || null,
            price_inr: d.priceInr ?? null,
            price_label: d.priceLabel,
            dietary_type: d.dietaryType,
            image_url: d.imageUrl || null,
            is_signature: d.isSignature,
            is_available: d.isAvailable,
          })
          .eq("id", d.id)
          .select("*")
          .single();
        if (error) return NextResponse.json({ error: error.message }, { status: 400 });
        return NextResponse.json({ item: data });
      }
      const { data, error } = await admin
        .from("restaurant_menu_items")
        .insert({
          category_id: d.categoryId,
          name: d.name,
          description: d.description || null,
          price_inr: d.priceInr ?? null,
          price_label: d.priceLabel,
          dietary_type: d.dietaryType,
          image_url: d.imageUrl || null,
          is_signature: d.isSignature,
          is_available: d.isAvailable,
        })
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ item: data }, { status: 201 });
    }

    const db = getSqliteDb();
    if (d.id) {
      db.prepare(
        `UPDATE restaurant_menu_items
         SET category_id = ?, name = ?, description = ?, price_inr = ?, price_label = ?,
             dietary_type = ?, image_url = ?, is_signature = ?, is_available = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        d.categoryId,
        d.name,
        d.description || null,
        d.priceInr ?? null,
        d.priceLabel,
        d.dietaryType,
        d.imageUrl || null,
        d.isSignature ? 1 : 0,
        d.isAvailable ? 1 : 0,
        d.id
      );
      return NextResponse.json({
        item: db.prepare("SELECT * FROM restaurant_menu_items WHERE id = ?").get(d.id),
      });
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO restaurant_menu_items
       (id, category_id, name, description, price_inr, price_label, dietary_type, image_url, is_signature, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      d.categoryId,
      d.name,
      d.description || null,
      d.priceInr ?? null,
      d.priceLabel,
      d.dietaryType,
      d.imageUrl || null,
      d.isSignature ? 1 : 0,
      d.isAvailable ? 1 : 0
    );
    return NextResponse.json(
      { item: db.prepare("SELECT * FROM restaurant_menu_items WHERE id = ?").get(id) },
      { status: 201 }
    );
  }

  // Public table reservation
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`table:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const parsed = tableReservationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid reservation request" },
      { status: 400 }
    );
  }
  const reservation = await createTableReservation(parsed.data);
  return NextResponse.json({ reservation }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin.from("restaurant_menu_items").delete().eq("id", id);
    return NextResponse.json({ ok: true });
  }
  const db = getSqliteDb();
  db.prepare("DELETE FROM restaurant_menu_items WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
