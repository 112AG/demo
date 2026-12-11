import crypto from "node:crypto";
import Razorpay from "razorpay";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isRazorpayConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "@/lib/security/crypto";
import { getBookingByIdForActor } from "@/lib/services/bookings";
import { dispatchBookingNotifications } from "@/lib/services/notifications";
import type { AuthSessionUser, PaymentRecord } from "@/types/domain";

function generateReceiptNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `RCP-${year}-${suffix}`;
}

export async function createRazorpayOrderForBooking(
  user: AuthSessionUser,
  input: {
    bookingId: string;
    quotationId?: string | null;
    paymentType: "advance" | "balance";
    amountInr: number;
  }
): Promise<{
  payment: PaymentRecord;
  razorpayKeyId: string | null;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  mode: "razorpay_api" | "unconfigured";
}> {
  const booking = await getBookingByIdForActor(input.bookingId, user);
  if (!booking) {
    throw new Error("Booking not found or access denied");
  }

  if (["cancelled", "rejected"].includes(booking.status)) {
    throw new Error("Cannot initiate payment for a cancelled or rejected booking");
  }

  if (!isRazorpayConfigured()) {
    throw new Error(
      "Razorpay test/live keys are not configured. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and NEXT_PUBLIC_RAZORPAY_KEY_ID in .env.local."
    );
  }

  const amountPaise = Math.round(input.amountInr * 100);
  const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  });

  const order = await razorpay.orders.create({
    amount: amountPaise,
    currency: "INR",
    receipt: `${booking.booking_reference}-${Date.now()}`,
    notes: {
      booking_id: booking.id,
      booking_reference: booking.booking_reference,
      payment_type: input.paymentType,
    },
  });

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data: payment, error } = await admin
      .from("payments")
      .insert({
        booking_id: booking.id,
        quotation_id: input.quotationId || null,
        customer_id: booking.customer_id,
        payment_type: input.paymentType,
        provider: "razorpay",
        razorpay_order_id: order.id,
        amount_inr: input.amountInr,
        currency: "INR",
        status: "created",
      })
      .select("*")
      .single();
    if (error || !payment) {
      throw new Error(error?.message ?? "Failed to record payment order");
    }
    return {
      payment: payment as PaymentRecord,
      razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
      razorpayOrderId: order.id,
      amountPaise,
      currency: "INR",
      mode: "razorpay_api",
    };
  }

  const db = getSqliteDb();
  const paymentId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO payments (
      id, booking_id, quotation_id, customer_id, payment_type, provider,
      razorpay_order_id, amount_inr, currency, status
    ) VALUES (?, ?, ?, ?, ?, 'razorpay', ?, ?, 'INR', 'created')`
  ).run(
    paymentId,
    booking.id,
    input.quotationId || null,
    booking.customer_id,
    input.paymentType,
    order.id,
    input.amountInr
  );

  const payment = db
    .prepare("SELECT * FROM payments WHERE id = ?")
    .get(paymentId) as unknown as PaymentRecord;

  return {
    payment,
    razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
    razorpayOrderId: order.id,
    amountPaise,
    currency: "INR",
    mode: "razorpay_api",
  };
}

/**
 * Server-side signature verification + idempotent capture update.
 * Never trusts client-only responses without verifying HMAC-SHA256 signature.
 */
export async function verifyAndCaptureRazorpayPayment(input: {
  paymentId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secretOverride?: string;
}): Promise<PaymentRecord> {
  const secret = input.secretOverride || process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    throw new Error("RAZORPAY_KEY_SECRET is not configured on the server");
  }

  const isValid = verifyRazorpayPaymentSignature({
    orderId: input.razorpayOrderId,
    paymentId: input.razorpayPaymentId,
    signature: input.razorpaySignature,
    secret,
  });

  if (!isValid) {
    await markPaymentFailed(
      input.paymentId,
      "Invalid Razorpay HMAC-SHA256 payment signature"
    );
    throw new Error("Payment signature verification failed");
  }

  const receiptNumber = generateReceiptNumber();
  const verifiedAt = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data: existing } = await admin
      .from("payments")
      .select("*")
      .eq("id", input.paymentId)
      .single();
    if (!existing) throw new Error("Payment record not found");

    // Duplicate payment protection
    if (existing.status === "captured") {
      return existing as PaymentRecord;
    }

    const { data: duplicatePid } = await admin
      .from("payments")
      .select("id")
      .eq("razorpay_payment_id", input.razorpayPaymentId)
      .neq("id", input.paymentId)
      .maybeSingle();
    if (duplicatePid) {
      throw new Error("Duplicate payment ID detected");
    }

    const { data: updated, error } = await admin
      .from("payments")
      .update({
        razorpay_payment_id: input.razorpayPaymentId,
        razorpay_signature: input.razorpaySignature,
        receipt_number: existing.receipt_number || receiptNumber,
        status: "captured",
        verified_at: verifiedAt,
      })
      .eq("id", input.paymentId)
      .select("*")
      .single();
    if (error || !updated) throw new Error(error?.message ?? "Capture update failed");

    const { data: booking } = await admin
      .from("bookings")
      .select("*")
      .eq("id", existing.booking_id)
      .single();
    if (booking) {
      const nextAdvancePaid =
        existing.payment_type === "advance"
          ? Number(booking.advance_paid_inr) + Number(existing.amount_inr)
          : Number(booking.advance_paid_inr);
      const nextTotalPaid =
        Number(booking.total_paid_inr) + Number(existing.amount_inr);
      await admin
        .from("bookings")
        .update({
          advance_paid_inr: nextAdvancePaid,
          total_paid_inr: nextTotalPaid,
        })
        .eq("id", booking.id);

      await dispatchBookingNotifications({
        bookingId: booking.id,
        bookingReference: booking.booking_reference,
        eventType: "advance_payment_received",
        customerName: booking.customer_name,
        customerEmail: booking.customer_email,
        customerPhone: booking.customer_phone,
        eventDate: booking.event_date,
        summaryText: `Payment of INR ${Number(existing.amount_inr).toLocaleString("en-IN")} has been verified. Receipt: ${updated.receipt_number}.`,
      });
    }

    return updated as PaymentRecord;
  }

  const db = getSqliteDb();
  let capturedPayment: PaymentRecord | null = null;
  let bookingForNotif: Record<string, unknown> | undefined;

  db.exec("BEGIN IMMEDIATE");
  try {
    const existing = db
      .prepare("SELECT * FROM payments WHERE id = ?")
      .get(input.paymentId) as Record<string, unknown> | undefined;
    if (!existing) throw new Error("Payment record not found");

    if (String(existing.razorpay_order_id) !== input.razorpayOrderId) {
      throw new Error("Order ID mismatch");
    }

    // Idempotent duplicate payment protection
    if (existing.status === "captured") {
      db.exec("COMMIT");
      return existing as unknown as PaymentRecord;
    }

    const dup = db
      .prepare(
        "SELECT id FROM payments WHERE razorpay_payment_id = ? AND id <> ?"
      )
      .get(input.razorpayPaymentId, input.paymentId) as
      | { id: string }
      | undefined;
    if (dup) {
      throw new Error("Duplicate payment ID detected");
    }

    const finalReceipt = existing.receipt_number
      ? String(existing.receipt_number)
      : receiptNumber;

    db.prepare(
      `UPDATE payments
       SET razorpay_payment_id = ?, razorpay_signature = ?, receipt_number = ?,
           status = 'captured', verified_at = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      input.razorpayPaymentId,
      input.razorpaySignature,
      finalReceipt,
      verifiedAt,
      input.paymentId
    );

    const booking = db
      .prepare("SELECT * FROM bookings WHERE id = ?")
      .get(String(existing.booking_id)) as Record<string, unknown> | undefined;

    if (booking) {
      bookingForNotif = booking;
      const amt = Number(existing.amount_inr);
      const nextAdv =
        existing.payment_type === "advance"
          ? Number(booking.advance_paid_inr) + amt
          : Number(booking.advance_paid_inr);
      const nextTotal = Number(booking.total_paid_inr) + amt;

      db.prepare(
        "UPDATE bookings SET advance_paid_inr = ?, total_paid_inr = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(nextAdv, nextTotal, String(booking.id));
    }

    capturedPayment = db
      .prepare("SELECT * FROM payments WHERE id = ?")
      .get(input.paymentId) as unknown as PaymentRecord;

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  if (bookingForNotif && capturedPayment) {
    await dispatchBookingNotifications({
      bookingId: String(bookingForNotif.id),
      bookingReference: String(bookingForNotif.booking_reference),
      eventType: "advance_payment_received",
      customerName: String(bookingForNotif.customer_name),
      customerEmail: String(bookingForNotif.customer_email),
      customerPhone: String(bookingForNotif.customer_phone),
      eventDate: String(bookingForNotif.event_date),
      summaryText: `Payment of INR ${capturedPayment.amount_inr.toLocaleString("en-IN")} has been verified. Receipt: ${capturedPayment.receipt_number}.`,
    });
  }

  return capturedPayment!;
}

