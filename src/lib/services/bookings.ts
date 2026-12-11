import crypto from "node:crypto";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isAdminUser, isManagerUser } from "@/lib/auth/session";
import { dispatchBookingNotifications } from "@/lib/services/notifications";
import { listAvailabilitySlots, listVenues } from "@/lib/services/catalog";
import type {
  AuthSessionUser,
  AvailabilitySlot,
  BlockedDate,
  Booking,
  BookingStatus,
  Quotation,
} from "@/types/domain";

export interface SlotAvailabilityResult {
  slot: AvailabilitySlot;
  available: boolean;
  reason: string | null;
}

export interface MonthCalendarDay {
  date: string;
  confirmedCount: number;
  pendingCount: number;
  blockedCount: number;
  availableSlotsCount: number;
  totalSlotsCount: number;
  status: "available" | "partial" | "unavailable" | "blocked";
}

function generateBookingRef(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `RL-${year}-${suffix}`;
}

function generateQuotationNum(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `QT-${year}-${suffix}`;
}

export async function checkVenueDateAvailability(
  venueId: string,
  eventDate: string
): Promise<SlotAvailabilityResult[]> {
  const slots = await listAvailabilitySlots(false);

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const [{ data: blocked }, { data: confirmed }] = await Promise.all([
      admin
        .from("blocked_dates")
        .select("slot_id, reason")
        .eq("venue_id", venueId)
        .eq("blocked_date", eventDate),
      admin
        .from("bookings")
        .select("slot_id, availability_slots(is_full_day)")
        .eq("venue_id", venueId)
        .eq("event_date", eventDate)
        .eq("status", "confirmed"),
    ]);

    const blockedFullDay = (blocked ?? []).find((b) => b.slot_id === null);
    const confirmedAny = (confirmed ?? []).length > 0;
    const confirmedFullDay = (confirmed ?? []).some((c) => {
      const s = c.availability_slots as { is_full_day?: boolean } | null;
      return Boolean(s?.is_full_day);
    });

    return slots.map((slot) => {
      if (blockedFullDay) {
        return {
          slot,
          available: false,
          reason: blockedFullDay.reason || "Date blocked by venue administration",
        };
      }
      const blockedSlot = (blocked ?? []).find((b) => b.slot_id === slot.id);
      if (blockedSlot) {
        return {
          slot,
          available: false,
          reason: blockedSlot.reason || "Slot blocked by venue administration",
        };
      }
      if (confirmedFullDay) {
        return {
          slot,
          available: false,
          reason: "Full-day confirmed event already reserved",
        };
      }
      if (slot.is_full_day && confirmedAny) {
        return {
          slot,
          available: false,
          reason: "Part of this date is already reserved",
        };
      }
      if ((confirmed ?? []).some((c) => c.slot_id === slot.id)) {
        return {
          slot,
          available: false,
          reason: "Slot already reserved by a confirmed booking",
        };
      }
      return { slot, available: true, reason: null };
    });
  }

  const db = getSqliteDb();
  const blocked = db
    .prepare(
      "SELECT slot_id, reason FROM blocked_dates WHERE venue_id = ? AND blocked_date = ?"
    )
    .all(venueId, eventDate) as Array<{ slot_id: string | null; reason: string }>;

  const confirmed = db
    .prepare(
      `SELECT b.slot_id, s.is_full_day
       FROM bookings b
       JOIN availability_slots s ON s.id = b.slot_id
       WHERE b.venue_id = ? AND b.event_date = ? AND b.status = 'confirmed'`
    )
    .all(venueId, eventDate) as Array<{ slot_id: string; is_full_day: number }>;

  const blockedFullDay = blocked.find((b) => b.slot_id === null);
  const confirmedAny = confirmed.length > 0;
  const confirmedFullDay = confirmed.some((c) => c.is_full_day === 1);

  return slots.map((slot) => {
    if (blockedFullDay) {
      return {
        slot,
        available: false,
        reason: blockedFullDay.reason || "Date blocked by venue administration",
      };
    }
    const blockedSlot = blocked.find((b) => b.slot_id === slot.id);
    if (blockedSlot) {
      return {
        slot,
        available: false,
        reason: blockedSlot.reason || "Slot blocked by venue administration",
      };
    }
    if (confirmedFullDay) {
      return {
        slot,
        available: false,
        reason: "Full-day confirmed event already reserved",
      };
    }
    if (slot.is_full_day && confirmedAny) {
      return {
        slot,
        available: false,
        reason: "Part of this date is already reserved",
      };
    }
    if (confirmed.some((c) => c.slot_id === slot.id)) {
      return {
        slot,
        available: false,
        reason: "Slot already reserved by a confirmed booking",
      };
    }
    return { slot, available: true, reason: null };
  });
}

