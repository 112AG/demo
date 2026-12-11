"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UtensilsCrossed, CheckCircle2, Calendar } from "lucide-react";
import { tableReservationSchema } from "@/lib/validation/schemas";
import type { RestaurantMenuCategory, RestaurantMenuItem } from "@/types/domain";
import { z } from "zod";

type ReservationForm = z.input<typeof tableReservationSchema>;

export function RestaurantClient({
  categories,
  items,
}: {
  categories: RestaurantMenuCategory[];
  items: RestaurantMenuItem[];
}) {
  const [selectedCat, setSelectedCat] = useState("all");
  const [reserved, setReserved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered =
    selectedCat === "all"
      ? items
      : items.filter((i) => i.category_id === selectedCat);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReservationForm>({
    resolver: zodResolver(tableReservationSchema),
    defaultValues: {
      partySize: 4,
      timeSlot: "08:00 PM",
      reservationDate: new Date().toISOString().slice(0, 10),
    },
  });

  async function onSubmit(values: ReservationForm) {
    setError(null);
    const res = await fetch("/api/restaurant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not submit table reservation");
      return;
    }
    setReserved(true);
    reset();
  }

  return (
    <div className="space-y-16">
      {/* Menu Section */}
      <div>
        <div className="flex flex-wrap justify-center gap-2 mb-8">
          <button
            type="button"
            onClick={() => setSelectedCat("all")}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
              selectedCat === "all"
                ? "bg-[#651B2D] text-white"
                : "border border-[#C8A96B]/50 bg-white text-[#252525]"
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCat(c.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                selectedCat === c.id
                  ? "bg-[#651B2D] text-white"
                  : "border border-[#C8A96B]/50 bg-white text-[#252525]"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="luxury-card rounded-2xl p-5 flex items-start justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      item.dietary_type === "non_veg"
                        ? "bg-rose-600"
                        : "bg-emerald-600"
                    }`}
                  />
                  <h3 className="font-serif text-xl font-bold text-[#651B2D]">
                    {item.name}
                  </h3>
                </div>
                {item.category_name && (
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C8A96B]">
                    {item.category_name}
                  </p>
                )}
                {item.description && (
                  <p className="text-xs text-[#252525]/75">{item.description}</p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <span className="inline-block rounded-full bg-[#FAF7F0] border border-[#C8A96B]/40 px-3 py-1 text-xs font-semibold text-[#651B2D]">
                  {item.price_inr
                    ? `₹${item.price_inr.toLocaleString("en-IN")}`
                    : item.price_label}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Table Reservation Form */}
      <div className="luxury-card rounded-2xl p-6 sm:p-8 max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-4">
          <UtensilsCrossed className="h-6 w-6 text-[#651B2D]" />
          <div>
            <h2 className="font-serif text-3xl font-bold text-[#651B2D]">
              Reserve a Family Table at Rajpoot Dhaba
            </h2>
            <p className="text-xs text-[#252525]/70">
              Optional table booking for families, travellers, and event guests.
            </p>
          </div>
        </div>

        {reserved && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            Table reservation request submitted! Our Rajpoot Dhaba team will
            confirm shortly.
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                Guest Name *
              </label>
              <input
                {...register("guestName")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
                placeholder="Your name"
              />
              {errors.guestName && (
                <p className="mt-1 text-xs text-rose-600">{errors.guestName.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                Phone *
              </label>
              <input
                {...register("phone")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
                placeholder="Mobile number"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                Date *
              </label>
              <input
                type="date"
                {...register("reservationDate")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                Preferred Time *
              </label>
              <input
                {...register("timeSlot")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
                placeholder="e.g., 08:00 PM"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                Party Size *
              </label>
              <input
                type="number"
                min={1}
                max={50}
                {...register("partySize")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                Special Request
              </label>
              <input
                {...register("specialRequest")}
                className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
                placeholder="Jain thali, family booth..."
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-full bg-[#651B2D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#4B1220]"
          >
            <Calendar className="h-4 w-4 text-[#C8A96B]" />
            {isSubmitting ? "Requesting Table..." : "Request Table Reservation"}
          </button>
        </form>
      </div>
    </div>
  );
}
