export const metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-serif text-4xl font-bold text-[#651B2D]">
        Privacy Policy — Rajpoot Lawn
      </h1>
      <div className="luxury-card rounded-2xl p-8 space-y-4 text-sm text-[#252525]/85 leading-relaxed">
        <p>
          Rajpoot Lawn &amp; Rajpoot Dhaba respect the privacy of every guest,
          family, and corporate organizer using our digital booking and inquiry
          platform.
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          1. Information We Collect
        </h2>
        <p>
          When you register an account, submit an event enquiry, or reserve a
          table, we collect your name, phone number, email address, event date,
          guest count, and event preferences strictly to coordinate venue
          availability, quotations, and hospitality.
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          2. Payment Security
        </h2>
        <p>
          Online payments are processed through Razorpay. Rajpoot Lawn does not
          store raw credit/debit card numbers or UPI PINs on its servers; only
          transaction references, receipts, and cryptographic verification
          records are retained.
        </p>
        <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
          3. Data Isolation &amp; Access Control
        </h2>
        <p>
          Customer portal records are isolated per authenticated account via
          role-based authorization and row-level security policies. Internal
          staff notes remain restricted to authorized venue personnel.
        </p>
      </div>
    </div>
  );
}