export async function getMonthCalendarSummary(
  yearMonth: string,
  venueId?: string
): Promise<MonthCalendarDay[]> {
  const [yStr, mStr] = yearMonth.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month || month < 1 || month > 12) return [];

  const daysInMonth = new Date(year, month, 0).getDate();
  const startDate = `${yearMonth}-01`;
  const endDate = `${yearMonth}-${String(daysInMonth).padStart(2, "0")}`;

  const venues = await listVenues(false);
  const targetVenueId = venueId || venues[0]?.id;
  if (!targetVenueId) return [];

  const slots = await listAvailabilitySlots(false);
  const totalSlots = slots.length;

  let confirmedRows: Array<{
    event_date: string;
    slot_id: string;
    is_full_day: boolean;
  }> = [];
  let pendingRows: Array<{ event_date: string }> = [];
  let blockedRows: Array<{ blocked_date: string; slot_id: string | null }> = [];

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const [{ data: bks }, { data: blks }] = await Promise.all([
      admin
        .from("bookings")
        .select("event_date, slot_id, status, availability_slots(is_full_day)")
        .eq("venue_id", targetVenueId)
        .gte("event_date", startDate)
        .lte("event_date", endDate)
        .not("status", "in", "(cancelled,rejected)"),
      admin
        .from("blocked_dates")
        .select("blocked_date, slot_id")
        .eq("venue_id", targetVenueId)
        .gte("blocked_date", startDate)
        .lte("blocked_date", endDate),
    ]);

    confirmedRows = (bks ?? [])
      .filter((b) => b.status === "confirmed")
      .map((b) => ({
        event_date: String(b.event_date),
        slot_id: String(b.slot_id),
        is_full_day: Boolean(
          (b.availability_slots as { is_full_day?: boolean } | null)?.is_full_day
        ),
      }));
    pendingRows = (bks ?? [])
      .filter((b) => b.status !== "confirmed" && b.status !== "completed")
      .map((b) => ({ event_date: String(b.event_date) }));
    blockedRows = (blks ?? []).map((x) => ({
      blocked_date: String(x.blocked_date),
      slot_id: x.slot_id ? String(x.slot_id) : null,
    }));
  } else {
    const db = getSqliteDb();
    const bks = db
      .prepare(
        `SELECT b.event_date, b.slot_id, b.status, s.is_full_day
         FROM bookings b
         JOIN availability_slots s ON s.id = b.slot_id
         WHERE b.venue_id = ? AND b.event_date >= ? AND b.event_date <= ?
           AND b.status NOT IN ('cancelled', 'rejected')`
      )
      .all(targetVenueId, startDate, endDate) as Array<{
      event_date: string;
      slot_id: string;
      status: string;
      is_full_day: number;
    }>;

    confirmedRows = bks
      .filter((b) => b.status === "confirmed")
      .map((b) => ({
        event_date: b.event_date,
        slot_id: b.slot_id,
        is_full_day: b.is_full_day === 1,
      }));
    pendingRows = bks
      .filter((b) => b.status !== "confirmed" && b.status !== "completed")
      .map((b) => ({ event_date: b.event_date }));

    blockedRows = db
      .prepare(
        "SELECT blocked_date, slot_id FROM blocked_dates WHERE venue_id = ? AND blocked_date >= ? AND blocked_date <= ?"
      )
      .all(targetVenueId, startDate, endDate) as Array<{
      blocked_date: string;
      slot_id: string | null;
    }>;
  }

  const days: MonthCalendarDay[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${yearMonth}-${String(d).padStart(2, "0")}`;
    const dayBlocked = blockedRows.filter((b) => b.blocked_date === dateStr);
    const dayConfirmed = confirmedRows.filter((c) => c.event_date === dateStr);
    const dayPending = pendingRows.filter((p) => p.event_date === dateStr);

    const isFullDayBlocked = dayBlocked.some((b) => b.slot_id === null);
    const isFullDayConfirmed = dayConfirmed.some((c) => c.is_full_day);

    let availableCount = 0;
    if (!isFullDayBlocked && !isFullDayConfirmed) {
      availableCount = slots.filter((slot) => {
        if (dayBlocked.some((b) => b.slot_id === slot.id)) return false;
        if (slot.is_full_day && dayConfirmed.length > 0) return false;
        if (dayConfirmed.some((c) => c.slot_id === slot.id)) return false;
        return true;
      }).length;
    }

    let status: MonthCalendarDay["status"] = "available";
    if (isFullDayBlocked) status = "blocked";
    else if (availableCount === 0) status = "unavailable";
    else if (availableCount < totalSlots) status = "partial";

    days.push({
      date: dateStr,
      confirmedCount: dayConfirmed.length,
      pendingCount: dayPending.length,
      blockedCount: dayBlocked.length,
      availableSlotsCount: availableCount,
      totalSlotsCount: totalSlots,
      status,
    });
  }

  return days;
}

export async function createBookingInquiry(
  input: {
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    eventCategory: string;
    eventDate: string;
    alternativeDate?: string;
    guestCount: number;
    slotId: string;
    venueId: string;
    packageId?: string;
    decorationRequirements?: string;
    cateringRequirements?: string;
    additionalServices?: string[];
    specialInstructions?: string;
  },
  sessionUser: AuthSessionUser | null
): Promise<Booking> {
  // Verify slot & venue exist and check current availability
  const slotResults = await checkVenueDateAvailability(
    input.venueId,
    input.eventDate
  );
  const chosenSlot = slotResults.find((r) => r.slot.id === input.slotId);
  if (!chosenSlot) {
    throw new Error("Selected time slot is invalid");
  }
  if (!chosenSlot.available) {
    throw new Error(
      chosenSlot.reason ||
        "Selected venue, date, and slot is not available for booking"
    );
  }

  const bookingRef = generateBookingRef();
  const email = input.customerEmail.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let customerId: string;

    if (sessionUser) {
      const { data: existingCust } = await admin
        .from("customers")
        .select("id")
        .eq("user_id", sessionUser.id)
        .maybeSingle();
      if (existingCust) {
        customerId = existingCust.id;
      } else {
        const { data: createdCust, error: cErr } = await admin
          .from("customers")
          .insert({
            user_id: sessionUser.id,
            full_name: input.customerName,
            email,
            phone: input.customerPhone,
          })
          .select("id")
          .single();
        if (cErr || !createdCust) throw new Error(cErr?.message ?? "Customer error");
        customerId = createdCust.id;
      }
    } else {
      const { data: existingEmailCust } = await admin
        .from("customers")
        .select("id")
        .eq("email", email)
        .maybeSingle();
      if (existingEmailCust) {
        customerId = existingEmailCust.id;
      } else {
        const { data: createdCust, error: cErr } = await admin
          .from("customers")
          .insert({
            full_name: input.customerName,
            email,
            phone: input.customerPhone,
          })
          .select("id")
          .single();
        if (cErr || !createdCust) throw new Error(cErr?.message ?? "Customer error");
        customerId = createdCust.id;
      }
    }

    const { data: booking, error: bErr } = await admin
      .from("bookings")
      .insert({
        booking_reference: bookingRef,
        customer_id: customerId,
        user_id: sessionUser?.id ?? null,
        venue_id: input.venueId,
        package_id: input.packageId || null,
        slot_id: input.slotId,
        customer_name: input.customerName,
        customer_phone: input.customerPhone,
        customer_email: email,
        event_category: input.eventCategory,
        event_date: input.eventDate,
        alternative_date: input.alternativeDate || null,
        guest_count: input.guestCount,
        decoration_requirements: input.decorationRequirements || null,
        catering_requirements: input.cateringRequirements || null,
        special_instructions: input.specialInstructions || null,
        status: "inquiry",
      })
      .select("*")
      .single();

    if (bErr || !booking) throw new Error(bErr?.message ?? "Booking error");

    if (input.additionalServices && input.additionalServices.length > 0) {
      await admin.from("booking_services").insert(
        input.additionalServices.map((svc) => ({
          booking_id: booking.id,
          service_name: svc,
          service_category: "addon",
        }))
      );
    }

    await admin.from("booking_status_history").insert({
      booking_id: booking.id,
      previous_status: null,
      new_status: "inquiry",
      changed_by: sessionUser?.id ?? null,
      change_reason: "Initial online event inquiry submitted",
      is_internal: false,
    });

    await dispatchBookingNotifications({
      bookingId: booking.id,
      bookingReference: bookingRef,
      eventType: "new_inquiry",
      customerName: input.customerName,
      customerEmail: email,
      customerPhone: input.customerPhone,
      eventDate: input.eventDate,
      summaryText: `We have received your ${input.eventCategory} enquiry for ${input.guestCount} guests. Our hospitality team will review availability and share a tailored quotation shortly.`,
    });

    return booking as Booking;
  }

  const db = getSqliteDb();
  const bookingId = crypto.randomUUID();
  let customerId: string;

  db.exec("BEGIN IMMEDIATE");
  try {
    let existingCust: { id: string } | undefined;
    if (sessionUser) {
      existingCust = db
        .prepare("SELECT id FROM customers WHERE user_id = ? LIMIT 1")
        .get(sessionUser.id) as { id: string } | undefined;
    }
    if (!existingCust) {
      existingCust = db
        .prepare("SELECT id FROM customers WHERE lower(email) = ? LIMIT 1")
        .get(email) as { id: string } | undefined;
    }

    if (existingCust) {
      customerId = existingCust.id;
      if (sessionUser) {
        db.prepare(
          "UPDATE customers SET user_id = COALESCE(user_id, ?), full_name = ?, phone = ? WHERE id = ?"
        ).run(
          sessionUser.id,
          input.customerName,
          input.customerPhone,
          customerId
        );
      }
    } else {
      customerId = crypto.randomUUID();
      db.prepare(
        "INSERT INTO customers (id, user_id, full_name, email, phone) VALUES (?, ?, ?, ?, ?)"
      ).run(
        customerId,
        sessionUser?.id ?? null,
        input.customerName,
        email,
        input.customerPhone
      );
    }

    db.prepare(
      `INSERT INTO bookings (
        id, booking_reference, customer_id, user_id, venue_id, package_id, slot_id,
        customer_name, customer_phone, customer_email, event_category, event_date,
        alternative_date, guest_count, decoration_requirements, catering_requirements,
        special_instructions, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'inquiry')`
    ).run(
      bookingId,
      bookingRef,
      customerId,
      sessionUser?.id ?? null,
      input.venueId,
      input.packageId || null,
      input.slotId,
      input.customerName,
      input.customerPhone,
      email,
      input.eventCategory,
      input.eventDate,
      input.alternativeDate || null,
      input.guestCount,
      input.decorationRequirements || null,
      input.cateringRequirements || null,
      input.specialInstructions || null
    );

    if (input.additionalServices && input.additionalServices.length > 0) {
      const insSvc = db.prepare(
        "INSERT INTO booking_services (id, booking_id, service_name, service_category) VALUES (?, ?, ?, 'addon')"
      );
      for (const svc of input.additionalServices) {
        insSvc.run(crypto.randomUUID(), bookingId, svc);
      }
    }

    db.prepare(
      `INSERT INTO booking_status_history (id, booking_id, previous_status, new_status, changed_by, change_reason, is_internal)
       VALUES (?, ?, NULL, 'inquiry', ?, 'Initial online event inquiry submitted', 0)`
    ).run(crypto.randomUUID(), bookingId, sessionUser?.id ?? null);

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, 'CREATE_INQUIRY', 'bookings', ?, ?)`
    ).run(
      crypto.randomUUID(),
      sessionUser?.id ?? null,
      sessionUser?.primaryRole ?? "public",
      bookingId,
      JSON.stringify({ bookingRef, eventDate: input.eventDate })
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const created = await getBookingByIdForActor(bookingId, sessionUser, true);

  await dispatchBookingNotifications({
    bookingId,
    bookingReference: bookingRef,
    eventType: "new_inquiry",
    customerName: input.customerName,
    customerEmail: email,
    customerPhone: input.customerPhone,
    eventDate: input.eventDate,
    summaryText: `We have received your ${input.eventCategory} enquiry for ${input.guestCount} guests. Our hospitality team will review availability and share a tailored quotation shortly.`,
  });

  return created!;
}

