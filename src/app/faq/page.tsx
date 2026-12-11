import Link from "next/link";
import { listFaqs } from "@/lib/services/catalog";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Frequently Asked Questions",
};

export default async function FaqPage() {
  const faqs = await listFaqs();

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="text-center">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C8A96B]">
          Guest Information
        </span>
        <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-bold text-[#651B2D]">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="space-y-4">
        {faqs.map((faq) => (
          <div key={faq.id} className="luxury-card rounded-2xl p-6">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C8A96B]">
              {faq.category}
            </span>
            <h2 className="mt-1 font-serif text-xl font-bold text-[#651B2D]">
              {faq.question}
            </h2>
            <p className="mt-2 text-sm text-[#252525]/80 leading-relaxed">
              {faq.answer}
            </p>
          </div>
        ))}
      </div>

      <div className="text-center pt-4">
        <Link
          href="/contact"
          className="rounded-full bg-[#651B2D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#4B1220]"
        >
          Still Have a Question? Contact Us
        </Link>
      </div>
    </div>
  );
}
