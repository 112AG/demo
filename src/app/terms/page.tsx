export const metadata = {
  title: "Terms & Conditions",
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-serif text-4xl font-bold text-[#651B2D]">
        Terms &amp; Conditions — Rajpoot Lawn
      </h1>
      <div className="luxury-card rounded-2xl p-8 space-y-4 text-sm text-[#252525]/85 leading-relaxed">
        <p>
          By accessing the Rajpoot Lawn website and booking portal, you agree to
          the following operational terms governing enquiries, event
          reservations, and property usage.
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          1. Enquiries vs. Confirmed Bookings
        </h2>
        <p>
          Submitting an online inquiry registers your request for review. A
          venue date and time slot are reserved only after quotation approval,
          advance payment verification, and explicit confirmation by authorized
          Rajpoot Lawn management.
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          2. Venue Conduct &amp; Safety
        </h2>
        <p>
          Organizers and guests must adhere to local noise regulations, fire
          safety standards, and venue timing slots specified on the confirmed
          booking record.
        </p>
      </div>
    </div>
  );
}