export async function confirmBookingAtomic(
  bookingId: string,
  adminUser: AuthSessionUser,
  reason = "Confirmed by administration after availability verification"
): Promise<Booking> {
  if (!isManagerUser(adminUser)) {
    throw new Error(
      "Unauthorized: only super_admin, admin, or booking_manager can confirm bookings"
    );
  }

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin.rpc("confirm_booking_atomic", {
      _booking_id: bookingId,
      _admin_id: adminUser.id,
      _reason: reason,
    });
    if (error || !data) {
      throw new Error(error?.message ?? "Failed to confirm booking");
    }

    const booking = data as Booking;
    await dispatchBookingNotifications({
      bookingId: booking.id,
      bookingReference: booking.booking_reference,
      eventType: "booking_confirmed",
      customerName: booking.customer_name,
      customerEmail: booking.customer_email,
      customerPhone: booking.customer_phone,
      eventDate: booking.event_date,
      summaryText: `Your event booking at Rajpoot Lawn is now officially CONFIRMED.`,
    });
    return booking;
  }

  const db = getSqliteDb();
  let confirmedBooking: Booking | null = null;

  db.exec("BEGIN IMMEDIATE");
  try {
    const booking = db
      .prepare("SELECT * FROM bookings WHERE id = ?")
      .get(bookingId) as Record<string, unknown> | undefined;

    if (!booking) {
      throw new Error("Booking not found");
    }

    const currentStatus = String(booking.status);
    if (currentStatus === "confirmed") {
      db.exec("COMMIT");
      return (await getBookingByIdForActor(bookingId, adminUser))!;
    }
    if (["cancelled", "rejected", "completed"].includes(currentStatus)) {
      throw new Error(`Cannot confirm a booking in status: ${currentStatus}`);
    }

    const venueId = String(booking.venue_id);
    const eventDate = String(booking.event_date);
    const slotId = String(booking.slot_id);

    const blocked = db
      .prepare(
        "SELECT id, reason FROM blocked_dates WHERE venue_id = ? AND blocked_date = ? AND (slot_id IS NULL OR slot_id = ?)"
      )
      .get(venueId, eventDate, slotId) as
      | { id: string; reason: string }
      | undefined;

    if (blocked) {
      throw new Error(
        `Slot blocked: ${blocked.reason || "Date is blocked on the calendar"}`
      );
    }

    const reqSlot = db
      .prepare("SELECT is_full_day FROM availability_slots WHERE id = ?")
      .get(slotId) as { is_full_day: number } | undefined;

    const conflict = db
      .prepare(
        `SELECT b.id, b.booking_reference
         FROM bookings b
         JOIN availability_slots s ON s.id = b.slot_id
         WHERE b.id <> ?
           AND b.venue_id = ?
           AND b.event_date = ?
           AND b.status = 'confirmed'
           AND (b.slot_id = ? OR s.is_full_day = 1 OR ? = 1)
         LIMIT 1`
      )
      .get(
        bookingId,
        venueId,
        eventDate,
        slotId,
        reqSlot?.is_full_day ?? 0
      ) as { id: string; booking_reference: string } | undefined;

    if (conflict) {
      throw new Error(
        `Double-booking prevented: venue/date/slot already reserved by confirmed booking ${conflict.booking_reference}`
      );
    }

    const nowIso = new Date().toISOString();
    db.prepare(
      `UPDATE bookings
       SET status = 'confirmed', confirmed_at = ?, confirmed_by = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nowIso, adminUser.id, bookingId);

    db.prepare(
      `INSERT INTO booking_status_history (id, booking_id, previous_status, new_status, changed_by, change_reason, is_internal)
       VALUES (?, ?, ?, 'confirmed', ?, ?, 0)`
    ).run(crypto.randomUUID(), bookingId, currentStatus, adminUser.id, reason);

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, 'CONFIRM_BOOKING', 'bookings', ?, ?)`
    ).run(
      crypto.randomUUID(),
      adminUser.id,
      adminUser.primaryRole,
      bookingId,
      JSON.stringify({ previousStatus: currentStatus, reason })
    );

    db.exec("COMMIT");
    confirmedBooking = await getBookingByIdForActor(bookingId, adminUser);
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  if (confirmedBooking) {
    await dispatchBookingNotifications({
      bookingId: confirmedBooking.id,
      bookingReference: confirmedBooking.booking_reference,
      eventType: "booking_confirmed",
      customerName: confirmedBooking.customer_name,
      customerEmail: confirmedBooking.customer_email,
      customerPhone: confirmedBooking.customer_phone,
      eventDate: confirmedBooking.event_date,
      summaryText: `Your event booking at Rajpoot Lawn is now officially CONFIRMED.`,
    });
  }

  return confirmedBooking!;
}

