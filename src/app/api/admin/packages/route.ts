import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdminUser, isManagerUser } from "@/lib/auth/session";
import { packageMutationSchema } from "@/lib/validation/schemas";
import { listPackages } from "@/lib/services/catalog";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const user = await getCurrentUser();
  const packages = await listPackages(isAdminUser(user));
  return NextResponse.json({ packages });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = packageMutationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid package" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const slug =
    d.slug ||
    d.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let pkgId = d.id;
    if (pkgId) {
      const { error } = await admin
        .from("packages")
        .update({
          name: d.name,
          slug,
          description: d.description,
          starting_price_inr: d.startingPriceInr ?? null,
          price_label: d.priceLabel,
          guest_range_label: d.guestRangeLabel ?? null,
          is_featured: d.isFeatured,
          is_active: d.isActive,
        })
        .eq("id", pkgId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      await admin.from("package_services").delete().eq("package_id", pkgId);
    } else {
      const { data, error } = await admin
        .from("packages")
        .insert({
          name: d.name,
          slug,
          description: d.description,
          starting_price_inr: d.startingPriceInr ?? null,
          price_label: d.priceLabel,
          guest_range_label: d.guestRangeLabel ?? null,
          is_featured: d.isFeatured,
          is_active: d.isActive,
        })
        .select("id")
        .single();
      if (error || !data)
        return NextResponse.json({ error: error?.message ?? "Insert failed" }, { status: 400 });
      pkgId = data.id;
    }

    if (d.services.length > 0) {
      await admin.from("package_services").insert(
        d.services.map((s, idx) => ({
          package_id: pkgId,
          service_name: s.serviceName,
          description: s.description || null,
          is_included: s.isIncluded,
          addon_price_inr: s.addonPriceInr ?? null,
          display_order: idx + 1,
        }))
      );
    }
    return NextResponse.json({ ok: true, id: pkgId });
  }

  const db = getSqliteDb();
  const pkgId = d.id || crypto.randomUUID();
  db.exec("BEGIN IMMEDIATE");
  try {
    if (d.id) {
      db.prepare(
        `UPDATE packages SET name = ?, slug = ?, description = ?, starting_price_inr = ?,
         price_label = ?, guest_range_label = ?, is_featured = ?, is_active = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        d.name,
        slug,
        d.description,
        d.startingPriceInr ?? null,
        d.priceLabel,
        d.guestRangeLabel ?? null,
        d.isFeatured ? 1 : 0,
        d.isActive ? 1 : 0,
        pkgId
      );
      db.prepare("DELETE FROM package_services WHERE package_id = ?").run(pkgId);
    } else {
      db.prepare(
        `INSERT INTO packages (id, name, slug, description, starting_price_inr, price_label, guest_range_label, is_featured, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        pkgId,
        d.name,
        slug,
        d.description,
        d.startingPriceInr ?? null,
        d.priceLabel,
        d.guestRangeLabel ?? null,
        d.isFeatured ? 1 : 0,
        d.isActive ? 1 : 0
      );
    }

    const insSvc = db.prepare(
      `INSERT INTO package_services (id, package_id, service_name, description, is_included, addon_price_inr, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    d.services.forEach((s, idx) => {
      insSvc.run(
        crypto.randomUUID(),
        pkgId,
        s.serviceName,
        s.description || null,
        s.isIncluded ? 1 : 0,
        s.addonPriceInr ?? null,
        idx + 1
      );
    });
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save package" },
      { status: 400 }
    );
  }
  return NextResponse.json({ ok: true, id: pkgId });
}
