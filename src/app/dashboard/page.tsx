import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { listBookingsForUser } from "@/lib/services/bookings";
import { listPaymentsForUser } from "@/lib/services/payments";
import { isRazorpayConfigured } from "@/lib/supabase/config";
import { CustomerDashboardClient } from "@/components/dashboard/CustomerDashboardClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Customer Dashboard",
};

export default async function CustomerDashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [bookings, payments] = await Promise.all([
    listBookingsForUser(user),
    listPaymentsForUser(user),
  ]);

  const toPlain = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

  return (
    <CustomerDashboardClient
      user={toPlain(user)}
      initialBookings={toPlain(bookings)}
      initialPayments={toPlain(payments)}
      razorpayConfigured={isRazorpayConfigured()}
    />
  );
}