export async function updateBookingByAdmin(
  bookingId: string,
  adminUser: AuthSessionUser,
  patch: {
    status?: BookingStatus;
    venueId?: string;
    slotId?: string;
    eventDate?: string;
    internalAdminNotes?: string;
    changeReason?: string;
  }
): Promise<Booking> {
  if (!isManagerUser(adminUser)) {
    throw new Error("Unauthorized: admin or booking manager role required");
  }

  if (patch.status === "confirmed") {
    return confirmBookingAtomic(
      bookingId,
      adminUser,
      patch.changeReason || "Confirmed by administration"
    );
  }

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data: existing } = await admin
      .from("bookings")
      .select("*")
      .eq("id", bookingId)
      .single();
    if (!existing) throw new Error("Booking not found");

    const updates: Record<string, unknown> = {};
    if (patch.status) updates.status = patch.status;
    if (patch.venueId) updates.venue_id = patch.venueId;
    if (patch.slotId) updates.slot_id = patch.slotId;
    if (patch.eventDate) updates.event_date = patch.eventDate;
    if (patch.internalAdminNotes !== undefined)
      updates.internal_admin_notes = patch.internalAdminNotes;

    const { data: updated, error } = await admin
      .from("bookings")
      .update(updates)
      .eq("id", bookingId)
      .select("*")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "Update failed");

    if (patch.status && patch.status !== existing.status) {
      await admin.from("booking_status_history").insert({
        booking_id: bookingId,
        previous_status: existing.status,
        new_status: patch.status,
        changed_by: adminUser.id,
        change_reason: patch.changeReason || "Updated by administration",
        is_internal: false,
      });
    }

    if (patch.status === "cancelled") {
      await dispatchBookingNotifications({
        bookingId: updated.id,
        bookingReference: updated.booking_reference,
        eventType: "booking_cancelled",
        customerName: updated.customer_name,
        customerEmail: updated.customer_email,
        customerPhone: updated.customer_phone,
        eventDate: updated.event_date,
        summaryText: `Your booking status has been updated to Cancelled.`,
      });
    }

    return updated as Booking;
  }

  const db = getSqliteDb();
  const existing = db
    .prepare("SELECT * FROM bookings WHERE id = ?")
    .get(bookingId) as Record<string, unknown> | undefined;
  if (!existing) throw new Error("Booking not found");

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `UPDATE bookings
       SET status = COALESCE(?, status),
           venue_id = COALESCE(?, venue_id),
           slot_id = COALESCE(?, slot_id),
           event_date = COALESCE(?, event_date),
           internal_admin_notes = COALESCE(?, internal_admin_notes),
           updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      patch.status ?? null,
      patch.venueId ?? null,
      patch.slotId ?? null,
      patch.eventDate ?? null,
      patch.internalAdminNotes !== undefined ? patch.internalAdminNotes : null,
      bookingId
    );

    if (patch.status && patch.status !== String(existing.status)) {
      db.prepare(
        `INSERT INTO booking_status_history (id, booking_id, previous_status, new_status, changed_by, change_reason, is_internal)
         VALUES (?, ?, ?, ?, ?, ?, 0)`
      ).run(
        crypto.randomUUID(),
        bookingId,
        String(existing.status),
        patch.status,
        adminUser.id,
        patch.changeReason || "Updated by administration"
      );
    }

    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details)
       VALUES (?, ?, ?, 'UPDATE_BOOKING', 'bookings', ?, ?)`
    ).run(
      crypto.randomUUID(),
      adminUser.id,
      adminUser.primaryRole,
      bookingId,
      JSON.stringify(patch)
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const updated = (await getBookingByIdForActor(bookingId, adminUser))!;
  if (patch.status === "cancelled") {
    await dispatchBookingNotifications({
      bookingId: updated.id,
      bookingReference: updated.booking_reference,
      eventType: "booking_cancelled",
      customerName: updated.customer_name,
      customerEmail: updated.customer_email,
      customerPhone: updated.customer_phone,
      eventDate: updated.event_date,
      summaryText: `Your booking status has been updated to Cancelled.`,
    });
  }
  return updated;
}

