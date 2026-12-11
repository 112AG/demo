import { BOOKING_STATUS_LABELS, type BookingStatus } from "@/types/domain";

const STATUS_STYLES: Record<BookingStatus, string> = {
  inquiry: "bg-amber-50 text-amber-800 border-amber-200",
  pending_review: "bg-orange-50 text-orange-800 border-orange-200",
  contacted: "bg-sky-50 text-sky-800 border-sky-200",
  quotation_sent: "bg-indigo-50 text-indigo-800 border-indigo-200",
  awaiting_advance: "bg-purple-50 text-purple-800 border-purple-200",
  confirmed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  completed: "bg-teal-50 text-teal-800 border-teal-200",
  cancelled: "bg-rose-50 text-rose-800 border-rose-200",
  rejected: "bg-stone-100 text-stone-700 border-stone-300",
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        STATUS_STYLES[status] || STATUS_STYLES.inquiry
      }`}
    >
      {BOOKING_STATUS_LABELS[status] || status}
    </span>
  );
}
