import Link from "next/link";
import { MapPin, Phone, Mail, Clock, Utensils } from "lucide-react";
import type { BusinessProfileSettings } from "@/types/domain";

export function Footer({
  profile,
}: {
  profile: BusinessProfileSettings | null;
}) {
  const p = profile;

  return (
    <footer className="no-print bg-[#252525] text-[#FAF7F0] border-t-4 border-[#C8A96B]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <h3 className="font-serif text-2xl font-bold text-[#C8A96B] tracking-wide">
              {p?.business_name || "Rajpoot Lawn"}
            </h3>
            <p className="mt-3 text-sm text-[#FAF7F0]/80 leading-relaxed">
              Celebrate your weddings, receptions, engagements, and family
              milestones in our climate-controlled chandelier banquet hall,
              complemented by {p?.associated_business || "Rajpoot Dhaba"}.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#C8A96B]/40 px-3 py-1 text-xs text-[#C8A96B]">
              <Utensils className="h-3.5 w-3.5" />
              Associated: {p?.associated_business || "Rajpoot Dhaba"}
            </div>
          </div>

          <div>
            <h4 className="font-serif text-lg font-semibold text-white">
              Explore Venue
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[#FAF7F0]/75">
              <li><Link href="/about" className="hover:text-[#C8A96B]">About Rajpoot Lawn</Link></li>
              <li><Link href="/venue" className="hover:text-[#C8A96B]">Banquet Hall & Spaces</Link></li>
              <li><Link href="/facilities" className="hover:text-[#C8A96B]">Venue Facilities</Link></li>
              <li><Link href="/events" className="hover:text-[#C8A96B]">Celebrations & Events</Link></li>
              <li><Link href="/packages" className="hover:text-[#C8A96B]">Event Packages</Link></li>
              <li><Link href="/gallery" className="hover:text-[#C8A96B]">Photo Gallery</Link></li>
              <li><Link href="/restaurant" className="hover:text-[#C8A96B]">Rajpoot Dhaba</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-lg font-semibold text-white">
              Booking & Policies
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-[#FAF7F0]/75">
              <li><Link href="/book" className="hover:text-[#C8A96B]">Check Availability & Book</Link></li>
              <li><Link href="/dashboard" className="hover:text-[#C8A96B]">Customer Portal</Link></li>
              <li><Link href="/faq" className="hover:text-[#C8A96B]">FAQs</Link></li>
              <li><Link href="/booking-policy" className="hover:text-[#C8A96B]">Booking Policy</Link></li>
              <li><Link href="/cancellation-policy" className="hover:text-[#C8A96B]">Cancellation Policy</Link></li>
              <li><Link href="/privacy-policy" className="hover:text-[#C8A96B]">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-[#C8A96B]">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-lg font-semibold text-white">
              Venue Contact
            </h4>
            <ul className="mt-3 space-y-3 text-sm text-[#FAF7F0]/80">
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-[#C8A96B] shrink-0 mt-0.5" />
                <span>
                  {p?.address || "Address configurable via Admin Settings"}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-[#C8A96B] shrink-0" />
                <span>
                  {p?.primary_phone || "Phone configurable via Admin Settings"}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-[#C8A96B] shrink-0" />
                <span>
                  {p?.contact_email || "Email configurable via Admin Settings"}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-[#C8A96B] shrink-0" />
                <span>
                  {p?.business_hours || "Hours configurable via Admin Settings"}
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FAF7F0]/60">
          <p>
            © {new Date().getFullYear()} {p?.business_name || "Rajpoot Lawn"} &{" "}
            {p?.associated_business || "Rajpoot Dhaba"}. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/admin" className="hover:text-[#C8A96B]">
              Staff & Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
