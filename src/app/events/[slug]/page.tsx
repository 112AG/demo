import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, CalendarCheck } from "lucide-react";
import { getEventTypeBySlug, listEventTypes } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ev = await getEventTypeBySlug(slug);
  if (!ev) return { title: "Event Not Found" };
  return {
    title: ev.name,
    description: ev.description,
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [ev, allEvents] = await Promise.all([
    getEventTypeBySlug(slug),
    listEventTypes(),
  ]);

  if (!ev) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-14">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
        <div className="lg:col-span-6">
          <img
            src={ev.hero_image_url || "/images/wedding-stage.jpg"}
            alt={ev.name}
            className="rounded-2xl border-2 border-[#C8A96B]/40 shadow-xl h-[400px] w-full object-cover"
          />
        </div>
        <div className="lg:col-span-6 space-y-5">
          <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
            Rajpoot Lawn Celebrations
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
            {ev.name}
          </h1>
          {ev.subtitle && (
            <p className="text-base font-medium text-[#252525]/85">
              {ev.subtitle}
            </p>
          )}
          <p className="text-sm text-[#252525]/80 leading-relaxed">
            {ev.description}
          </p>

          <div className="space-y-2.5 pt-2">
            {ev.highlights.map((item) => (
              <div key={item} className="flex items-center gap-2.5 text-sm">
                <CheckCircle2 className="h-4 w-4 text-[#651B2D] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <Link
              href={`/book?event=${encodeURIComponent(ev.name)}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#651B2D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#4B1220]"
            >
              <CalendarCheck className="h-4 w-4 text-[#C8A96B]" />
              Enquire for {ev.name}
            </Link>
            <Link
              href="/packages"
              className="rounded-full border border-[#C8A96B] px-6 py-3 text-sm font-semibold text-[#651B2D] hover:bg-[#FAF7F0]"
            >
              View Packages
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-[#C8A96B]/25 pt-10">
        <h2 className="font-serif text-2xl font-bold text-[#651B2D] mb-4">
          Other Celebrations at Rajpoot Lawn
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {allEvents
            .filter((x) => x.slug !== ev.slug)
            .map((x) => (
              <Link
                key={x.id}
                href={`/events/${x.slug}`}
                className="rounded-full border border-[#C8A96B]/50 bg-white px-4 py-2 text-xs font-semibold text-[#651B2D] hover:bg-[#FAF7F0]"
              >
                {x.name}
              </Link>
            ))}
        </div>
      </div>
    </div>
  );
}
