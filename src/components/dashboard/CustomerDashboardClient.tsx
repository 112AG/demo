"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Script from "next/script";
import {
  Calendar,
  CreditCard,
  FileText,
  LogOut,
  Printer,
  User,
  XCircle,
} from "lucide-react";
import { BookingStatusBadge } from "@/components/ui/StatusBadge";
import type {
  AuthSessionUser,
  Booking,
  PaymentRecord,
  Quotation,
} from "@/types/domain";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export function CustomerDashboardClient({
  user,
  initialBookings,
  initialPayments,
  razorpayConfigured,
}: {
  user: AuthSessionUser;
  initialBookings: Booking[];
  initialPayments: PaymentRecord[];
  razorpayConfigured: boolean;
}) {
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>(initialBookings);
  const [payments, setPayments] = useState<PaymentRecord[]>(initialPayments);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [cancelReason, setCancelReason] = useState("");
  const [activeTab, setActiveTab] = useState<
    "bookings" | "payments" | "profile"
  >("bookings");

  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone || "");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function refreshData() {
    const [bRes, pRes] = await Promise.all([
      fetch("/api/bookings"),
      fetch("/api/payments/order"),
    ]);
    const bData = await bRes.json();
    const pData = await pRes.json();
    if (Array.isArray(bData.bookings)) setBookings(bData.bookings);
    if (Array.isArray(pData.payments)) setPayments(pData.payments);
  }

  async function openBookingDetail(booking: Booking) {
    setErrorMsg(null);
    const res = await fetch(`/api/bookings/${booking.id}`);
    const data = await res.json();
    if (res.ok && data.booking) {
      setSelectedBooking(data.booking);
      setQuotations(data.quotations || []);
    }
  }

  async function handlePayment(
    booking: Booking,
    quotation: Quotation | undefined,
    paymentType: "advance" | "balance",
    amountInr: number
  ) {
    setErrorMsg(null);
    setStatusMessage(null);

    const res = await fetch("/api/payments/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId: booking.id,
        quotationId: quotation?.id ?? null,
        paymentType,
        amountInr,
      }),
    });
    const order = await res.json();
    if (!res.ok) {
      setErrorMsg(order.error || "Unable to initiate Razorpay payment");
      return;
    }

    if (!window.Razorpay) {
      setErrorMsg("Razorpay checkout script is still loading. Please try again.");
      return;
    }

    const rzp = new window.Razorpay({
      key: order.razorpayKeyId,
      amount: order.amountPaise,
      currency: order.currency,
      name: "Rajpoot Lawn",
      description: `${paymentType.toUpperCase()} Payment (${booking.booking_reference})`,
      order_id: order.razorpayOrderId,
      prefill: {
        name: booking.customer_name,
        email: booking.customer_email,
        contact: booking.customer_phone,
      },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        const vRes = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentId: order.payment.id,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          }),
        });
        const vData = await vRes.json();
        if (vRes.ok && vData.verified) {
          setStatusMessage(
            `Payment verified! Receipt ${vData.payment.receipt_number} generated.`
          );
          await refreshData();
          await openBookingDetail(booking);
        } else {
          setErrorMsg(vData.error || "Payment verification failed");
        }
      },
    });
    rzp.open();
  }

  async function handleRequestCancellation(bookingId: string) {
    if (!cancelReason.trim()) {
      setErrorMsg("Please provide a reason for cancellation");
      return;
    }
    const res = await fetch(`/api/bookings/${bookingId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "request_cancellation",
        reason: cancelReason,
      }),
    });
    if (res.ok) {
      setStatusMessage("Cancellation request submitted to administration.");
      setCancelReason("");
      await refreshData();
      if (selectedBooking) await openBookingDetail(selectedBooking);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);
    const res = await fetch("/api/customer/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, phone, city, address }),
    });
    if (res.ok) {
      setStatusMessage("Profile updated successfully.");
      router.refresh();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />

      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C8A96B]/30 pb-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
            Customer Dashboard
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#651B2D]">
            Welcome, {user.fullName}
          </h1>
          <p className="text-xs text-[#252525]/70">{user.email}</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/book"
            className="rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4B1220]"
          >
            + New Event Enquiry
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C8A96B] px-4 py-2.5 text-xs font-semibold text-[#651B2D] hover:bg-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          {statusMessage}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="no-print flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("bookings")}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold ${
            activeTab === "bookings"
              ? "bg-[#651B2D] text-white"
              : "bg-white border border-[#C8A96B]/40 text-[#252525]"
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          My Bookings ({bookings.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("payments")}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold ${
            activeTab === "payments"
              ? "bg-[#651B2D] text-white"
              : "bg-white border border-[#C8A96B]/40 text-[#252525]"
          }`}
        >
          <CreditCard className="h-3.5 w-3.5" />
          Payments & Receipts ({payments.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold ${
            activeTab === "profile"
              ? "bg-[#651B2D] text-white"
              : "bg-white border border-[#C8A96B]/40 text-[#252525]"
          }`}
        >
          <User className="h-3.5 w-3.5" />
          My Profile
        </button>
      </div>

      {activeTab === "bookings" && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            {bookings.length === 0 ? (
              <div className="luxury-card rounded-2xl p-8 text-center space-y-3">
                <p className="text-sm text-[#252525]/75">
                  You have no bookings or enquiries yet.
                </p>
                <Link
                  href="/book"
                  className="inline-block rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white"
                >
                  Check Availability
                </Link>
              </div>
            ) : (
              bookings.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => openBookingDetail(b)}
                  className={`w-full text-left luxury-card rounded-2xl p-5 transition ${
                    selectedBooking?.id === b.id
                      ? "ring-2 ring-[#651B2D]"
                      : "hover:border-[#651B2D]/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#651B2D]">
                      {b.booking_reference}
                    </span>
                    <BookingStatusBadge status={b.status} />
                  </div>
                  <h3 className="mt-2 font-serif text-xl font-bold text-[#252525]">
                    {b.event_category}
                  </h3>
                  <p className="mt-1 text-xs text-[#252525]/70">
                    Date: <strong>{b.event_date}</strong> • Guests:{" "}
                    <strong>{b.guest_count}</strong>
                  </p>
                  <p className="text-xs text-[#252525]/70">
                    {b.venue_name || "Rajpoot Lawn"}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-7">
            {selectedBooking ? (
              <div className="luxury-card rounded-2xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#C8A96B]/25 pb-4">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#C8A96B]">
                      {selectedBooking.booking_reference}
                    </span>
                    <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
                      {selectedBooking.event_category} — {selectedBooking.event_date}
                    </h2>
                    <p className="text-xs text-[#252525]/70">
                      {selectedBooking.venue_name} • {selectedBooking.slot_label}
                    </p>
                  </div>
                  <BookingStatusBadge status={selectedBooking.status} />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-xl bg-[#FAF7F0] p-3">
                    <span className="text-[#252525]/60">Estimated Guests</span>
                    <p className="font-bold text-sm mt-0.5">
                      {selectedBooking.guest_count}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F0] p-3">
                    <span className="text-[#252525]/60">Quoted Total</span>
                    <p className="font-bold text-sm mt-0.5">
                      {selectedBooking.quoted_total_inr !== null
                        ? `₹${selectedBooking.quoted_total_inr.toLocaleString("en-IN")}`
                        : "Pending Quotation"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF7F0] p-3">
                    <span className="text-[#252525]/60">Total Paid</span>
                    <p className="font-bold text-sm mt-0.5 text-emerald-700">
                      ₹{selectedBooking.total_paid_inr.toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                {/* Quotations */}
                <div className="space-y-3">
                  <h3 className="font-serif text-xl font-bold text-[#651B2D] flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#C8A96B]" />
                    Quotations
                  </h3>
                  {quotations.length === 0 ? (
                    <p className="text-xs text-[#252525]/65">
                      No quotation issued yet. Our team will share an itemized
                      quotation once your enquiry is reviewed.
                    </p>
                  ) : (
                    quotations.map((q) => {
                      const remaining = Math.max(
                        0,
                        q.total_inr - selectedBooking.total_paid_inr
                      );
                      const advanceRemaining = Math.max(
                        0,
                        q.advance_amount_inr - selectedBooking.advance_paid_inr
                      );
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl border border-[#C8A96B]/40 bg-white p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-[#651B2D]">
                              {q.quotation_number}
                            </span>
                            <span className="text-xs font-semibold">
                              Total: ₹{q.total_inr.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <div className="space-y-1 text-xs">
                            {(q.items || []).map((item) => (
                              <div
                                key={item.id}
                                className="flex justify-between text-[#252525]/80"
                              >
                                <span>
                                  {item.item_title} × {item.quantity}
                                </span>
                                <span>
                                  ₹{item.line_total_inr.toLocaleString("en-IN")}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-2 border-t border-[#C8A96B]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span>
                              Advance Required:{" "}
                              <strong>
                                ₹{q.advance_amount_inr.toLocaleString("en-IN")}
                              </strong>
                            </span>
                            {!razorpayConfigured ? (
                              <span className="text-amber-700 font-medium">
                                Razorpay keys not yet configured by admin
                              </span>
                            ) : (
                              <div className="flex gap-2">
                                {advanceRemaining > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePayment(
                                        selectedBooking,
                                        q,
                                        "advance",
                                        advanceRemaining
                                      )
                                    }
                                    className="rounded-full bg-[#651B2D] px-4 py-1.5 text-xs font-semibold text-white"
                                  >
                                    Pay Advance ₹
                                    {advanceRemaining.toLocaleString("en-IN")}
                                  </button>
                                )}
                                {remaining > 0 && advanceRemaining <= 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handlePayment(
                                        selectedBooking,
                                        q,
                                        "balance",
                                        remaining
                                      )
                                    }
                                    className="rounded-full bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white"
                                  >
                                    Pay Balance ₹
                                    {remaining.toLocaleString("en-IN")}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Status History */}
                <div className="space-y-2">
                  <h3 className="font-serif text-xl font-bold text-[#651B2D]">
                    Status Timeline
                  </h3>
                  <div className="space-y-2">
                    {(selectedBooking.history || []).map((h) => (
                      <div
                        key={h.id}
                        className="flex items-start justify-between gap-3 rounded-xl bg-[#FAF7F0] px-3.5 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[#651B2D]">
                            {h.new_status.replace(/_/g, " ").toUpperCase()}
                          </span>
                          {h.change_reason && (
                            <p className="text-[#252525]/75">{h.change_reason}</p>
                          )}
                        </div>
                        <span className="text-[11px] text-[#252525]/55 shrink-0">
                          {new Date(h.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Cancellation Request */}
                {!["cancelled", "rejected", "completed"].includes(
                  selectedBooking.status
                ) &&
                  !selectedBooking.cancellation_requested && (
                    <div className="border-t border-[#C8A96B]/25 pt-4 space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-800 flex items-center gap-1.5">
                        <XCircle className="h-3.5 w-3.5" />
                        Request Cancellation
                      </h4>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Reason for cancellation or date change..."
                          className="flex-1 rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleRequestCancellation(selectedBooking.id)
                          }
                          className="rounded-full border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                        >
                          Submit Request
                        </button>
                      </div>
                    </div>
                  )}
                {selectedBooking.cancellation_requested && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    Cancellation request logged:{" "}
                    {selectedBooking.cancellation_reason}
                  </p>
                )}
              </div>
            ) : (
              <div className="luxury-card rounded-2xl p-10 text-center text-sm text-[#252525]/65">
                Select a booking on the left to view quotations, payment options,
                and status timeline.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "payments" && (
        <div className="luxury-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Payment History & Receipts
            </h2>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-full border border-[#C8A96B] px-4 py-2 text-xs font-semibold text-[#651B2D]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF Receipts
            </button>
          </div>
          {payments.length === 0 ? (
            <p className="text-sm text-[#252525]/70">No payments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#C8A96B]/30 text-[#651B2D]">
                    <th className="py-2.5 pr-4">Receipt #</th>
                    <th className="py-2.5 pr-4">Booking Ref</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C8A96B]/15">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-mono font-semibold">
                        {p.receipt_number || "Pending"}
                      </td>
                      <td className="py-3 pr-4 font-mono">
                        {p.booking_reference}
                      </td>
                      <td className="py-3 pr-4 uppercase">{p.payment_type}</td>
                      <td className="py-3 pr-4 font-semibold">
                        ₹{p.amount_inr.toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 pr-4 uppercase font-semibold">
                        {p.status}
                      </td>
                      <td className="py-3">
                        {new Date(p.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="luxury-card rounded-2xl p-6 sm:p-8 max-w-xl space-y-4"
        >
          <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
            Customer Profile
          </h2>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
              Full Name
            </label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
              Phone
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
              City
            </label>
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
              Address
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-[#651B2D] px-6 py-2.5 text-xs font-semibold text-white"
          >
            Save Profile
          </button>
        </form>
      )}
    </div>
  );
}
