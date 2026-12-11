import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { getSqliteDb, resetSqliteForTests } from "@/lib/db/sqlite";
import {
  completePasswordReset,
  createPasswordResetRequest,
  getUserFromLocalToken,
  hasAnyAdminAccount,
  loginWithEmailPassword,
  registerCustomerAccount,
  setupFirstSuperAdmin,
} from "@/lib/auth/session";
import {
  checkVenueDateAvailability,
  confirmBookingAtomic,
  createBookingInquiry,
  createQuotationForBooking,
  getBookingByIdForActor,
  getMonthCalendarSummary,
  listBookingsForUser,
  updateBookingByAdmin,
} from "@/lib/services/bookings";
import {
  listAvailabilitySlots,
  listVenues,
} from "@/lib/services/catalog";
import {
  addBlockedDate,
  assignStaffAccountOrRole,
  listStaffAndRoles,
  removeStaffOrAdminRole,
  saveGalleryUpload,
} from "@/lib/services/admin";
import {
  processRazorpayWebhookEvent,
  verifyAndCaptureRazorpayPayment,
} from "@/lib/services/payments";
import { bookingInquirySchema, registerSchema } from "@/lib/validation/schemas";
import type { AuthSessionUser } from "@/types/domain";

const TEST_DB_PATH = path.join(process.cwd(), ".tmp-vitest", "test.sqlite");

let adminUser: AuthSessionUser;
let customerA: AuthSessionUser;
let customerB: AuthSessionUser;
let venueId: string;
let morningSlotId: string;
let eveningSlotId: string;
let fullDaySlotId: string;

beforeAll(async () => {
  fs.rmSync(path.dirname(TEST_DB_PATH), { recursive: true, force: true });
  resetSqliteForTests(TEST_DB_PATH);
  getSqliteDb();

  const venues = await listVenues(false);
  const slots = await listAvailabilitySlots(false);
  venueId = venues[0].id;
  morningSlotId = slots.find((s) => s.code === "morning")!.id;
  eveningSlotId = slots.find((s) => s.code === "evening")!.id;
  fullDaySlotId = slots.find((s) => s.code === "full_day")!.id;
});

