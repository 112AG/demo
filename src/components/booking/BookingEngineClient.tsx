"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { bookingInquirySchema } from "@/lib/validation/schemas";
import type {
  AuthSessionUser,
  AvailabilitySlot,
  EventType,
  Venue,
  VenuePackage,
} from "@/types/domain";
import { z } from "zod";

type BookingFormValues = z.input<typeof bookingInquirySchema>;

interface MonthDay {
  date: string;
  confirmedCount: number;
  pendingCount: number;
  blockedCount: number;
  availableSlotsCount: number;
  totalSlotsCount: number;
  status: "available" | "partial" | "unavailable" | "blocked";
}

interface SlotCheckItem {
  slot: AvailabilitySlot;
  available: boolean;
  reason: string | null;
}

const ADDON_SERVICES = [
  "Custom Floral Stage & Mandap Decor",
  "DJ & Sound System",
  "Catering & Live Counters (Rajpoot Dhaba Wing)",
  "Bridal / Guest Lounge Rooms",
  "Lighting & Chandelier Ambience Setup",
  "Photography & Videography Coordination",
];

export function BookingEngineClient({
  venues,
  eventTypes,
  packages,
  user,
  preselectedEvent,
  preselectedPackage,
  whatsappNumber,
}: {
  venues: Venue[];
  eventTypes: EventType[];
  packages: VenuePackage[];
  user: AuthSessionUser | null;
  preselectedEvent?: string;
  preselectedPackage?: string;
  whatsappNumber?: string;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedMonth, setSelectedMonth] = useState(todayStr.slice(0, 7));
  const [monthDays, setMonthDays] = useState<MonthDay[]>([]);
  const [slotChecks, setSlotChecks] = useState<SlotCheckItem[]>([]);
  const [checkingDate, setCheckingDate] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<{
    booking_reference: string;
    event_date: string;
    customer_name: string;
    status: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingInquirySchema),
    defaultValues: {
      customerName: user?.fullName || "",
      customerPhone: user?.phone || "",
      customerEmail: user?.email || "",
      eventCategory: preselectedEvent || eventTypes[0]?.name || "Royal Weddings",
      eventDate: todayStr,
      alternativeDate: "",
      guestCount: 150,
      venueId: venues[0]?.id || "",
      packageId: preselectedPackage || "",
      slotId: "",
      decorationRequirements: "",
      cateringRequirements: "",
      additionalServices: [],
      specialInstructions: "",
    },
  });

  const watchedVenueId = watch("venueId");
  const watchedDate = watch("eventDate");
  const watchedSlotId = watch("slotId");
  const watchedServices = watch("additionalServices") || [];

  useEffect(() => {
    if (!watchedVenueId) return;
    fetch(`/api/availability?month=${selectedMonth}&venueId=${watchedVenueId}`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.days)) setMonthDays(d.days);
      })
      .catch(() => {});
  }, [selectedMonth, watchedVenueId]);

  useEffect(() => {
    if (!watchedVenueId || !watchedDate) return;
    setCheckingDate(true);
    fetch(`/api/availability?date=${watchedDate}&venueId=${watchedVenueId}`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.slots)) {
          setSlotChecks(d.slots);
          const currentValid = d.slots.find(
            (s: SlotCheckItem) => s.slot.id === watchedSlotId && s.available
          );
          if (!currentValid) {
            const firstAvail = d.slots.find((s: SlotCheckItem) => s.available);
            setValue("slotId", firstAvail ? firstAvail.slot.id : "");
          }
        }
      })
      .finally(() => setCheckingDate(false));
  }, [watchedVenueId, watchedDate, setValue, watchedSlotId]);

  function shiftMonth(delta: number) {
    const [y, m] = selectedMonth.split("-").map(Number);
    const dt = new Date(y, m - 1 + delta, 1);
    const next = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    setSelectedMonth(next);
  }

  function toggleAddon(service: string) {
    const exists = watchedServices.includes(service);
    if (exists) {
      setValue(
        "additionalServices",
        watchedServices.filter((s) => s !== service)
      );
    } else {
      setValue("additionalServices", [...watchedServices, service]);
    }
  }

  async function onSubmit(values: BookingFormValues) {
    setSubmitError(null);
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setSubmitError(data.error || "Could not submit inquiry");
      return;
    }
    setCreatedBooking(data.booking);
  }

  if (createdBooking) {
    const waText = encodeURIComponent(
      `Namaste Rajpoot Lawn, I submitted booking inquiry ${createdBooking.booking_reference} for ${createdBooking.event_date}.`
    );
    const cleanWa = (whatsappNumber || "").replace(/\D/g, "");
    const waHref = cleanWa
      ? `https://wa.me/${cleanWa}?text=${waText}`
      : `https://wa.me/?text=${waText}`;

    return (
      <div className="luxury-card rounded-2xl p-8 text-center max-w-2xl mx-auto">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h2 className="mt-5 font-serif text-3xl font-bold text-[#651B2D]">
          Event Inquiry Registered
        </h2>
        <p className="mt-2 text-sm text-[#252525]/80">
          Thank you, <strong>{createdBooking.customer_name}</strong>. Your
          inquiry reference is{" "}
          <span className="font-mono font-bold text-[#651B2D]">
            {createdBooking.booking_reference}
          </span>
          .
        </p>
        <div className="mt-5 rounded-xl bg-[#FAF7F0] border border-[#C8A96B]/40 p-4 text-xs text-[#252525]/80 leading-relaxed">
          <strong>Important:</strong> Submitting an online inquiry does not
          automatically confirm the venue date. Our team will verify your
          requirements, issue a formal quotation in your dashboard, and confirm
          the slot upon advance verification.
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a
            href="/dashboard"
            className="rounded-full bg-[#651B2D] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#4B1220] transition"
          >
            Track in Customer Dashboard
          </a>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-[#C8A96B] px-6 py-2.5 text-sm font-semibold text-[#651B2D] hover:bg-[#FAF7F0] transition"
          >
            Chat on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12" id="availability">
      {/* Left: Availability Calendar & Live Slot Status */}
      <div className="lg:col-span-5 space-y-6">
        <div className="luxury-card rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-2xl font-bold text-[#651B2D] flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[#C8A96B]" />
              Availability Calendar
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="rounded-lg border border-[#C8A96B]/40 p-1.5 hover:bg-[#FAF7F0]"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 text-sm font-semibold text-[#252525]">
                {selectedMonth}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="rounded-lg border border-[#C8A96B]/40 p-1.5 hover:bg-[#FAF7F0]"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <p className="mt-2 text-xs text-[#252525]/70">
            Select a date on the calendar below to check real-time venue slot
            availability.
          </p>

          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
            {monthDays.map((day) => {
              const dayNum = Number(day.date.split("-")[2]);
              const isSelected = day.date === watchedDate;
              const isPast = day.date < todayStr;
              const colorClass =
                day.status === "blocked" || day.status === "unavailable"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : day.status === "partial"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-emerald-50 text-emerald-800 border-emerald-200";

              return (
                <button
                  key={day.date}
                  type="button"
                  disabled={isPast}
                  onClick={() => setValue("eventDate", day.date)}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    isPast
                      ? "bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed"
                      : isSelected
                      ? "bg-[#651B2D] text-white border-[#651B2D] ring-2 ring-[#C8A96B]"
                      : `${colorClass} hover:opacity-85`
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-[#252525]/75">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Available
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Partial Slots
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Reserved / Blocked
            </span>
          </div>
        </div>

        {/* Live Slot Availability for Selected Date */}
        <div className="luxury-card rounded-2xl p-6">
          <h4 className="font-serif text-xl font-bold text-[#651B2D] flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#C8A96B]" />
            Slots for {watchedDate || "Selected Date"}
          </h4>
          {checkingDate ? (
            <p className="mt-3 text-xs text-[#252525]/70">
              Checking live slot availability...
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {slotChecks.map((item) => {
                const selected = watchedSlotId === item.slot.id;
                return (
                  <button
                    key={item.slot.id}
                    type="button"
                    disabled={!item.available}
                    onClick={() => setValue("slotId", item.slot.id)}
                    className={`w-full text-left rounded-xl border p-3.5 transition ${
                      !item.available
                        ? "bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed"
                        : selected
                        ? "bg-[#651B2D]/5 border-[#651B2D] ring-1 ring-[#651B2D]"
                        : "bg-white border-[#C8A96B]/40 hover:bg-[#FAF7F0]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#252525]">
                        {item.slot.label}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          item.available
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {item.available ? "Available" : "Unavailable"}
                      </span>
                    </div>
                    {item.reason && (
                      <p className="mt-1 text-xs text-rose-700">{item.reason}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Event Booking Inquiry Form */}
      <div className="lg:col-span-7">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="luxury-card rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <div className="border-b border-[#C8A96B]/30 pb-4">
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
              Step-by-Step Reservation Request
            </span>
            <h2 className="mt-1 font-serif text-3xl font-bold text-[#651B2D]">
              Submit Event Enquiry
            </h2>
          </div>

          {submitError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Full Name *
              </label>
              <input
                {...register("customerName")}
                placeholder="Your full name"
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              />
              {errors.customerName && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.customerName.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Phone / WhatsApp *
              </label>
              <input
                {...register("customerPhone")}
                placeholder="10-digit mobile number"
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              />
              {errors.customerPhone && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.customerPhone.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                {...register("customerEmail")}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              />
              {errors.customerEmail && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.customerEmail.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Event Category *
              </label>
              <select
                {...register("eventCategory")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              >
                {eventTypes.map((ev) => (
                  <option key={ev.id} value={ev.name}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Preferred Venue Space *
              </label>
              <select
                {...register("venueId")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Package Preference (Optional)
              </label>
              <select
                {...register("packageId")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              >
                <option value="">Custom / Discuss with Team</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Event Date *
              </label>
              <input
                type="date"
                min={todayStr}
                {...register("eventDate")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              />
              {errors.eventDate && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.eventDate.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Alternative Date (Optional)
              </label>
              <input
                type="date"
                min={todayStr}
                {...register("alternativeDate")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Estimated Guests *
              </label>
              <input
                type="number"
                min={1}
                max={20000}
                {...register("guestCount")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              />
              {errors.guestCount && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.guestCount.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Selected Time Slot *
              </label>
              <select
                {...register("slotId")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm focus:border-[#651B2D] focus:outline-none"
              >
                <option value="">Choose an available slot</option>
                {slotChecks.map((item) => (
                  <option
                    key={item.slot.id}
                    value={item.slot.id}
                    disabled={!item.available}
                  >
                    {item.slot.label} {item.available ? "" : "(Unavailable)"}
                  </option>
                ))}
              </select>
              {errors.slotId && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.slotId.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-2">
              Additional Services
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ADDON_SERVICES.map((svc) => {
                const checked = watchedServices.includes(svc);
                return (
                  <label
                    key={svc}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs cursor-pointer transition ${
                      checked
                        ? "border-[#651B2D] bg-[#651B2D]/5 text-[#651B2D] font-semibold"
                        : "border-[#C8A96B]/30 bg-white text-[#252525]/80"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAddon(svc)}
                      className="accent-[#651B2D]"
                    />
                    {svc}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Decoration Requirements
              </label>
              <textarea
                rows={2}
                {...register("decorationRequirements")}
                placeholder="Stage floral theme, mandap draping, lighting notes..."
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2 text-sm focus:border-[#651B2D] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
                Catering Requirements
              </label>
              <textarea
                rows={2}
                {...register("cateringRequirements")}
                placeholder="Veg / Jain preferences, Rajpoot Dhaba catering notes..."
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2 text-sm focus:border-[#651B2D] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#252525]/80 mb-1.5">
              Special Instructions
            </label>
            <textarea
              rows={2}
              {...register("specialInstructions")}
              placeholder="Any specific rituals, baraat timing, or accessibility notes..."
              className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2 text-sm focus:border-[#651B2D] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#651B2D] px-6 py-3.5 text-sm font-semibold text-white shadow-md hover:bg-[#4B1220] disabled:opacity-60 transition"
          >
            <Sparkles className="h-4 w-4 text-[#C8A96B]" />
            {isSubmitting ? "Submitting Inquiry..." : "Submit Booking Inquiry"}
          </button>
        </form>
      </div>
    </div>
  );
}
