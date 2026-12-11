import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { getSqliteDb } from "@/lib/db/sqlite";
import {
  isEmailConfigured,
  isSupabaseConfigured,
  isWhatsAppConfigured,
} from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type NotificationEventType =
  | "new_inquiry"
  | "quotation_sent"
  | "advance_payment_received"
  | "payment_failed"
  | "booking_confirmed"
  | "booking_cancelled";

export function buildClickToWhatsAppUrl(
  phoneNumber: string,
  message: string
): string {
  const digits = phoneNumber.replace(/\D/g, "");
  const encoded = encodeURIComponent(message);
  return digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

async function logNotificationRecord(params: {
  bookingId: string | null;
  channel: "whatsapp" | "email" | "internal";
  eventType: NotificationEventType;
  recipient: string;
  subject?: string;
  body: string;
  status: "sent" | "failed" | "skipped_unconfigured";
  providerResponse?: unknown;
  errorMessage?: string;
}) {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin.from("notifications").insert({
        booking_id: params.bookingId,
        channel: params.channel,
        event_type: params.eventType,
        recipient: params.recipient,
        subject: params.subject ?? null,
        body: params.body,
        status: params.status,
        provider_response: params.providerResponse ?? null,
        error_message: params.errorMessage ?? null,
        sent_at: params.status === "sent" ? new Date().toISOString() : null,
      });
    }
    return;
  }

  const db = getSqliteDb();
  db.prepare(
    `INSERT INTO notifications
      (id, booking_id, channel, event_type, recipient, subject, body, status, provider_response, error_message, sent_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    params.bookingId,
    params.channel,
    params.eventType,
    params.recipient,
    params.subject ?? null,
    params.body,
    params.status,
    params.providerResponse ? JSON.stringify(params.providerResponse) : null,
    params.errorMessage ?? null,
    params.status === "sent" ? new Date().toISOString() : null
  );
}

export async function sendWhatsAppMessage(params: {
  bookingId: string | null;
  eventType: NotificationEventType;
  recipientPhone: string;
  text: string;
}): Promise<{ status: "sent" | "failed" | "skipped_unconfigured" }> {
  const normalizedPhone = params.recipientPhone.replace(/[^\d]/g, "");

  if (!isWhatsAppConfigured()) {
    await logNotificationRecord({
      bookingId: params.bookingId,
      channel: "whatsapp",
      eventType: params.eventType,
      recipient: normalizedPhone || params.recipientPhone,
      body: params.text,
      status: "skipped_unconfigured",
      errorMessage:
        "WHATSAPP_API_TOKEN or WHATSAPP_PHONE_NUMBER_ID not configured. Use Click-to-WhatsApp fallback.",
    });
    return { status: "skipped_unconfigured" };
  }

  const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const token = process.env.WHATSAPP_API_TOKEN!;

  try {
    const res = await fetch(
      `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: normalizedPhone,
          type: "text",
          text: { body: params.text },
        }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      await logNotificationRecord({
        bookingId: params.bookingId,
        channel: "whatsapp",
        eventType: params.eventType,
        recipient: normalizedPhone,
        body: params.text,
        status: "failed",
        providerResponse: data,
        errorMessage: `WhatsApp API returned ${res.status}`,
      });
      return { status: "failed" };
    }

    await logNotificationRecord({
      bookingId: params.bookingId,
      channel: "whatsapp",
      eventType: params.eventType,
      recipient: normalizedPhone,
      body: params.text,
      status: "sent",
      providerResponse: data,
    });
    return { status: "sent" };
  } catch (err) {
    await logNotificationRecord({
      bookingId: params.bookingId,
      channel: "whatsapp",
      eventType: params.eventType,
      recipient: normalizedPhone,
      body: params.text,
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "Network error",
    });
    return { status: "failed" };
  }
}

export async function sendTransactionalEmail(params: {
  bookingId: string | null;
  eventType: NotificationEventType;
  recipientEmail: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ status: "sent" | "failed" | "skipped_unconfigured" }> {
  if (!isEmailConfigured()) {
    await logNotificationRecord({
      bookingId: params.bookingId,
      channel: "email",
      eventType: params.eventType,
      recipient: params.recipientEmail,
      subject: params.subject,
      body: params.text,
      status: "skipped_unconfigured",
      errorMessage: "SMTP_HOST, SMTP_USER, or SMTP_PASS not configured.",
    });
    return { status: "skipped_unconfigured" };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const info = await transporter.sendMail({
      from:
        process.env.SMTP_FROM ||
        `Rajpoot Lawn <${process.env.SMTP_USER}>`,
      to: params.recipientEmail,
      subject: params.subject,
      text: params.text,
      html: params.html ?? `<p>${params.text.replace(/\n/g, "<br/>")}</p>`,
    });

    await logNotificationRecord({
      bookingId: params.bookingId,
      channel: "email",
      eventType: params.eventType,
      recipient: params.recipientEmail,
      subject: params.subject,
      body: params.text,
      status: "sent",
      providerResponse: { messageId: info.messageId },
    });
    return { status: "sent" };
  } catch (err) {
    await logNotificationRecord({
      bookingId: params.bookingId,
      channel: "email",
      eventType: params.eventType,
      recipient: params.recipientEmail,
      subject: params.subject,
      body: params.text,
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "SMTP error",
    });
    return { status: "failed" };
  }
}

export async function dispatchBookingNotifications(params: {
  bookingId: string;
  bookingReference: string;
  eventType: NotificationEventType;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  eventDate: string;
  summaryText: string;
}) {
  const subjectMap: Record<NotificationEventType, string> = {
    new_inquiry: `Rajpoot Lawn Inquiry Received (${params.bookingReference})`,
    quotation_sent: `Quotation Ready for ${params.bookingReference} — Rajpoot Lawn`,
    advance_payment_received: `Advance Payment Receipt (${params.bookingReference})`,
    payment_failed: `Payment Attempt Unsuccessful (${params.bookingReference})`,
    booking_confirmed: `Booking Confirmed (${params.bookingReference}) — Rajpoot Lawn`,
    booking_cancelled: `Booking Update: Cancelled (${params.bookingReference})`,
  };

  await Promise.all([
    sendTransactionalEmail({
      bookingId: params.bookingId,
      eventType: params.eventType,
      recipientEmail: params.customerEmail,
      subject: subjectMap[params.eventType],
      text: `Namaste ${params.customerName},\n\n${params.summaryText}\n\nBooking Reference: ${params.bookingReference}\nEvent Date: ${params.eventDate}\n\nWarm regards,\nRajpoot Lawn & Rajpoot Dhaba Hospitality`,
    }),
    sendWhatsAppMessage({
      bookingId: params.bookingId,
      eventType: params.eventType,
      recipientPhone: params.customerPhone,
      text: `Namaste ${params.customerName}, ${params.summaryText} (Ref: ${params.bookingReference}, Date: ${params.eventDate}) — Rajpoot Lawn`,
    }),
  ]);

  if (
    params.eventType === "new_inquiry" &&
    process.env.ADMIN_NOTIFICATION_EMAIL
  ) {
    await sendTransactionalEmail({
      bookingId: params.bookingId,
      eventType: "new_inquiry",
      recipientEmail: process.env.ADMIN_NOTIFICATION_EMAIL,
      subject: `New Inquiry: ${params.bookingReference} (${params.eventDate})`,
      text: `New event inquiry from ${params.customerName} (${params.customerPhone}).\n${params.summaryText}`,
    });
  }
}