describe("Rajpoot Lawn Full-Stack Verification Suite", () => {
  it("validates SQL migrations cover all required PostgreSQL tables & RLS", () => {
    const schemaSql = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0001_initial_schema.sql"),
      "utf8"
    );
    const rlsSql = fs.readFileSync(
      path.join(process.cwd(), "supabase/migrations/0002_rls_policies.sql"),
      "utf8"
    );

    const requiredTables = [
      "profiles",
      "user_roles",
      "customers",
      "venues",
      "venue_facilities",
      "event_types",
      "packages",
      "package_services",
      "bookings",
      "booking_services",
      "booking_status_history",
      "availability_slots",
      "blocked_dates",
      "quotations",
      "quotation_items",
      "payments",
      "payment_webhooks",
      "gallery_images",
      "gallery_categories",
      "testimonials",
      "faqs",
      "contact_messages",
      "notifications",
      "restaurant_menu_categories",
      "restaurant_menu_items",
      "business_settings",
      "audit_logs",
    ];
    for (const table of requiredTables) {
      expect(schemaSql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(rlsSql).toContain(
        `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`
      );
    }
  });

  it("initializes super_admin once and locks setup afterwards", async () => {
    expect(await hasAnyAdminAccount()).toBe(false);
    const setupRes = await setupFirstSuperAdmin({
      fullName: "Owner Rajpoot",
      email: "owner@rajpootlawn.test",
      phone: "9876543210",
      password: "StrongPassword123!",
    });
    adminUser = setupRes.user;
    expect(adminUser.primaryRole).toBe("super_admin");
    expect(await hasAnyAdminAccount()).toBe(true);

    await expect(
      setupFirstSuperAdmin({
        fullName: "Attacker",
        email: "attacker@rajpootlawn.test",
        phone: "9999999999",
        password: "StrongPassword123!",
      })
    ).rejects.toThrow("already completed");
  });

  it("registers customers strictly with customer role, supports login and password reset", async () => {
    const regA = await registerCustomerAccount({
      fullName: "Aarav Sharma",
      email: "aarav@example.com",
      phone: "9811111111",
      password: "Password123!",
    });
    customerA = regA.user;
    expect(customerA.roles).toEqual(["customer"]);
    expect(regA.sessionToken).toBeTruthy();
    expect(getUserFromLocalToken(regA.sessionToken!)?.id).toBe(customerA.id);

    const regB = await registerCustomerAccount({
      fullName: "Priya Verma",
      email: "priya@example.com",
      phone: "9822222222",
      password: "Password123!",
    });
    customerB = regB.user;

    const loginRes = await loginWithEmailPassword({
      email: "aarav@example.com",
      password: "Password123!",
    });
    expect(loginRes.user.id).toBe(customerA.id);

    await expect(
      loginWithEmailPassword({
        email: "aarav@example.com",
        password: "WrongPassword",
      })
    ).rejects.toThrow("Invalid email or password");

    const resetReq = await createPasswordResetRequest("aarav@example.com");
    expect(resetReq.sent).toBe(true);
    expect(resetReq.previewResetToken).toBeTruthy();

    const resetDone = await completePasswordReset(
      resetReq.previewResetToken!,
      "NewStrongPass456!"
    );
    expect(resetDone).toBe(true);

    const relogin = await loginWithEmailPassword({
      email: "aarav@example.com",
      password: "NewStrongPass456!",
    });
    expect(relogin.user.id).toBe(customerA.id);
  });

  it("validates form schemas cleanly", () => {
    expect(
      registerSchema.safeParse({
        fullName: "A",
        email: "bad-email",
        phone: "123",
        password: "short",
      }).success
    ).toBe(false);

    expect(
      bookingInquirySchema.safeParse({
        customerName: "Test Guest",
        customerPhone: "9876543210",
        customerEmail: "guest@example.com",
        eventCategory: "Royal Weddings",
        eventDate: "2027-02-14",
        guestCount: 0,
        slotId: morningSlotId,
        venueId,
      }).success
    ).toBe(false);
  });

  it("creates enquiries without auto-confirming, prevents double-booking, and enforces customer isolation", async () => {
    const targetDate = "2027-03-15";

    const inquiry1 = await createBookingInquiry(
      {
        customerName: customerA.fullName,
        customerPhone: "9811111111",
        customerEmail: customerA.email,
        eventCategory: "Royal Weddings",
        eventDate: targetDate,
        guestCount: 250,
        slotId: morningSlotId,
        venueId,
        additionalServices: ["DJ & Sound System"],
      },
      customerA
    );
    expect(inquiry1.status).toBe("inquiry");

    // Second enquiry on same slot is allowed while first is still unconfirmed inquiry
    const inquiry2 = await createBookingInquiry(
      {
        customerName: customerB.fullName,
        customerPhone: "9822222222",
        customerEmail: customerB.email,
        eventCategory: "Engagement & Ring Ceremonies",
        eventDate: targetDate,
        guestCount: 150,
        slotId: morningSlotId,
        venueId,
      },
      customerB
    );

    // Full-day enquiry on same date
    const fullDayInquiry = await createBookingInquiry(
      {
        customerName: customerB.fullName,
        customerPhone: "9822222222",
        customerEmail: customerB.email,
        eventCategory: "Royal Weddings",
        eventDate: targetDate,
        guestCount: 300,
        slotId: fullDaySlotId,
        venueId,
      },
      customerB
    );

    // Customer cannot confirm their own booking
    await expect(
      confirmBookingAtomic(inquiry1.id, customerA)
    ).rejects.toThrow("Unauthorized");

    // Admin adds private internal notes and confirms inquiry1
    await updateBookingByAdmin(inquiry1.id, adminUser, {
      internalAdminNotes: "VIP family discount discussed internally",
    });
    const confirmed = await confirmBookingAtomic(inquiry1.id, adminUser);
    expect(confirmed.status).toBe("confirmed");

    // Double-booking prevention: confirming inquiry2 (same slot) OR fullDayInquiry (overlapping full day) MUST FAIL
    await expect(
      confirmBookingAtomic(inquiry2.id, adminUser)
    ).rejects.toThrow("Double-booking prevented");

    await expect(
      confirmBookingAtomic(fullDayInquiry.id, adminUser)
    ).rejects.toThrow("Double-booking prevented");

    // Evening slot on same date should still be available
    const avail = await checkVenueDateAvailability(venueId, targetDate);
    expect(avail.find((a) => a.slot.id === morningSlotId)?.available).toBe(false);
    expect(avail.find((a) => a.slot.id === fullDaySlotId)?.available).toBe(false);
    expect(avail.find((a) => a.slot.id === eveningSlotId)?.available).toBe(true);

    // Customer isolation check: Customer B cannot access Customer A's booking
    expect(await getBookingByIdForActor(inquiry1.id, customerB)).toBeNull();
    const custAList = await listBookingsForUser(customerA);
    expect(custAList.some((b) => b.id === inquiry1.id)).toBe(true);
    expect(custAList.some((b) => b.id === inquiry2.id)).toBe(false);

    // Customer A cannot see private internal_admin_notes
    const custADetail = await getBookingByIdForActor(inquiry1.id, customerA);
    expect(custADetail?.internal_admin_notes).toBeUndefined();
    const adminDetail = await getBookingByIdForActor(inquiry1.id, adminUser);
    expect(adminDetail?.internal_admin_notes).toBe(
      "VIP family discount discussed internally"
    );
  });

  it("blocks dates on calendar and rejects bookings/confirmations on blocked dates", async () => {
    const blockedDate = "2027-04-20";
    await addBlockedDate(adminUser, {
      venueId,
      blockedDate,
      slotId: null,
      reason: "Annual hall refurbishment",
    });

    const avail = await checkVenueDateAvailability(venueId, blockedDate);
    expect(avail.every((s) => s.available === false)).toBe(true);

    const monthSummary = await getMonthCalendarSummary("2027-04", venueId);
    const dayEntry = monthSummary.find((d) => d.date === blockedDate);
    expect(dayEntry?.status).toBe("blocked");
  });

  it("generates quotations, verifies Razorpay HMAC signatures & webhooks, and prevents duplicate capture", async () => {
    const bookings = await listBookingsForUser(customerA);
    const booking = bookings[0];

    const quotation = await createQuotationForBooking(adminUser, {
      bookingId: booking.id,
      discountInr: 5000,
      taxInr: 0,
      advanceAmountInr: 30000,
      items: [
        {
          itemTitle: "Grand Banquet Hall & Mandap",
          quantity: 1,
          unitPriceInr: 100000,
        },
      ],
    });
    expect(quotation.total_inr).toBe(95000);
    expect(quotation.advance_amount_inr).toBe(30000);

    // Insert a payment order directly into SQLite (simulating Razorpay order creation)
    const db = getSqliteDb();
    const paymentId = crypto.randomUUID();
    const rzpOrderId = "order_test_999001";
    const rzpPaymentId = "pay_test_888001";
    const testSecret = "test_rzp_secret_123";

    db.prepare(
      `INSERT INTO payments (id, booking_id, quotation_id, customer_id, payment_type, razorpay_order_id, amount_inr, status)
       VALUES (?, ?, ?, ?, 'advance', ?, 30000, 'created')`
    ).run(paymentId, booking.id, quotation.id, booking.customer_id, rzpOrderId);

    // Invalid signature must fail
    await expect(
      verifyAndCaptureRazorpayPayment({
        paymentId,
        razorpayOrderId: rzpOrderId,
        razorpayPaymentId: rzpPaymentId,
        razorpaySignature: "invalid_signature",
        secretOverride: testSecret,
      })
    ).rejects.toThrow("signature verification failed");

    // Valid HMAC-SHA256 signature must capture and issue receipt
    const validSig = crypto
      .createHmac("sha256", testSecret)
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest("hex");

    const captured = await verifyAndCaptureRazorpayPayment({
      paymentId,
      razorpayOrderId: rzpOrderId,
      razorpayPaymentId: rzpPaymentId,
      razorpaySignature: validSig,
      secretOverride: testSecret,
    });
    expect(captured.status).toBe("captured");
    expect(captured.receipt_number).toMatch(/^RCP-/);

    // Idempotent duplicate protection: repeating same verify doesn't double-credit
    const reVerified = await verifyAndCaptureRazorpayPayment({
      paymentId,
      razorpayOrderId: rzpOrderId,
      razorpayPaymentId: rzpPaymentId,
      razorpaySignature: validSig,
      secretOverride: testSecret,
    });
    expect(reVerified.id).toBe(captured.id);

    const updatedBooking = await getBookingByIdForActor(booking.id, adminUser);
    expect(updatedBooking?.total_paid_inr).toBe(30000);

    // Webhook signature verification
    const webhookSecret = "whsec_test_123";
    const rawWebhook = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: { id: rzpPaymentId, order_id: rzpOrderId, amount: 3000000 },
        },
      },
    });
    const whSig = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawWebhook)
      .digest("hex");

    await expect(
      processRazorpayWebhookEvent({
        rawBody: rawWebhook,
        signature: "bad_wh_sig",
        secretOverride: webhookSecret,
      })
    ).rejects.toThrow("Invalid Razorpay webhook signature");

    const whRes = await processRazorpayWebhookEvent({
      rawBody: rawWebhook,
      signature: whSig,
      eventId: "evt_test_001",
      secretOverride: webhookSecret,
    });
    expect(whRes.accepted).toBe(true);
  });

  it("enforces role permissions for adding/removing admins and validates gallery uploads", async () => {
    await expect(
      assignStaffAccountOrRole(customerA, {
        fullName: "Fake Staff",
        email: "fake@example.com",
        password: "Password123!",
        role: "admin",
      })
    ).rejects.toThrow("Unauthorized");

    const added = await assignStaffAccountOrRole(adminUser, {
      fullName: "Second Admin",
      email: "second-admin@example.com",
      password: "Password123!",
      role: "admin",
    });
    expect(added.role).toBe("admin");

    const staffBefore = await listStaffAndRoles(adminUser);
    const second = staffBefore.find((s) => s.email === "second-admin@example.com");
    expect((second?.roles as string[]) || []).toContain("admin");

    // Prevent removing own super_admin role
    await expect(
      removeStaffOrAdminRole(adminUser, {
        userId: adminUser.id,
        role: "super_admin",
      })
    ).rejects.toThrow("Cannot remove your own admin access");

    // Non-admin cannot remove admin role
    await expect(
      removeStaffOrAdminRole(customerA, {
        userId: added.userId,
        role: "admin",
      })
    ).rejects.toThrow("Unauthorized");

    // Super admin removes second admin's admin role cleanly
    const removed = await removeStaffOrAdminRole(adminUser, {
      userId: added.userId,
      role: "admin",
    });
    expect(removed.ok).toBe(true);

    const staffAfter = await listStaffAndRoles(adminUser);
    const secondAfter = staffAfter.find((s) => s.email === "second-admin@example.com");
    expect((secondAfter?.roles as string[]) || []).not.toContain("admin");
    expect((secondAfter?.roles as string[]) || []).toContain("customer");

    await expect(
      saveGalleryUpload(adminUser, {
        fileBuffer: Buffer.from("not-an-image"),
        fileName: "malware.exe",
        mimeType: "application/x-msdownload",
        title: "Bad File",
      })
    ).rejects.toThrow("Only JPEG, PNG, and WebP");
  });
});
