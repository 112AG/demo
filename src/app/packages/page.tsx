import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { listPackages } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Event Packages",
  description: "Explore customizable celebration packages at Rajpoot Lawn.",
};

export default async function PackagesPage() {
  const packages = await listPackages(false);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Tailored Hospitality
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          Celebration Packages
        </h1>
        <p className="mt-3 text-sm text-[#252525]/75">
          All packages are customized around your guest count, date slot, and
          catering or decor preferences. Exact quotations are issued after
          enquiry review.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {packages.map((pkg) => (
          <div
            key={pkg.id}
            className={`luxury-card rounded-2xl p-7 flex flex-col justify-between ${
              pkg.is_featured ? "ring-2 ring-[#C8A96B]" : ""
            }`}
          >
            <div>
              {pkg.is_featured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#651B2D] px-3 py-1 text-[11px] font-semibold text-[#C8A96B] mb-3">
                  <Sparkles className="h-3 w-3" /> Most Requested
                </span>
              )}
              <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
                {pkg.name}
              </h2>
              <p className="mt-2 text-lg font-semibold text-[#C8A96B]">
                {pkg.starting_price_inr
                  ? `Starting ₹${pkg.starting_price_inr.toLocaleString("en-IN")}`
                  : pkg.price_label}
              </p>
              {pkg.guest_range_label && (
                <p className="text-xs text-[#252525]/65 mt-0.5">
                  {pkg.guest_range_label}
                </p>
              )}
              <p className="mt-4 text-sm text-[#252525]/80 leading-relaxed">
                {pkg.description}
              </p>

              <ul className="mt-5 space-y-2.5 border-t border-[#C8A96B]/25 pt-4">
                {(pkg.services ?? []).map((svc) => (
                  <li key={svc.id} className="flex items-start gap-2 text-xs">
                    <Check className="h-4 w-4 text-[#651B2D] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#252525]">
                        {svc.service_name}
                      </span>
                      {svc.description && (
                        <p className="text-[#252525]/65">{svc.description}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <Link
                href={`/book?package=${pkg.id}`}
                className="block w-full text-center rounded-full bg-[#651B2D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#4B1220] transition"
              >
                Request Package Quotation
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
