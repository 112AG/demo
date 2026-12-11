import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashPassword } from "@/lib/security/crypto";
import { isAdminUser, isManagerUser, userHasAnyRole } from "@/lib/auth/session";
import type { AuthSessionUser, UserRole } from "@/types/domain";

export async function getAdminOverviewMetrics(user: AuthSessionUser) {
  if (!isAdminUser(user)) {
    throw new Error("Unauthorized");
  }

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const [{ data: bookings }, { data: payments }] = await Promise.all([
      admin
        .from("bookings")
        .select("id, status, event_date, quoted_total_inr, total_paid_inr, created_at"),
      admin.from("payments").select("amount_inr, status, payment_type"),
    ]);

    const list = bookings ?? [];
    const today = new Date().toISOString().slice(0, 10);
    const totalRevenue = (payments ?? [])
      .filter((p) => p.status === "captured" && p.payment_type !== "refund")
      .reduce((s, p) => s + Number(p.amount_inr), 0);
    const pendingPayments = list
      .filter((b) => !["cancelled", "rejected"].includes(b.status) && b.quoted_total_inr)
      .reduce(
        (s, b) =>
          s + Math.max(0, Number(b.quoted_total_inr ?? 0) - Number(b.total_paid_inr ?? 0)),
        0
      );

    return {
      totalBookings: list.length,
      newInquiries: list.filter((b) => b.status === "inquiry").length,
      confirmedBookings: list.filter((b) => b.status === "confirmed").length,
      pendingBookings: list.filter((b) =>
        ["inquiry", "pending_review", "contacted", "quotation_sent", "awaiting_advance"].includes(
          b.status
        )
      ).length,
      cancelledBookings: list.filter((b) =>
        ["cancelled", "rejected"].includes(b.status)
      ).length,
      revenueCollectedInr: totalRevenue,
      pendingPaymentsInr: pendingPayments,
      upcomingEventsCount: list.filter(
        (b) => b.status === "confirmed" && b.event_date >= today
      ).length,
    };
  }

  const db = getSqliteDb();
  const bookings = db
    .prepare(
      "SELECT id, status, event_date, quoted_total_inr, total_paid_inr, created_at FROM bookings"
    )
    .all() as Array<{
    id: string;
    status: string;
    event_date: string;
    quoted_total_inr: number | null;
    total_paid_inr: number;
    created_at: string;
  }>;

  const payments = db
    .prepare("SELECT amount_inr, status, payment_type FROM payments")
    .all() as Array<{ amount_inr: number; status: string; payment_type: string }>;

  const today = new Date().toISOString().slice(0, 10);
  const totalRevenue = payments
    .filter((p) => p.status === "captured" && p.payment_type !== "refund")
    .reduce((s, p) => s + Number(p.amount_inr), 0);
  const pendingPayments = bookings
    .filter((b) => !["cancelled", "rejected"].includes(b.status) && b.quoted_total_inr)
    .reduce(
      (s, b) =>
        s + Math.max(0, Number(b.quoted_total_inr ?? 0) - Number(b.total_paid_inr ?? 0)),
      0
    );

  return {
    totalBookings: bookings.length,
    newInquiries: bookings.filter((b) => b.status === "inquiry").length,
    confirmedBookings: bookings.filter((b) => b.status === "confirmed").length,
    pendingBookings: bookings.filter((b) =>
      ["inquiry", "pending_review", "contacted", "quotation_sent", "awaiting_advance"].includes(
        b.status
      )
    ).length,
    cancelledBookings: bookings.filter((b) =>
      ["cancelled", "rejected"].includes(b.status)
    ).length,
    revenueCollectedInr: totalRevenue,
    pendingPaymentsInr: pendingPayments,
    upcomingEventsCount: bookings.filter(
      (b) => b.status === "confirmed" && b.event_date >= today
    ).length,
  };
}

