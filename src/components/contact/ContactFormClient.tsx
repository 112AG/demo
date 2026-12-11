"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send, CheckCircle2 } from "lucide-react";
import { contactMessageSchema } from "@/lib/validation/schemas";
import { z } from "zod";

type ContactValues = z.infer<typeof contactMessageSchema>;

export function ContactFormClient() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactMessageSchema),
  });

  async function onSubmit(values: ContactValues) {
    setError(null);
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not send message");
      return;
    }
    setSent(true);
    reset();
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="luxury-card rounded-2xl p-6 sm:p-8 space-y-4"
    >
      <h3 className="font-serif text-2xl font-bold text-[#651B2D]">
        Send Us a Message
      </h3>
      {sent && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          Thank you! Your message has been received by the Rajpoot Lawn team.
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
            Full Name *
          </label>
          <input
            {...register("fullName")}
            className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            placeholder="Your name"
          />
          {errors.fullName && (
            <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
          )}
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
            Phone Number *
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
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
            Email (Optional)
          </label>
          <input
            type="email"
            {...register("email")}
            className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
            Subject
          </label>
          <input
            {...register("subject")}
            className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
            placeholder="Venue tour, Wedding enquiry, Catering..."
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
          Message *
        </label>
        <textarea
          rows={4}
          {...register("message")}
          className="w-full rounded-xl border border-[#C8A96B]/50 bg-[#FAF7F0]/50 px-3.5 py-2.5 text-sm"
          placeholder="Tell us about your celebration or question..."
        />
        {errors.message && (
          <p className="mt-1 text-xs text-rose-600">{errors.message.message}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex items-center gap-2 rounded-full bg-[#651B2D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#4B1220] transition"
      >
        <Send className="h-4 w-4 text-[#C8A96B]" />
        {isSubmitting ? "Sending..." : "Send Message"}
      </button>
    </form>
  );
}