export async function listBookingsForUser(
  user: AuthSessionUser,
  filters?: { status?: string; search?: string; venueId?: string }
): Promise<Booking[]> {
  const isStaff = isAdminUser(user);

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let q = admin
      .from("bookings")
      .select("*, venues(name), availability_slots(label)")
      .order("created_at", { ascending: false });

    if (!isStaff) {
      q = q.eq("user_id", user.id);
    }
    if (filters?.status && filters.status !== "all") {
      q = q.eq("status", filters.status);
    }
    if (filters?.venueId && filters.venueId !== "all") {
      q = q.eq("venue_id", filters.venueId);
    }

    const { data } = await q;
    let list = (data ?? []).map((b) => ({
      ...(b as Booking),
      venue_name: (b.venues as { name?: string } | null)?.name,
      slot_label: (b.availability_slots as { label?: string } | null)?.label,
      internal_admin_notes: isStaff ? b.internal_admin_notes : undefined,
    }));

    if (filters?.search) {
      const s = filters.search.toLowerCase();
      list = list.filter(
        (b) =>
          b.booking_reference.toLowerCase().includes(s) ||
          b.customer_name.toLowerCase().includes(s) ||
          b.customer_phone.toLowerCase().includes(s) ||
          b.customer_email.toLowerCase().includes(s)
      );
    }
    return list;
  }

  const db = getSqliteDb();
  const where: string[] = [];
  const params: Array<string> = [];

  if (!isStaff) {
    where.push("(b.user_id = ? OR c.user_id = ?)");
    params.push(user.id, user.id);
  }
  if (filters?.status && filters.status !== "all") {
    where.push("b.status = ?");
    params.push(filters.status);
  }
  if (filters?.venueId && filters.venueId !== "all") {
    where.push("b.venue_id = ?");
    params.push(filters.venueId);
  }
  if (filters?.search) {
    where.push(
      "(lower(b.booking_reference) LIKE ? OR lower(b.customer_name) LIKE ? OR lower(b.customer_phone) LIKE ? OR lower(b.customer_email) LIKE ?)"
    );
    const pattern = `%${filters.search.toLowerCase()}%`;
    params.push(pattern, pattern, pattern, pattern);
  }

  const sql = `
    SELECT b.*, v.name as venue_name, s.label as slot_label
    FROM bookings b
    JOIN customers c ON c.id = b.customer_id
    LEFT JOIN venues v ON v.id = b.venue_id
    LEFT JOIN availability_slots s ON s.id = b.slot_id
    ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY b.created_at DESC
  `;

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as Booking),
    cancellation_requested: r.cancellation_requested === 1,
    internal_admin_notes: isStaff
      ? (r.internal_admin_notes as string | null)
      : undefined,
  }));
}

