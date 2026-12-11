import { redirect } from "next/navigation";
import { getCurrentUser, isAdminUser, userHasAnyRole } from "@/lib/auth/session";
import {
  getAdminOverviewMetrics,
  listAllCustomersForAdmin,
  listStaffAndRoles,
} from "@/lib/services/admin";
import { listBlockedDates, listBookingsForUser } from "@/lib/services/bookings";
import {
  getBookingRules,
  getBusinessProfile,
  getHomepageCms,
  listAvailabilitySlots,
  listGalleryCategories,
  listGalleryImages,
  listMenuCategories,
  listMenuItems,
  listPackages,
  listVenues,
} from "@/lib/services/catalog";
import { listPaymentsForUser } from "@/lib/services/payments";
import { getIntegrationStatus, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSqliteDb } from "@/lib/db/sqlite";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Dashboard",
};

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (!isAdminUser(user)) {
    redirect("/dashboard");
  }

  const [
    metrics,
    bookings,
    venues,
    slots,
    blockedDates,
    packages,
    galleryCategories,
    galleryImages,
    customers,
    payments,
    businessProfile,
    homepageCms,
    bookingRules,
    menuCategories,
    menuItems,
  ] = await Promise.all([
    getAdminOverviewMetrics(user),
    listBookingsForUser(user),
    listVenues(true),
    listAvailabilitySlots(true),
    listBlockedDates(),
    listPackages(true),
    listGalleryCategories(),
    listGalleryImages(true),
    listAllCustomersForAdmin(user),
    listPaymentsForUser(user),
    getBusinessProfile(),
    getHomepageCms(),
    getBookingRules(),
    listMenuCategories(),
    listMenuItems(true),
  ]);

  let reservations: Array<Record<string, unknown>> = [];
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("restaurant_table_reservations")
      .select("*")
      .order("reservation_date");
    reservations = data ?? [];
  } else {
    const db = getSqliteDb();
    reservations = db
      .prepare(
        "SELECT * FROM restaurant_table_reservations ORDER BY reservation_date ASC"
      )
      .all() as Array<Record<string, unknown>>;
  }

  const staff = userHasAnyRole(user, ["super_admin", "admin"])
    ? await listStaffAndRoles(user)
    : [];

  const toPlain = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

  return (
    <AdminDashboardClient
      user={toPlain(user)}
      metrics={toPlain(metrics)}
      integrations={toPlain(getIntegrationStatus())}
      initialBookings={toPlain(bookings)}
      venues={toPlain(venues)}
      slots={toPlain(slots)}
      initialBlockedDates={toPlain(blockedDates)}
      initialPackages={toPlain(packages)}
      galleryCategories={toPlain(galleryCategories)}
      initialGalleryImages={toPlain(galleryImages)}
      initialCustomers={toPlain(customers)}
      initialPayments={toPlain(payments)}
      businessProfile={toPlain(businessProfile)}
      homepageCms={toPlain(homepageCms)}
      bookingRules={toPlain(bookingRules)}
      menuCategories={toPlain(menuCategories)}
      initialMenuItems={toPlain(menuItems)}
      initialReservations={toPlain(reservations)}
      initialStaff={toPlain(staff)}
    />
  );
}