export async function addBlockedDate(
  user: AuthSessionUser,
  input: {
    venueId: string;
    blockedDate: string;
    slotId?: string | null;
    reason: string;
  }
) {
  if (!isManagerUser(user)) throw new Error("Unauthorized");

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from("blocked_dates")
      .insert({
        venue_id: input.venueId,
        blocked_date: input.blockedDate,
        slot_id: input.slotId || null,
        reason: input.reason,
        created_by: user.id,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  db.prepare(
    "INSERT INTO blocked_dates (id, venue_id, blocked_date, slot_id, reason, created_by) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(
    id,
    input.venueId,
    input.blockedDate,
    input.slotId || null,
    input.reason,
    user.id
  );
  return db.prepare("SELECT * FROM blocked_dates WHERE id = ?").get(id);
}

export async function removeBlockedDate(user: AuthSessionUser, id: string) {
  if (!isManagerUser(user)) throw new Error("Unauthorized");
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin.from("blocked_dates").delete().eq("id", id);
    return;
  }
  const db = getSqliteDb();
  db.prepare("DELETE FROM blocked_dates WHERE id = ?").run(id);
}

export async function saveGalleryUpload(
  user: AuthSessionUser,
  input: {
    fileBuffer: Buffer;
    fileName: string;
    mimeType: string;
    title: string;
    caption?: string;
    categoryId?: string | null;
    sectionTag?: string | null;
  }
) {
  if (!isManagerUser(user)) throw new Error("Unauthorized");

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(input.mimeType)) {
    throw new Error("Only JPEG, PNG, and WebP images are permitted");
  }
  if (input.fileBuffer.byteLength > 5 * 1024 * 1024) {
    throw new Error("Image file size must be 5 MB or less");
  }

  const ext =
    input.mimeType === "image/png"
      ? "png"
      : input.mimeType === "image/webp"
      ? "webp"
      : "jpg";
  const safeName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

  let imageUrl: string;
  let storagePath: string;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    storagePath = `gallery/${safeName}`;
    const { error } = await admin.storage
      .from("rajpoot-media")
      .upload(storagePath, input.fileBuffer, {
        contentType: input.mimeType,
        upsert: false,
      });
    if (error) throw new Error(error.message);
    const { data: pub } = admin.storage
      .from("rajpoot-media")
      .getPublicUrl(storagePath);
    imageUrl = pub.publicUrl;

    const { data: row, error: dbErr } = await admin
      .from("gallery_images")
      .insert({
        category_id: input.categoryId || null,
        title: input.title,
        caption: input.caption || null,
        image_url: imageUrl,
        storage_path: storagePath,
        section_tag: input.sectionTag || null,
        uploaded_by: user.id,
      })
      .select("*")
      .single();
    if (dbErr) throw new Error(dbErr.message);
    return row;
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads", "gallery");
  fs.mkdirSync(uploadDir, { recursive: true });
  fs.writeFileSync(path.join(uploadDir, safeName), input.fileBuffer);
  imageUrl = `/uploads/gallery/${safeName}`;
  storagePath = `public/uploads/gallery/${safeName}`;

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO gallery_images (id, category_id, title, caption, image_url, storage_path, section_tag, uploaded_by, display_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 99)`
  ).run(
    id,
    input.categoryId || null,
    input.title,
    input.caption || null,
    imageUrl,
    storagePath,
    input.sectionTag || null,
    user.id
  );
  return db.prepare("SELECT * FROM gallery_images WHERE id = ?").get(id);
}

export async function listAllCustomersForAdmin(user: AuthSessionUser) {
  if (!isAdminUser(user)) throw new Error("Unauthorized");
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("customers")
      .select("*, bookings(id, booking_reference, event_date, status)")
      .order("created_at", { ascending: false });
    return data ?? [];
  }

  const db = getSqliteDb();
  const customers = db
    .prepare("SELECT * FROM customers ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;
  const bookings = db
    .prepare(
      "SELECT id, customer_id, booking_reference, event_date, status FROM bookings"
    )
    .all() as Array<Record<string, unknown>>;

  return customers.map((c) => ({
    ...c,
    bookings: bookings
      .filter((b) => b.customer_id === c.id)
      .map((b) => ({ ...b })),
  }));
}

export interface StaffMemberRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  created_at: string;
  roles: string[];
}

export async function listStaffAndRoles(
  user: AuthSessionUser
): Promise<StaffMemberRecord[]> {
  if (!userHasAnyRole(user, ["super_admin", "admin"])) {
    throw new Error("Unauthorized: super_admin or admin required");
  }

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("profiles")
      .select("id, full_name, email, phone, is_active, created_at, user_roles(role)")
      .order("created_at", { ascending: false });
    return (data ?? []).map((p) => ({
      id: String(p.id),
      full_name: String(p.full_name),
      email: String(p.email),
      phone: p.phone ? String(p.phone) : null,
      is_active: p.is_active !== false,
      created_at: String(p.created_at),
      roles: ((p.user_roles ?? []) as Array<{ role: string }>).map((r) => r.role),
    }));
  }

  const db = getSqliteDb();
  const profiles = db
    .prepare(
      "SELECT id, full_name, email, phone, is_active, created_at FROM profiles ORDER BY created_at DESC"
    )
    .all() as Array<Record<string, unknown>>;
  const roles = db
    .prepare("SELECT user_id, role FROM user_roles")
    .all() as Array<{ user_id: string; role: string }>;

  return profiles.map((p) => ({
    id: String(p.id),
    full_name: String(p.full_name),
    email: String(p.email),
    phone: p.phone ? String(p.phone) : null,
    is_active: p.is_active === 1,
    created_at: String(p.created_at),
    roles: roles.filter((r) => r.user_id === p.id).map((r) => r.role),
  }));
}

export async function assignStaffAccountOrRole(
  actor: AuthSessionUser,
  input: {
    fullName: string;
    email: string;
    phone?: string;
    password?: string;
    role: UserRole;
  }
) {
  if (!userHasAnyRole(actor, ["super_admin", "admin"])) {
    throw new Error("Unauthorized: only super_admin or admin can manage roles");
  }
  if (input.role === "super_admin" && !userHasAnyRole(actor, ["super_admin"])) {
    throw new Error("Only super_admin can assign super_admin role");
  }

  const email = input.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data: existing } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    let targetId = existing?.id;
    if (!targetId) {
      if (!input.password || input.password.length < 8) {
        throw new Error("Password (min 8 chars) required for new staff account");
      }
      const { data: created, error } = await admin.auth.admin.createUser({
        email,
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: input.fullName, phone: input.phone },
      });
      if (error || !created.user) throw new Error(error?.message ?? "Create failed");
      targetId = created.user.id;
    }

    await admin.from("user_roles").upsert(
      { user_id: targetId, role: input.role, assigned_by: actor.id },
      { onConflict: "user_id,role" }
    );
    return { userId: targetId, role: input.role };
  }

  const db = getSqliteDb();
  const existing = db
    .prepare("SELECT id FROM profiles WHERE lower(email) = ?")
    .get(email) as { id: string } | undefined;

  let targetId = existing?.id;
  db.exec("BEGIN IMMEDIATE");
  try {
    if (!targetId) {
      if (!input.password || input.password.length < 8) {
        throw new Error("Password (min 8 chars) required for new staff account");
      }
      targetId = crypto.randomUUID();
      db.prepare(
        "INSERT INTO profiles (id, full_name, email, phone, password_hash) VALUES (?, ?, ?, ?, ?)"
      ).run(
        targetId,
        input.fullName.trim(),
        email,
        input.phone || null,
        hashPassword(input.password)
      );
    }

    db.prepare(
      "INSERT OR IGNORE INTO user_roles (id, user_id, role, assigned_by) VALUES (?, ?, ?, ?)"
    ).run(crypto.randomUUID(), targetId, input.role, actor.id);

    db.prepare(
      "INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, 'ASSIGN_ROLE', 'user_roles', ?, ?)"
    ).run(
      crypto.randomUUID(),
      actor.id,
      actor.primaryRole,
      targetId,
      JSON.stringify({ email, role: input.role })
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  return { userId: targetId, role: input.role };
}

export async function removeStaffOrAdminRole(
  actor: AuthSessionUser,
  input: {
    userId: string;
    role: UserRole;
  }
) {
  if (!userHasAnyRole(actor, ["super_admin", "admin"])) {
    throw new Error("Unauthorized: only super_admin or admin can remove roles");
  }
  if (input.role === "super_admin" && !userHasAnyRole(actor, ["super_admin"])) {
    throw new Error("Only super_admin can remove a super_admin role");
  }
  if (
    input.userId === actor.id &&
    (input.role === "super_admin" || input.role === "admin")
  ) {
    throw new Error("Cannot remove your own admin access");
  }

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    if (input.role === "super_admin") {
      const { count } = await admin
        .from("user_roles")
        .select("id", { count: "exact", head: true })
        .eq("role", "super_admin");
      if ((count ?? 0) <= 1) {
        throw new Error("Cannot remove the last super_admin account");
      }
    }

    const { error } = await admin
      .from("user_roles")
      .delete()
      .eq("user_id", input.userId)
      .eq("role", input.role);
    if (error) throw new Error(error.message);

    // Ensure user still has at least customer role
    const { count: remaining } = await admin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("user_id", input.userId);
    if ((remaining ?? 0) === 0) {
      await admin
        .from("user_roles")
        .insert({ user_id: input.userId, role: "customer", assigned_by: actor.id });
    }
    return { ok: true };
  }

  const db = getSqliteDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    if (input.role === "super_admin") {
      const countRow = db
        .prepare("SELECT COUNT(*) as c FROM user_roles WHERE role = 'super_admin'")
        .get() as { c: number };
      if (countRow.c <= 1) {
        throw new Error("Cannot remove the last super_admin account");
      }
    }

    const res = db
      .prepare("DELETE FROM user_roles WHERE user_id = ? AND role = ?")
      .run(input.userId, input.role);
    if (res.changes === 0) {
      throw new Error("Role assignment not found");
    }

    const remaining = db
      .prepare("SELECT COUNT(*) as c FROM user_roles WHERE user_id = ?")
      .get(input.userId) as { c: number };
    if (remaining.c === 0) {
      db.prepare(
        "INSERT INTO user_roles (id, user_id, role, assigned_by) VALUES (?, ?, 'customer', ?)"
      ).run(crypto.randomUUID(), input.userId, actor.id);
    }

    db.prepare(
      "INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details) VALUES (?, ?, ?, 'REVOKE_ROLE', 'user_roles', ?, ?)"
    ).run(
      crypto.randomUUID(),
      actor.id,
      actor.primaryRole,
      input.userId,
      JSON.stringify({ removedRole: input.role })
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return { ok: true };
}

