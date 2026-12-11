export const metadata = {
  title: "Booking Policy",
};

export default function BookingPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-serif text-4xl font-bold text-[#651B2D]">
        Booking Policy — Rajpoot Lawn
      </h1>
      <div className="luxury-card rounded-2xl p-8 space-y-4 text-sm text-[#252525]/85 leading-relaxed">
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          1. Slot Reservation Rules
        </h2>
        <p>
          Rajpoot Lawn operates with Morning, Evening, and Full-Day slots.
          Confirmed bookings lock the selected venue zone and time slot
          atomically to prevent overlapping reservations.
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          2. Quotations &amp; Advance Payment
        </h2>
        <p>
          Following enquiry review, management issues an itemized quotation
          specifying total charges, advance deposit requirement, and validity
          date. Balance settlement timelines are defined in each quotation.
        </p>
      </div>
    </div>
  );
}
