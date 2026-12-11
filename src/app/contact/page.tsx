import Link from "next/link";
import { MapPin, Phone, Mail, Clock, MessageCircle } from "lucide-react";
import { getBusinessProfile } from "@/lib/services/catalog";
import { ContactFormClient } from "@/components/contact/ContactFormClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Contact Us",
  description: "Get in touch with Rajpoot Lawn for venue tours, availability, and bookings.",
};

export default async function ContactPage() {
  const profile = await getBusinessProfile();
  const waClean = (profile.whatsapp_number || profile.primary_phone || "").replace(
    /\D/g,
    ""
  );
  const waUrl = waClean
    ? `https://wa.me/${waClean}?text=${encodeURIComponent("Namaste Rajpoot Lawn, I would like to enquire about an upcoming event.")}`
    : `https://wa.me/?text=${encodeURIComponent("Namaste Rajpoot Lawn, I would like to enquire about an upcoming event.")}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Hospitality Desk
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          Contact {profile.business_name}
        </h1>
        <p className="mt-3 text-sm text-[#252525]/75">
          Schedule a venue walkthrough, discuss custom wedding packages, or
          reach our Rajpoot Dhaba dining team.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-5">
          <div className="luxury-card rounded-2xl p-6 space-y-5">
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Venue Information
            </h2>

            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#651B2D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-[#C8A96B]">
                  Address
                </p>
                <p className="text-sm text-[#252525]">{profile.address}</p>
                <p className="text-xs text-[#252525]/70">{profile.city_state}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-[#651B2D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-[#C8A96B]">
                  Phone
                </p>
                <p className="text-sm text-[#252525]">
                  {profile.primary_phone || "Configurable in Admin Settings"}
                </p>
                {profile.secondary_phone && (
                  <p className="text-xs text-[#252525]/70">
                    {profile.secondary_phone}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-[#651B2D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-[#C8A96B]">
                  Email
                </p>
                <p className="text-sm text-[#252525]">
                  {profile.contact_email || "Configurable in Admin Settings"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-[#651B2D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase text-[#C8A96B]">
                  Business Hours
                </p>
                <p className="text-sm text-[#252525]">{profile.business_hours}</p>
              </div>
            </div>

            <div className="pt-3 flex flex-wrap gap-3">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Enquiry
              </a>
              <Link
                href="/book"
                className="rounded-full border border-[#651B2D] px-5 py-2.5 text-xs font-semibold text-[#651B2D] hover:bg-[#651B2D]/5"
              >
                Check Date Availability
              </Link>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <ContactFormClient />
        </div>
      </div>
    </div>
  );
}
