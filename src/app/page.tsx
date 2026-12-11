import Link from "next/link";
import {
  CalendarCheck,
  Sparkles,
  CheckCircle2,
  MapPin,
  Phone,
  Clock,
  Star,
  ArrowRight,
  UtensilsCrossed,
  ShieldCheck,
} from "lucide-react";
import {
  getBusinessProfile,
  getHomepageCms,
  listEventTypes,
  listFacilities,
  listGalleryImages,
  listTestimonials,
} from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [cms, profile, eventTypes, facilities, gallery, testimonials] =
    await Promise.all([
      getHomepageCms(),
      getBusinessProfile(),
      listEventTypes(),
      listFacilities(),
      listGalleryImages(),
      listTestimonials(),
    ]);

  return (
    <div>
      {/* 1. HOMEPAGE HERO — Actual Front Facade Photo */}
      <section className="relative min-h-[82vh] flex items-center bg-[#252525] overflow-hidden">
        <img
          src="/images/hero-exterior.jpg"
          alt="Rajpoot Lawn exterior entrance and paved courtyard"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#252525]/90 via-[#651B2D]/75 to-[#252525]/45" />

        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C8A96B]/60 bg-[#252525]/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#C8A96B] backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Rajpoot Lawn & {profile.associated_business}
            </span>
            <h1 className="mt-5 font-serif text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight text-white">
              {cms.hero_headline}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#FAF7F0]/90 leading-relaxed">
              {cms.hero_subheadline}
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-full bg-[#651B2D] border border-[#C8A96B] px-7 py-3.5 text-sm font-semibold text-white shadow-lg hover:bg-[#4B1220] transition"
              >
                <CalendarCheck className="h-4 w-4 text-[#C8A96B]" />
                Book Your Event
              </Link>
              <Link
                href="/book#availability"
                className="inline-flex items-center gap-2 rounded-full bg-[#FAF7F0] px-7 py-3.5 text-sm font-semibold text-[#651B2D] shadow-lg hover:bg-white transition"
              >
                Check Availability
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. VENUE INTRODUCTION / ABOUT SECTION — Corner Architecture Photo */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border-2 border-[#C8A96B]/40 shadow-xl">
              <img
                src="/images/venue-corner.jpg"
                alt="Rajpoot Lawn multi-storey complex exterior"
                className="h-[420px] w-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-6 space-y-5">
            <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
              Welcome to {profile.business_name}
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#651B2D]">
              {cms.about_heading}
            </h2>
            <p className="text-base text-[#252525]/80 leading-relaxed">
              {cms.about_body}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
              <div className="rounded-xl bg-white border border-[#C8A96B]/30 p-4">
                <p className="font-serif text-lg font-bold text-[#651B2D]">
                  Climate-Controlled Hall
                </p>
                <p className="mt-1 text-xs text-[#252525]/75">
                  Cassette AC units, crystal chandeliers & marble flooring
                </p>
              </div>
              <div className="rounded-xl bg-white border border-[#C8A96B]/30 p-4">
                <p className="font-serif text-lg font-bold text-[#651B2D]">
                  Rajpoot Dhaba Wing
                </p>
                <p className="mt-1 text-xs text-[#252525]/75">
                  Associated restaurant & hospitality dining support
                </p>
              </div>
            </div>
            <div className="pt-2">
              <Link
                href="/about"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#651B2D] hover:underline"
              >
                Discover Our Story <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. VENUE HIGHLIGHTS — Banquet Hall, Wedding Stage, Mandap & Seating */}
      <section className="bg-white py-20 border-y border-[#C8A96B]/25">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
              Signature Venue Spaces
            </span>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-[#651B2D]">
              Inside Rajpoot Lawn
            </h2>
            <p className="mt-3 text-sm text-[#252525]/75">
              Authentic spaces photographed at our property — ready for sacred
              weddings, joyful receptions, and family milestones.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
            <div className="luxury-card rounded-2xl overflow-hidden">
              <img
                src="/images/banquet-hall.jpg"
                alt="Rajpoot Lawn Banquet Hall with chandeliers and stage"
                className="h-72 w-full object-cover"
              />
              <div className="p-6">
                <h3 className="font-serif text-2xl font-bold text-[#651B2D]">
                  Grand Banquet Hall
                </h3>
                <p className="mt-2 text-sm text-[#252525]/80">
                  Expansive marble-floored indoor hall featuring multiple
                  chandeliers, ceiling cassette air-conditioning, and full stage
                  visibility.
                </p>
              </div>
            </div>

            <div className="luxury-card rounded-2xl overflow-hidden">
              <img
                src="/images/wedding-stage.jpg"
                alt="Decorated Wedding Stage with royal carved sofa set"
                className="h-72 w-full object-cover"
              />
              <div className="p-6">
                <h3 className="font-serif text-2xl font-bold text-[#651B2D]">
                  Royal Wedding Stage
                </h3>
                <p className="mt-2 text-sm text-[#252525]/80">
                  Elevated stage platform adorned with floral arch backdrops,
                  carved royal couple seating, and dual guest steps.
                </p>
              </div>
            </div>

            <div className="luxury-card rounded-2xl overflow-hidden">
              <img
                src="/images/mandap-gallery.jpg"
                alt="Crimson Floral Mandap Pavilion"
                className="h-72 w-full object-cover"
              />
              <div className="p-6">
                <h3 className="font-serif text-2xl font-bold text-[#651B2D]">
                  Crimson Floral Mandap Pavilion
                </h3>
                <p className="mt-2 text-sm text-[#252525]/80">
                  Dedicated ritual canopy draped in rich crimson fabric and floral
                  garlands for intimate pheras and sacred ceremonies.
                </p>
              </div>
            </div>

            <div className="luxury-card rounded-2xl overflow-hidden">
              <img
                src="/images/hall-seating.jpg"
                alt="Plush Guest Sofa Seating and Heritage Murals"
                className="h-72 w-full object-cover"
              />
              <div className="p-6">
                <h3 className="font-serif text-2xl font-bold text-[#651B2D]">
                  Plush Lounge & Banquet Seating
                </h3>
                <p className="mt-2 text-sm text-[#252525]/80">
                  Comfortable grey cushioned sofas with golden accents paired
                  with banquet chairs and scenic heritage wall murals.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. EVENT CATEGORIES */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
              Curated Celebrations
            </span>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-[#651B2D]">
              Events We Host
            </h2>
          </div>
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#651B2D] hover:underline"
          >
            View All Events <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {eventTypes.map((ev) => (
            <Link
              key={ev.id}
              href={`/events/${ev.slug}`}
              className="luxury-card group rounded-2xl overflow-hidden transition hover:-translate-y-1"
            >
              <div className="h-52 overflow-hidden">
                <img
                  src={ev.hero_image_url || "/images/banquet-hall.jpg"}
                  alt={ev.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5">
                <h3 className="font-serif text-2xl font-bold text-[#651B2D]">
                  {ev.name}
                </h3>
                <p className="mt-1.5 text-xs text-[#252525]/75 line-clamp-2">
                  {ev.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#651B2D]">
                  Explore Details <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 5. ASSOCIATED RESTAURANT SECTION — Rajpoot Dhaba */}
      <section className="bg-[#651B2D] text-[#FAF7F0] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
              <UtensilsCrossed className="h-4 w-4" />
              Associated Dining Destination
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-white">
              {profile.associated_business} Hospitality & Dining
            </h2>
            <p className="text-sm sm:text-base text-[#FAF7F0]/85 leading-relaxed">
              Complementing our wedding venue, Rajpoot Dhaba offers warm
              traditional hospitality for travelling guests, family meals, and
              customized event catering coordination.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/restaurant"
                className="rounded-full bg-[#C8A96B] px-6 py-3 text-sm font-semibold text-[#252525] hover:bg-[#e7d4ac] transition"
              >
                Explore Rajpoot Dhaba Menu & Tables
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border-2 border-[#C8A96B]/60 shadow-2xl">
              <img
                src="/images/rajpoot-dhaba.jpg"
                alt="Rajpoot Dhaba exterior"
                className="h-80 w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6. FACILITIES & WHY CHOOSE US */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
            Venue Amenities
          </span>
          <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-[#651B2D]">
            Facilities & Why Choose Us
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {facilities.map((fac) => (
            <div key={fac.id} className="luxury-card rounded-2xl p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#651B2D]/10 text-[#651B2D]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-serif text-xl font-bold text-[#651B2D]">
                {fac.title}
              </h3>
              <p className="mt-2 text-xs text-[#252525]/75 leading-relaxed">
                {fac.description}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-2xl border border-[#C8A96B]/40 bg-white p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <ShieldCheck className="h-8 w-8 text-[#651B2D] shrink-0" />
            <div>
              <h3 className="font-serif text-2xl font-bold text-[#651B2D]">
                Transparent Booking & Verified Date Protection
              </h3>
              <p className="mt-1 text-sm text-[#252525]/75">
                Real-time slot checking, transparent custom quotations,
                Razorpay-secured advance payments, and zero double-booking
                guarantees.
              </p>
            </div>
          </div>
          <Link
            href="/book"
            className="shrink-0 rounded-full bg-[#651B2D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#4B1220] transition"
          >
            Check Date Availability
          </Link>
        </div>
      </section>

      {/* 7. GALLERY PREVIEW & VERIFIED TESTIMONIALS */}
      <section className="bg-white py-20 border-t border-[#C8A96B]/25">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16">
          <div>
            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
                  Real Venue Photographs
                </span>
                <h2 className="mt-2 font-serif text-3xl font-bold text-[#651B2D]">
                  Venue Gallery
                </h2>
              </div>
              <Link
                href="/gallery"
                className="text-sm font-semibold text-[#651B2D] hover:underline"
              >
                Open Full Gallery →
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
              {gallery.slice(0, 4).map((img) => (
                <Link
                  key={img.id}
                  href="/gallery"
                  className="group relative h-52 overflow-hidden rounded-xl border border-[#C8A96B]/30"
                >
                  <img
                    src={img.image_url}
                    alt={img.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                    <p className="text-xs font-semibold text-white">
                      {img.title}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div>
            <div className="text-center max-w-xl mx-auto">
              <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
                Guest Stories
              </span>
              <h2 className="mt-2 font-serif text-3xl font-bold text-[#651B2D]">
                Verified Testimonials
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {testimonials.map((t) => (
                <div key={t.id} className="luxury-card rounded-2xl p-6">
                  <div className="flex items-center gap-1 text-[#C8A96B]">
                    {Array.from({ length: t.rating }).map((_, idx) => (
                      <Star key={idx} className="h-4 w-4 fill-current" />
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-[#252525]/85 italic leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="mt-4 pt-3 border-t border-[#C8A96B]/20">
                    <p className="font-serif text-lg font-bold text-[#651B2D]">
                      {t.author_name}
                    </p>
                    <p className="text-xs text-[#252525]/65">{t.event_type}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. CONTACT SUMMARY BAND */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="luxury-card rounded-2xl p-8 grid grid-cols-1 gap-6 md:grid-cols-3 items-center">
          <div className="flex items-start gap-3">
            <MapPin className="h-5 w-5 text-[#651B2D] shrink-0 mt-1" />
            <div>
              <h3 className="font-serif text-lg font-bold text-[#651B2D]">
                Venue Location
              </h3>
              <p className="text-xs text-[#252525]/75 mt-1">{profile.address}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="h-5 w-5 text-[#651B2D] shrink-0 mt-1" />
            <div>
              <h3 className="font-serif text-lg font-bold text-[#651B2D]">
                Direct Inquiries
              </h3>
              <p className="text-xs text-[#252525]/75 mt-1">
                {profile.primary_phone || "Phone configurable via Admin Settings"}
              </p>
            </div>
          </div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-[#651B2D] shrink-0 mt-1" />
              <div>
                <h3 className="font-serif text-lg font-bold text-[#651B2D]">
                  Visiting Hours
                </h3>
                <p className="text-xs text-[#252525]/75 mt-1">
                  {profile.business_hours}
                </p>
              </div>
            </div>
            <Link
              href="/contact"
              className="shrink-0 rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4B1220]"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