export async function getBookingByIdForActor(
  bookingId: string,
  user: AuthSessionUser | null,
  internalBypass = false
): Promise<Booking | null> {
  const isStaff = internalBypass || isAdminUser(user);

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data: b } = await admin
      .from("bookings")
      .select(
        "*, venues(name), availability_slots(label), booking_services(*), booking_status_history(*)"
      )
      .eq("id", bookingId)
      .single();

    if (!b) return null;
    if (!isStaff && (!user || b.user_id !== user.id)) {
      return null;
    }

    return {
      ...(b as Booking),
      venue_name: (b.venues as { name?: string } | null)?.name,
      slot_label: (b.availability_slots as { label?: string } | null)?.label,
      services: (b.booking_services ?? []) as Booking["services"],
      history: ((b.booking_status_history ?? []) as NonNullable<Booking["history"]>).filter(
        (h) => isStaff || !h.is_internal
      ),
      internal_admin_notes: isStaff ? b.internal_admin_notes : undefined,
    };
  }

  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT b.*, v.name as venue_name, s.label as slot_label, c.user_id as customer_user_id
       FROM bookings b
       JOIN customers c ON c.id = b.customer_id
       LEFT JOIN venues v ON v.id = b.venue_id
       LEFT JOIN availability_slots s ON s.id = b.slot_id
       WHERE b.id = ?`
    )
    .get(bookingId) as Record<string, unknown> | undefined;

  if (!row) return null;
  if (
    !isStaff &&
    (!user || (row.user_id !== user.id && row.customer_user_id !== user.id))
  ) {
    return null;
  }

  const services = db
    .prepare("SELECT * FROM booking_services WHERE booking_id = ?")
    .all(bookingId) as unknown as Booking["services"];

  const history = db
    .prepare(
      `SELECT * FROM booking_status_history
       WHERE booking_id = ? ${isStaff ? "" : "AND is_internal = 0"}
       ORDER BY created_at DESC`
    )
    .all(bookingId) as Array<Record<string, unknown>>;

  return {
    ...(row as unknown as Booking),
    cancellation_requested: row.cancellation_requested === 1,
    internal_admin_notes: isStaff
      ? (row.internal_admin_notes as string | null)
      : undefined,
    services,
    history: history.map((h) => ({
      id: String(h.id),
      booking_id: String(h.booking_id),
      previous_status: h.previous_status ? String(h.previous_status) : null,
      new_status: String(h.new_status),
      changed_by: h.changed_by ? String(h.changed_by) : null,
      change_reason: h.change_reason ? String(h.change_reason) : null,
      is_internal: h.is_internal === 1,
      created_at: String(h.created_at),
    })),
  };
}

export async function createQuotationForBooking(
  adminUser: AuthSessionUser,
  input: {
    bookingId: string;
    discountInr: number;
    taxInr: number;
    advanceAmountInr: number;
    validUntil?: string;
    terms?: string;
    items: Array<{
      itemTitle: string;
      description?: string;
      quantity: number;
      unitPriceInr: number;
    }>;
  }
): Promise<Quotation> {
  if (!isManagerUser(adminUser)) {
    throw new Error("Unauthorized: only admins or booking managers can create quotations");
  }

  const subtotal = input.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPriceInr,
    0
  );
  const total = Math.max(0, subtotal - input.discountInr + input.taxInr);
  const quotationNumber = generateQuotationNum();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data: booking } = await admin
      .from("bookings")
      .select("*")
      .eq("id", input.bookingId)
      .single();
    if (!booking) throw new Error("Booking not found");

    const { data: quotation, error } = await admin
      .from("quotations")
      .insert({
        quotation_number: quotationNumber,
        booking_id: input.bookingId,
        created_by: adminUser.id,
        subtotal_inr: subtotal,
        discount_inr: input.discountInr,
        tax_inr: input.taxInr,
        total_inr: total,
        advance_amount_inr: input.advanceAmountInr,
        valid_until: input.validUntil || null,
        terms: input.terms || null,
        status: "sent",
        sent_at: new Date().toISOString(),
      })
      .select("*")
      .single();
    if (error || !quotation) throw new Error(error?.message ?? "Quotation failed");

    await admin.from("quotation_items").insert(
      input.items.map((it, idx) => ({
        quotation_id: quotation.id,
        item_title: it.itemTitle,
        description: it.description || null,
        quantity: it.quantity,
        unit_price_inr: it.unitPriceInr,
        line_total_inr: it.quantity * it.unitPriceInr,
        display_order: idx + 1,
      }))
    );

    const nextStatus =
      booking.status === "confirmed" ? "confirmed" : "quotation_sent";
    await admin
      .from("bookings")
      .update({
        quoted_total_inr: total,
        advance_required_inr: input.advanceAmountInr,
        status: nextStatus,
      })
      .eq("id", input.bookingId);

    await admin.from("booking_status_history").insert({
      booking_id: input.bookingId,
      previous_status: booking.status,
      new_status: nextStatus,
      changed_by: adminUser.id,
      change_reason: `Quotation ${quotationNumber} issued (Total INR ${total})`,
      is_internal: false,
    });

    await dispatchBookingNotifications({
      bookingId: booking.id,
      bookingReference: booking.booking_reference,
      eventType: "quotation_sent",
      customerName: booking.customer_name,
      customerEmail: booking.customer_email,
      customerPhone: booking.customer_phone,
      eventDate: booking.event_date,
      summaryText: `Quotation ${quotationNumber} has been issued for your event. Total: INR ${total.toLocaleString("en-IN")}, Advance required: INR ${input.advanceAmountInr.toLocaleString("en-IN")}. View it in your customer dashboard.`,
    });

    return quotation as Quotation;
  }

  const db = getSqliteDb();
  const booking = db
    .prepare("SELECT * FROM bookings WHERE id = ?")
    .get(input.bookingId) as Record<string, unknown> | undefined;
  if (!booking) throw new Error("Booking not found");

  const qId = crypto.randomUUID();
  const prevStatus = String(booking.status);
  const nextStatus = prevStatus === "confirmed" ? "confirmed" : "quotation_sent";

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      `INSERT INTO quotations (
        id, quotation_number, booking_id, created_by, subtotal_inr, discount_inr,
        tax_inr, total_inr, advance_amount_inr, valid_until, terms, status, sent_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sent', datetime('now'))`
    ).run(
      qId,
      quotationNumber,
      input.bookingId,
      adminUser.id,
      subtotal,
      input.discountInr,
      input.taxInr,
      total,
      input.advanceAmountInr,
      input.validUntil || null,
      input.terms || null
    );

    const insItem = db.prepare(
      `INSERT INTO quotation_items (id, quotation_id, item_title, description, quantity, unit_price_inr, line_total_inr, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.items.forEach((it, idx) => {
      insItem.run(
        crypto.randomUUID(),
        qId,
        it.itemTitle,
        it.description || null,
        it.quantity,
        it.unitPriceInr,
        it.quantity * it.unitPriceInr,
        idx + 1
      );
    });

    db.prepare(
      `UPDATE bookings
       SET quoted_total_inr = ?, advance_required_inr = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(total, input.advanceAmountInr, nextStatus, input.bookingId);

    db.prepare(
      `INSERT INTO booking_status_history (id, booking_id, previous_status, new_status, changed_by, change_reason, is_internal)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    ).run(
      crypto.randomUUID(),
      input.bookingId,
      prevStatus,
      nextStatus,
      adminUser.id,
      `Quotation ${quotationNumber} issued (Total INR ${total})`
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  await dispatchBookingNotifications({
    bookingId: input.bookingId,
    bookingReference: String(booking.booking_reference),
    eventType: "quotation_sent",
    customerName: String(booking.customer_name),
    customerEmail: String(booking.customer_email),
    customerPhone: String(booking.customer_phone),
    eventDate: String(booking.event_date),
    summaryText: `Quotation ${quotationNumber} has been issued for your event. Total: INR ${total.toLocaleString("en-IN")}, Advance required: INR ${input.advanceAmountInr.toLocaleString("en-IN")}. View it in your customer dashboard.`,
  });

  const quotations = await listQuotationsForBooking(input.bookingId, adminUser);
  return quotations[0];
}

export async function listQuotationsForBooking(
  bookingId: string,
  user: AuthSessionUser
): Promise<Quotation[]> {
  const booking = await getBookingByIdForActor(bookingId, user);
  if (!booking) return [];

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("quotations")
      .select("*, quotation_items(*)")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: false });
    return (data ?? []).map((q) => ({
      ...(q as Quotation),
      items: (q.quotation_items ?? []) as Quotation["items"],
    }));
  }

  const db = getSqliteDb();
  const quotes = db
    .prepare(
      "SELECT * FROM quotations WHERE booking_id = ? ORDER BY created_at DESC"
    )
    .all(bookingId) as Array<Record<string, unknown>>;

  return quotes.map((q) => {
    const items = db
      .prepare(
        "SELECT * FROM quotation_items WHERE quotation_id = ? ORDER BY display_order ASC"
      )
      .all(String(q.id)) as unknown as Quotation["items"];
    return {
      ...(q as unknown as Quotation),
      items,
    };
  });
}

export async function listBlockedDates(venueId?: string): Promise<BlockedDate[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let q = admin.from("blocked_dates").select("*").order("blocked_date");
    if (venueId) q = q.eq("venue_id", venueId);
    const { data } = await q;
    return (data ?? []) as BlockedDate[];
  }

  const db = getSqliteDb();
  const rows = venueId
    ? (db
        .prepare(
          "SELECT * FROM blocked_dates WHERE venue_id = ? ORDER BY blocked_date ASC"
        )
        .all(venueId) as Array<Record<string, unknown>>)
    : (db
        .prepare("SELECT * FROM blocked_dates ORDER BY blocked_date ASC")
        .all() as Array<Record<string, unknown>>);
  return rows.map((r) => ({ ...r })) as unknown as BlockedDate[];
}

export async function requestBookingCancellation(
  bookingId: string,
  user: AuthSessionUser,
  reason: string
): Promise<void> {
  const booking = await getBookingByIdForActor(bookingId, user);
  if (!booking) throw new Error("Booking not found");

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin
      .from("bookings")
      .update({
        cancellation_requested: true,
        cancellation_reason: reason,
      })
      .eq("id", bookingId);
    await admin.from("booking_status_history").insert({
      booking_id: bookingId,
      previous_status: booking.status,
      new_status: booking.status,
      changed_by: user.id,
      change_reason: `Customer requested cancellation: ${reason}`,
      is_internal: false,
    });
    return;
  }

  const db = getSqliteDb();
  db.prepare(
    "UPDATE bookings SET cancellation_requested = 1, cancellation_reason = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(reason, bookingId);
  db.prepare(
    `INSERT INTO booking_status_history (id, booking_id, previous_status, new_status, changed_by, change_reason, is_internal)
     VALUES (?, ?, ?, ?, ?, ?, 0)`
  ).run(
    crypto.randomUUID(),
    bookingId,
    booking.status,
    booking.status,
    user.id,
    `Customer requested cancellation: ${reason}`
  );
}
