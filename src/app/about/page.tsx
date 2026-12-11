import Link from "next/link";
import { getBusinessProfile, getHomepageCms } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About Us",
  description: "Learn about Rajpoot Lawn and our associated Rajpoot Dhaba hospitality.",
};

export default async function AboutPage() {
  const [profile, cms] = await Promise.all([
    getBusinessProfile(),
    getHomepageCms(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-16">
      <div className="text-center max-w-3xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Our Story & Heritage
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          About {profile.business_name}
        </h1>
        <p className="mt-4 text-base text-[#252525]/80 leading-relaxed">
          {cms.about_body}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 items-center">
        <img
          src="/images/venue-corner.jpg"
          alt="Rajpoot Lawn multi-storey hospitality complex"
          className="rounded-2xl border border-[#C8A96B]/40 shadow-lg h-96 w-full object-cover"
        />
        <div className="luxury-card rounded-2xl p-8 space-y-4">
          <h2 className="font-serif text-3xl font-bold text-[#651B2D]">
            {cms.about_heading}
          </h2>
          <p className="text-sm text-[#252525]/80 leading-relaxed">
            Designed to host weddings, receptions, ring ceremonies, milestone
            birthdays, anniversaries, and corporate gatherings, Rajpoot Lawn
            features a spacious chandelier banquet hall, elevated floral couple
            stage, crimson mandap pavilion, and a paved front courtyard.
          </p>
          <p className="text-sm text-[#252525]/80 leading-relaxed">
            Together with our associated dining establishment,{" "}
            <strong>{profile.associated_business}</strong>, we bring warm Indian
            hospitality, organized event coordination, and transparent booking
            service to every family celebration.
          </p>
          <div className="pt-3 flex flex-wrap gap-3">
            <Link
              href="/venue"
              className="rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4B1220]"
            >
              Tour Venue Spaces
            </Link>
            <Link
              href="/book"
              className="rounded-full border border-[#C8A96B] px-5 py-2.5 text-xs font-semibold text-[#651B2D] hover:bg-[#FAF7F0]"
            >
              Book Your Event
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
