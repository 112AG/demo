export const metadata = {
  title: "Cancellation Policy",
};

export default function CancellationPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-serif text-4xl font-bold text-[#651B2D]">
        Cancellation Policy — Rajpoot Lawn
      </h1>
      <div className="luxury-card rounded-2xl p-8 space-y-4 text-sm text-[#252525]/85 leading-relaxed">
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          1. Submitting a Cancellation Request
        </h2>
        <p>
          Signed-in customers may submit a cancellation request directly from
          their booking details inside the Customer Dashboard, specifying the
          reason for cancellation or date rescheduling.
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          2. Refunds &amp; Rescheduling
        </h2>
        <p>
          Approved refunds or date transfers are processed by Rajpoot Lawn
          administration according to the terms recorded on your issued
          quotation and logged in your payment history.
        </p>
      </div>
    </div>
  );
}