async function markPaymentFailed(paymentId: string, reason: string) {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin
      .from("payments")
      .update({ status: "failed", failure_reason: reason })
      .eq("id", paymentId);
    return;
  }
  const db = getSqliteDb();
  db.prepare(
    "UPDATE payments SET status = 'failed', failure_reason = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(reason, paymentId);
}

export async function processRazorpayWebhookEvent(params: {
  rawBody: string;
  signature: string;
  eventId?: string;
  secretOverride?: string;
}): Promise<{ accepted: boolean; eventType: string }> {
  const secret =
    params.secretOverride || process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error("RAZORPAY_WEBHOOK_SECRET is not configured");
  }

  const signatureValid = verifyRazorpayWebhookSignature({
    rawBody: params.rawBody,
    signature: params.signature,
    webhookSecret: secret,
  });

  const payload = JSON.parse(params.rawBody) as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          error_description?: string;
        };
      };
    };
  };
  const eventType = payload.event || "unknown";
  const eventId =
    params.eventId ||
    crypto.createHash("sha256").update(params.rawBody).digest("hex");

  if (!signatureValid) {
    if (!isSupabaseConfigured()) {
      const db = getSqliteDb();
      db.prepare(
        `INSERT OR IGNORE INTO payment_webhooks (id, event_id, event_type, signature_valid, payload, processed, processing_error)
         VALUES (?, ?, ?, 0, ?, 0, 'Invalid webhook signature')`
      ).run(crypto.randomUUID(), eventId, eventType, params.rawBody);
    }
    throw new Error("Invalid Razorpay webhook signature");
  }

  const paymentEntity = payload.payload?.payment?.entity;

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data: existingWh } = await admin
      .from("payment_webhooks")
      .select("id")
      .eq("event_id", eventId)
      .maybeSingle();
    if (existingWh) return { accepted: true, eventType };

    await admin.from("payment_webhooks").insert({
      event_id: eventId,
      event_type: eventType,
      signature_valid: true,
      payload,
      processed: true,
      processed_at: new Date().toISOString(),
    });

    if (
      eventType === "payment.captured" &&
      paymentEntity?.order_id &&
      paymentEntity?.id
    ) {
      const { data: p } = await admin
        .from("payments")
        .select("*")
        .eq("razorpay_order_id", paymentEntity.order_id)
        .maybeSingle();
      if (p && p.status !== "captured") {
        await admin
          .from("payments")
          .update({
            status: "captured",
            razorpay_payment_id: paymentEntity.id,
            receipt_number: p.receipt_number || generateReceiptNumber(),
            verified_at: new Date().toISOString(),
          })
          .eq("id", p.id);
      }
    } else if (
      eventType === "payment.failed" &&
      paymentEntity?.order_id
    ) {
      await admin
        .from("payments")
        .update({
          status: "failed",
          failure_reason:
            paymentEntity.error_description || "Payment failed at gateway",
        })
        .eq("razorpay_order_id", paymentEntity.order_id);
    }

    return { accepted: true, eventType };
  }

  const db = getSqliteDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const existingWh = db
      .prepare("SELECT id FROM payment_webhooks WHERE event_id = ?")
      .get(eventId) as { id: string } | undefined;
    if (existingWh) {
      db.exec("COMMIT");
      return { accepted: true, eventType };
    }

    db.prepare(
      `INSERT INTO payment_webhooks (id, event_id, event_type, signature_valid, payload, processed, processed_at)
       VALUES (?, ?, ?, 1, ?, 1, datetime('now'))`
    ).run(crypto.randomUUID(), eventId, eventType, params.rawBody);

    if (
      eventType === "payment.captured" &&
      paymentEntity?.order_id &&
      paymentEntity?.id
    ) {
      const p = db
        .prepare("SELECT * FROM payments WHERE razorpay_order_id = ?")
        .get(paymentEntity.order_id) as Record<string, unknown> | undefined;
      if (p && p.status !== "captured") {
        const receipt = p.receipt_number
          ? String(p.receipt_number)
          : generateReceiptNumber();
        db.prepare(
          `UPDATE payments SET status = 'captured', razorpay_payment_id = ?, receipt_number = ?, verified_at = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).run(paymentEntity.id, receipt, new Date().toISOString(), String(p.id));

        const b = db
          .prepare("SELECT * FROM bookings WHERE id = ?")
          .get(String(p.booking_id)) as Record<string, unknown> | undefined;
        if (b) {
          const amt = Number(p.amount_inr);
          db.prepare(
            `UPDATE bookings
             SET advance_paid_inr = advance_paid_inr + ?, total_paid_inr = total_paid_inr + ?, updated_at = datetime('now')
             WHERE id = ?`
          ).run(p.payment_type === "advance" ? amt : 0, amt, String(b.id));
        }
      }
    } else if (eventType === "payment.failed" && paymentEntity?.order_id) {
      db.prepare(
        "UPDATE payments SET status = 'failed', failure_reason = ?, updated_at = datetime('now') WHERE razorpay_order_id = ?"
      ).run(
        paymentEntity.error_description || "Payment failed at gateway",
        paymentEntity.order_id
      );
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return { accepted: true, eventType };
}

export async function listPaymentsForUser(
  user: AuthSessionUser
): Promise<PaymentRecord[]> {
  const isStaff = ["super_admin", "admin", "booking_manager", "staff"].includes(
    user.primaryRole
  );

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let q = admin
      .from("payments")
      .select("*, bookings!inner(booking_reference, user_id)")
      .order("created_at", { ascending: false });
    if (!isStaff) {
      q = q.eq("bookings.user_id", user.id);
    }
    const { data } = await q;
    return (data ?? []).map((p) => ({
      ...(p as PaymentRecord),
      booking_reference: (p.bookings as { booking_reference?: string } | null)
        ?.booking_reference,
    }));
  }

  const db = getSqliteDb();
  if (isStaff) {
    const rows = db
      .prepare(
        `SELECT p.*, b.booking_reference
         FROM payments p
         JOIN bookings b ON b.id = p.booking_id
         ORDER BY p.created_at DESC`
      )
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({ ...r })) as unknown as PaymentRecord[];
  }

  const rows = db
    .prepare(
      `SELECT p.*, b.booking_reference
       FROM payments p
       JOIN bookings b ON b.id = p.booking_id
       JOIN customers c ON c.id = b.customer_id
       WHERE b.user_id = ? OR c.user_id = ?
       ORDER BY p.created_at DESC`
    )
    .all(user.id, user.id) as Array<Record<string, unknown>>;
  return rows.map((r) => ({ ...r })) as unknown as PaymentRecord[];
}
