"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  CreditCard,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  LogOut,
  Plus,
  Settings,
  ShieldAlert,
  Users,
  Utensils,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { BookingStatusBadge } from "@/components/ui/StatusBadge";
import type {
  AuthSessionUser,
  AvailabilitySlot,
  BlockedDate,
  Booking,
  BookingRulesSettings,
  BookingStatus,
  BusinessProfileSettings,
  GalleryCategory,
  GalleryImage,
  HomepageCmsSettings,
  IntegrationStatus,
  PaymentRecord,
  RestaurantMenuCategory,
  RestaurantMenuItem,
  UserRole,
  Venue,
  VenuePackage,
} from "@/types/domain";

type AdminTab =
  | "overview"
  | "bookings"
  | "calendar"
  | "packages"
  | "gallery"
  | "customers"
  | "payments"
  | "cms"
  | "restaurant"
  | "settings";

interface AdminProps {
  user: AuthSessionUser;
  metrics: {
    totalBookings: number;
    newInquiries: number;
    confirmedBookings: number;
    pendingBookings: number;
    cancelledBookings: number;
    revenueCollectedInr: number;
    pendingPaymentsInr: number;
    upcomingEventsCount: number;
  };
  integrations: IntegrationStatus;
  initialBookings: Booking[];
  venues: Venue[];
  slots: AvailabilitySlot[];
  initialBlockedDates: BlockedDate[];
  initialPackages: VenuePackage[];
  galleryCategories: GalleryCategory[];
  initialGalleryImages: GalleryImage[];
  initialCustomers: Array<Record<string, unknown>>;
  initialPayments: PaymentRecord[];
  businessProfile: BusinessProfileSettings;
  homepageCms: HomepageCmsSettings;
  bookingRules: BookingRulesSettings;
  menuCategories: RestaurantMenuCategory[];
  initialMenuItems: RestaurantMenuItem[];
  initialReservations: Array<Record<string, unknown>>;
  initialStaff: Array<{
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
    is_active: boolean;
    created_at: string;
    roles: string[];
  }>;
}

export function AdminDashboardClient(props: AdminProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Bookings state
  const [bookings, setBookings] = useState<Booking[]>(props.initialBookings);
  const [statusFilter, setStatusFilter] = useState("all");
  const [venueFilter, setVenueFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [quoteTitle, setQuoteTitle] = useState("Venue & Banquet Arrangement");
  const [quoteAmount, setQuoteAmount] = useState("75000");
  const [quoteAdvance, setQuoteAdvance] = useState("25000");

  // Calendar state
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>(
    props.initialBlockedDates
  );
  const [calendarView, setCalendarView] = useState<"month" | "week" | "day">(
    "month"
  );
  const [blockVenueId, setBlockVenueId] = useState(props.venues[0]?.id || "");
  const [blockDateVal, setBlockDateVal] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [blockSlotId, setBlockSlotId] = useState("");
  const [blockReason, setBlockReason] = useState("Private Event / Maintenance");

  // Packages state
  const [packages, setPackages] = useState<VenuePackage[]>(props.initialPackages);
  const [pkgName, setPkgName] = useState("");
  const [pkgPrice, setPkgPrice] = useState("");
  const [pkgPriceLabel, setPkgPriceLabel] = useState("Custom Quotation");
  const [pkgDesc, setPkgDesc] = useState("");

  // Gallery state
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>(
    props.initialGalleryImages
  );
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadCategory, setUploadCategory] = useState(
    props.galleryCategories[0]?.id || ""
  );
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // CMS & Business Profile state
  const [profileForm, setProfileForm] = useState(props.businessProfile);
  const [cmsForm, setCmsForm] = useState(props.homepageCms);
  const [rulesForm, setRulesForm] = useState(props.bookingRules);

  // Restaurant state
  const [menuItems, setMenuItems] = useState<RestaurantMenuItem[]>(
    props.initialMenuItems
  );
  const [dishName, setDishName] = useState("");
  const [dishCat, setDishCat] = useState(props.menuCategories[0]?.id || "");
  const [dishPrice, setDishPrice] = useState("");
  const [dishDesc, setDishDesc] = useState("");

  // Staff state
  const [staffList, setStaffList] = useState(props.initialStaff);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState<UserRole>("booking_manager");

  function flash(msg: string) {
    setError(null);
    setNotice(msg);
  }

  function fail(msg: string) {
    setNotice(null);
    setError(msg);
  }

  async function refreshBookings() {
    const res = await fetch("/api/bookings");
    const d = await res.json();
    if (Array.isArray(d.bookings)) setBookings(d.bookings);
  }

  async function handleStatusAction(
    bookingId: string,
    status: BookingStatus,
    notes?: string
  ) {
    setError(null);
    const res = await fetch(`/api/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        internalAdminNotes: notes,
        changeReason: `Status set to ${status} by ${props.user.fullName}`,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      fail(d.error || "Status update failed");
      return;
    }
    flash(`Booking updated to ${status}`);
    await refreshBookings();
    if (d.booking) setActiveBooking(d.booking);
  }

  async function handleSendQuotation(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBooking) return;
    const res = await fetch("/api/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingId: activeBooking.id,
        discountInr: 0,
        taxInr: 0,
        advanceAmountInr: Number(quoteAdvance || 0),
        items: [
          {
            itemTitle: quoteTitle,
            quantity: 1,
            unitPriceInr: Number(quoteAmount || 0),
          },
        ],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      fail(d.error || "Failed to generate quotation");
      return;
    }
    flash(`Quotation ${d.quotation.quotation_number} sent to customer!`);
    await refreshBookings();
  }

  async function handleBlockDate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        venueId: blockVenueId,
        blockedDate: blockDateVal,
        slotId: blockSlotId || null,
        reason: blockReason,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      fail(d.error || "Failed to block date");
      return;
    }
    flash("Date/slot blocked on calendar.");
    const listRes = await fetch("/api/admin/calendar");
    const listData = await listRes.json();
    if (Array.isArray(listData.blockedDates)) setBlockedDates(listData.blockedDates);
  }

  async function handleUnblock(id: string) {
    await fetch(`/api/admin/calendar?id=${id}`, { method: "DELETE" });
    setBlockedDates(blockedDates.filter((b) => b.id !== id));
    flash("Blocked date removed.");
  }

  async function handleCreatePackage(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/packages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: pkgName,
        description: pkgDesc,
        startingPriceInr: pkgPrice ? Number(pkgPrice) : null,
        priceLabel: pkgPriceLabel,
        isFeatured: false,
        isActive: true,
        services: [],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      fail(d.error || "Failed to save package");
      return;
    }
    flash("Package saved.");
    const pRes = await fetch("/api/admin/packages");
    const pData = await pRes.json();
    if (Array.isArray(pData.packages)) setPackages(pData.packages);
    setPkgName("");
    setPkgDesc("");
    setPkgPrice("");
  }

  async function handleUploadImage(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile || !uploadTitle) {
      fail("Select an image file and enter a title");
      return;
    }
    const fd = new FormData();
    fd.append("file", uploadFile);
    fd.append("title", uploadTitle);
    fd.append("caption", uploadCaption);
    if (uploadCategory) fd.append("categoryId", uploadCategory);

    const res = await fetch("/api/admin/gallery", { method: "POST", body: fd });
    const d = await res.json();
    if (!res.ok) {
      fail(d.error || "Upload failed");
      return;
    }
    flash("Gallery photograph uploaded.");
    const gRes = await fetch("/api/admin/gallery");
    const gData = await gRes.json();
    if (Array.isArray(gData.images)) setGalleryImages(gData.images);
    setUploadTitle("");
    setUploadCaption("");
    setUploadFile(null);
  }

  async function handleDeleteGalleryImage(id: string) {
    await fetch(`/api/admin/gallery?id=${id}`, { method: "DELETE" });
    setGalleryImages(galleryImages.filter((i) => i.id !== id));
    flash("Image removed from gallery.");
  }

  async function handleSaveCms(type: string, payload: Record<string, unknown>) {
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, payload }),
    });
    if (!res.ok) {
      const d = await res.json();
      fail(d.error || "Failed to save settings");
      return;
    }
    flash("Settings saved to database.");
    router.refresh();
  }

  async function handleAddMenuItem(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/restaurant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "menu_item",
        categoryId: dishCat,
        name: dishName,
        description: dishDesc,
        priceInr: dishPrice ? Number(dishPrice) : null,
        priceLabel: dishPrice ? `₹${dishPrice}` : "Price configurable",
        dietaryType: "veg",
        isSignature: false,
        isAvailable: true,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      fail(d.error || "Failed to add dish");
      return;
    }
    flash("Menu item added.");
    const rRes = await fetch("/api/restaurant?all=1");
    const rData = await rRes.json();
    if (Array.isArray(rData.items)) setMenuItems(rData.items);
    setDishName("");
    setDishDesc("");
    setDishPrice("");
  }

  async function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: staffName,
        email: staffEmail,
        password: staffPassword,
        role: staffRole,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      fail(d.error || "Failed to create/assign staff role");
      return;
    }
    flash(`Role ${staffRole} assigned to ${staffEmail}`);
    const sRes = await fetch("/api/admin/staff");
    const sData = await sRes.json();
    if (Array.isArray(sData.staff)) setStaffList(sData.staff);
    setStaffName("");
    setStaffEmail("");
    setStaffPassword("");
  }

  async function handleRemoveStaffRole(userId: string, role: string, email: string) {
    const res = await fetch(
      `/api/admin/staff?userId=${encodeURIComponent(userId)}&role=${encodeURIComponent(role)}`,
      { method: "DELETE" }
    );
    const d = await res.json();
    if (!res.ok) {
      fail(d.error || "Failed to remove role");
      return;
    }
    flash(`Removed ${role} role from ${email}`);
    const sRes = await fetch("/api/admin/staff");
    const sData = await sRes.json();
    if (Array.isArray(sData.staff)) setStaffList(sData.staff);
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const filteredBookings = bookings.filter((b) => {
    if (statusFilter !== "all" && b.status !== statusFilter) return false;
    if (venueFilter !== "all" && b.venue_id !== venueFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        b.booking_reference.toLowerCase().includes(q) ||
        b.customer_name.toLowerCase().includes(q) ||
        b.customer_phone.toLowerCase().includes(q) ||
        b.customer_email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const TABS: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "bookings", label: "Bookings", icon: <FileSpreadsheet className="h-4 w-4" /> },
    { id: "calendar", label: "Calendar", icon: <CalendarDays className="h-4 w-4" /> },
    { id: "packages", label: "Packages", icon: <Layers className="h-4 w-4" /> },
    { id: "gallery", label: "Gallery", icon: <ImageIcon className="h-4 w-4" /> },
    { id: "customers", label: "Customers", icon: <Users className="h-4 w-4" /> },
    { id: "payments", label: "Payments", icon: <CreditCard className="h-4 w-4" /> },
    { id: "cms", label: "CMS & Venue", icon: <Settings className="h-4 w-4" /> },
    { id: "restaurant", label: "Rajpoot Dhaba", icon: <Utensils className="h-4 w-4" /> },
    { id: "settings", label: "Staff & System", icon: <ShieldAlert className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C8A96B]/30 pb-5">
        <div>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C8A96B]">
            Administration Console • {props.user.primaryRole.toUpperCase()}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#651B2D]">
            Rajpoot Lawn Operations
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="/api/bookings/export"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C8A96B] bg-white px-4 py-2 text-xs font-semibold text-[#651B2D]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Bookings CSV
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#651B2D] px-4 py-2 text-xs font-semibold text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-[#651B2D] text-white"
                : "bg-white border border-[#C8A96B]/40 text-[#252525] hover:bg-[#FAF7F0]"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["Total Bookings", props.metrics.totalBookings],
              ["New Inquiries", props.metrics.newInquiries],
              ["Confirmed Events", props.metrics.confirmedBookings],
              ["Pending Pipeline", props.metrics.pendingBookings],
              ["Cancelled / Rejected", props.metrics.cancelledBookings],
              ["Upcoming Confirmed", props.metrics.upcomingEventsCount],
              [
                "Revenue Collected",
                `₹${props.metrics.revenueCollectedInr.toLocaleString("en-IN")}`,
              ],
              [
                "Pending Receivables",
                `₹${props.metrics.pendingPaymentsInr.toLocaleString("en-IN")}`,
              ],
            ].map(([label, val]) => (
              <div key={String(label)} className="luxury-card rounded-2xl p-5">
                <p className="text-xs text-[#252525]/65">{label}</p>
                <p className="mt-1 font-serif text-3xl font-bold text-[#651B2D]">
                  {val}
                </p>
              </div>
            ))}
          </div>

          <div className="luxury-card rounded-2xl p-6 space-y-3">
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Live Integration Status
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div className="rounded-xl bg-[#FAF7F0] p-3.5 border border-[#C8A96B]/30">
                <p className="font-bold text-[#651B2D]">Database Engine</p>
                <p className="mt-1 font-semibold">
                  {props.integrations.database.mode === "supabase"
                    ? "Supabase PostgreSQL"
                    : "Local SQLite Preview"}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF7F0] p-3.5 border border-[#C8A96B]/30">
                <p className="font-bold text-[#651B2D]">Razorpay Gateway</p>
                <p className="mt-1 font-semibold">
                  {props.integrations.razorpay.configured
                    ? "Configured"
                    : "Keys Missing (.env.local)"}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF7F0] p-3.5 border border-[#C8A96B]/30">
                <p className="font-bold text-[#651B2D]">WhatsApp Cloud API</p>
                <p className="mt-1 font-semibold">
                  {props.integrations.whatsapp.configured
                    ? "API Configured"
                    : "Click-to-WhatsApp Fallback"}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF7F0] p-3.5 border border-[#C8A96B]/30">
                <p className="font-bold text-[#651B2D]">Email SMTP</p>
                <p className="mt-1 font-semibold">
                  {props.integrations.email.configured
                    ? "SMTP Configured"
                    : "Credentials Not Set"}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BOOKING MANAGEMENT */}
      {tab === "bookings" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="luxury-card rounded-2xl p-4 flex flex-wrap gap-3">
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ref, name, phone, email..."
                className="flex-1 min-w-[180px] rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              >
                <option value="all">All Statuses</option>
                {[
                  "inquiry",
                  "pending_review",
                  "contacted",
                  "quotation_sent",
                  "awaiting_advance",
                  "confirmed",
                  "completed",
                  "cancelled",
                  "rejected",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={venueFilter}
                onChange={(e) => setVenueFilter(e.target.value)}
                className="rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              >
                <option value="all">All Venues</option>
                {props.venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              {filteredBookings.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setActiveBooking(b);
                    setAdminNotes(b.internal_admin_notes || "");
                  }}
                  className={`w-full text-left luxury-card rounded-2xl p-4 transition ${
                    activeBooking?.id === b.id ? "ring-2 ring-[#651B2D]" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#651B2D]">
                      {b.booking_reference}
                    </span>
                    <BookingStatusBadge status={b.status} />
                  </div>
                  <p className="mt-1 font-serif text-lg font-bold">
                    {b.customer_name} — {b.event_category}
                  </p>
                  <p className="text-xs text-[#252525]/70">
                    {b.event_date} • {b.venue_name} • {b.guest_count} guests •{" "}
                    {b.customer_phone}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            {activeBooking ? (
              <div className="luxury-card rounded-2xl p-6 space-y-5">
                <div>
                  <span className="font-mono text-xs font-bold text-[#C8A96B]">
                    {activeBooking.booking_reference}
                  </span>
                  <h3 className="font-serif text-2xl font-bold text-[#651B2D]">
                    {activeBooking.customer_name}
                  </h3>
                  <p className="text-xs text-[#252525]/75">
                    {activeBooking.customer_phone} • {activeBooking.customer_email}
                  </p>
                  <p className="mt-1 text-xs">
                    Date: <strong>{activeBooking.event_date}</strong> •{" "}
                    {activeBooking.slot_label}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-[#252525]/80 mb-1">
                    Private Internal Admin Notes
                  </label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusAction(activeBooking.id, "confirmed", adminNotes)
                    }
                    className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Approve & Confirm Slot
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusAction(
                        activeBooking.id,
                        "pending_review",
                        adminNotes
                      )
                    }
                    className="rounded-full border border-[#C8A96B] px-3 py-2 text-xs font-semibold text-[#651B2D]"
                  >
                    Mark Review
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusAction(activeBooking.id, "rejected", adminNotes)
                    }
                    className="rounded-full border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                  >
                    Reject
                  </button>
                </div>

                <form
                  onSubmit={handleSendQuotation}
                  className="border-t border-[#C8A96B]/25 pt-4 space-y-3"
                >
                  <h4 className="font-serif text-lg font-bold text-[#651B2D]">
                    Generate & Send Quotation
                  </h4>
                  <input
                    required
                    value={quoteTitle}
                    onChange={(e) => setQuoteTitle(e.target.value)}
                    placeholder="Line item description"
                    className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      required
                      value={quoteAmount}
                      onChange={(e) => setQuoteAmount(e.target.value)}
                      placeholder="Total INR"
                      className="rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      required
                      value={quoteAdvance}
                      onChange={(e) => setQuoteAdvance(e.target.value)}
                      placeholder="Advance INR"
                      className="rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-full bg-[#651B2D] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Issue Quotation to Customer
                  </button>
                </form>
              </div>
            ) : (
              <div className="luxury-card rounded-2xl p-8 text-center text-xs text-[#252525]/65">
                Select any booking to inspect details, update status, or send a
                quotation.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CALENDAR */}
      {tab === "calendar" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 luxury-card rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Block Venue Date / Slot
            </h2>
            <form onSubmit={handleBlockDate} className="space-y-3">
              <select
                value={blockVenueId}
                onChange={(e) => setBlockVenueId(e.target.value)}
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              >
                {props.venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                value={blockDateVal}
                onChange={(e) => setBlockDateVal(e.target.value)}
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              />
              <select
                value={blockSlotId}
                onChange={(e) => setBlockSlotId(e.target.value)}
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              >
                <option value="">Block Entire Day (All Slots)</option>
                {props.slots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <input
                required
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Reason"
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white"
              >
                Block Date on Calendar
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 luxury-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
                Schedule & Blocked Dates
              </h2>
              <div className="flex gap-1">
                {(["month", "week", "day"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setCalendarView(v)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase ${
                      calendarView === v
                        ? "bg-[#651B2D] text-white"
                        : "border border-[#C8A96B]/50"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {blockedDates.map((bd) => (
                <div
                  key={bd.id}
                  className="flex items-center justify-between rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs"
                >
                  <div>
                    <strong className="text-rose-900">{bd.blocked_date}</strong>{" "}
                    — {bd.reason}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnblock(bd.id)}
                    className="text-rose-700 hover:underline font-semibold"
                  >
                    Unblock
                  </button>
                </div>
              ))}
              {blockedDates.length === 0 && (
                <p className="text-xs text-[#252525]/65">
                  No blocked dates configured.
                </p>
              )}
            </div>

            <div className="border-t border-[#C8A96B]/20 pt-4 space-y-2">
              <h3 className="font-semibold text-xs uppercase text-[#651B2D]">
                Upcoming Events ({calendarView} view)
              </h3>
              {bookings
                .filter((b) => !["cancelled", "rejected"].includes(b.status))
                .slice(0, calendarView === "day" ? 3 : calendarView === "week" ? 7 : 15)
                .map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl bg-[#FAF7F0] px-3.5 py-2 text-xs"
                  >
                    <span>
                      <strong>{b.event_date}</strong> — {b.customer_name} (
                      {b.event_category})
                    </span>
                    <BookingStatusBadge status={b.status} />
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PACKAGES */}
      {tab === "packages" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreatePackage}
            className="lg:col-span-5 luxury-card rounded-2xl p-6 space-y-3"
          >
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Add / Update Package
            </h2>
            <input
              required
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              placeholder="Package Name"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <input
              type="number"
              value={pkgPrice}
              onChange={(e) => setPkgPrice(e.target.value)}
              placeholder="Starting Price INR (optional)"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <input
              required
              value={pkgPriceLabel}
              onChange={(e) => setPkgPriceLabel(e.target.value)}
              placeholder="Price Label"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <textarea
              required
              rows={3}
              value={pkgDesc}
              onChange={(e) => setPkgDesc(e.target.value)}
              placeholder="Package details..."
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Save Package
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {packages.map((p) => (
              <div key={p.id} className="luxury-card rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-xl font-bold text-[#651B2D]">
                    {p.name}
                  </h3>
                  <span className="text-xs font-semibold text-[#C8A96B]">
                    {p.starting_price_inr
                      ? `₹${p.starting_price_inr.toLocaleString("en-IN")}`
                      : p.price_label}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#252525]/75">{p.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: GALLERY */}
      {tab === "gallery" && (
        <div className="space-y-6">
          <form
            onSubmit={handleUploadImage}
            className="luxury-card rounded-2xl p-6 grid grid-cols-1 gap-3 sm:grid-cols-4 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold uppercase mb-1">
                Photo File (JPG/PNG/WebP)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase mb-1">
                Title
              </label>
              <input
                required
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                placeholder="Image title"
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase mb-1">
                Category
              </label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              >
                {props.galleryCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Upload Photograph
            </button>
          </form>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {galleryImages.map((img) => (
              <div key={img.id} className="luxury-card rounded-2xl overflow-hidden">
                <img
                  src={img.image_url}
                  alt={img.title}
                  className="h-44 w-full object-cover"
                />
                <div className="p-4 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-xs text-[#651B2D]">
                      {img.title}
                    </p>
                    <p className="text-[11px] text-[#252525]/65">
                      {img.category_name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteGalleryImage(img.id)}
                    className="text-rose-700 hover:text-rose-900 p-1"
                    title="Delete image"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: CUSTOMERS */}
      {tab === "customers" && (
        <div className="luxury-card rounded-2xl p-6 overflow-x-auto">
          <h2 className="font-serif text-2xl font-bold text-[#651B2D] mb-4">
            Customer Directory
          </h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#C8A96B]/30 text-[#651B2D]">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Phone</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2">Bookings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C8A96B]/15">
              {props.initialCustomers.map((c) => (
                <tr key={String(c.id)}>
                  <td className="py-2.5 pr-4 font-semibold">
                    {String(c.full_name)}
                  </td>
                  <td className="py-2.5 pr-4">{String(c.phone)}</td>
                  <td className="py-2.5 pr-4">{String(c.email)}</td>
                  <td className="py-2.5">
                    {Array.isArray(c.bookings) ? c.bookings.length : 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 7: PAYMENTS */}
      {tab === "payments" && (
        <div className="luxury-card rounded-2xl p-6 overflow-x-auto">
          <h2 className="font-serif text-2xl font-bold text-[#651B2D] mb-4">
            Payment Transactions & Receipts
          </h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#C8A96B]/30 text-[#651B2D]">
                <th className="py-2 pr-4">Receipt</th>
                <th className="py-2 pr-4">Booking</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2">Gateway ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C8A96B]/15">
              {props.initialPayments.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-4 font-mono">
                    {p.receipt_number || "—"}
                  </td>
                  <td className="py-2.5 pr-4 font-mono">
                    {p.booking_reference}
                  </td>
                  <td className="py-2.5 pr-4 uppercase">{p.payment_type}</td>
                  <td className="py-2.5 pr-4 font-semibold">
                    ₹{p.amount_inr.toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 pr-4 uppercase">{p.status}</td>
                  <td className="py-2.5 font-mono">
                    {p.razorpay_payment_id || p.razorpay_order_id || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 8: CMS & BUSINESS PROFILE */}
      {tab === "cms" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="luxury-card rounded-2xl p-6 space-y-3">
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Business Contact & Address Settings
            </h2>
            <input
              value={profileForm.address}
              onChange={(e) =>
                setProfileForm({ ...profileForm, address: e.target.value })
              }
              placeholder="Venue Address"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <input
              value={profileForm.primary_phone}
              onChange={(e) =>
                setProfileForm({ ...profileForm, primary_phone: e.target.value })
              }
              placeholder="Primary Phone Number"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <input
              value={profileForm.whatsapp_number}
              onChange={(e) =>
                setProfileForm({
                  ...profileForm,
                  whatsapp_number: e.target.value,
                })
              }
              placeholder="WhatsApp Number (with country code)"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <input
              value={profileForm.contact_email}
              onChange={(e) =>
                setProfileForm({ ...profileForm, contact_email: e.target.value })
              }
              placeholder="Official Contact Email"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <input
              value={profileForm.business_hours}
              onChange={(e) =>
                setProfileForm({ ...profileForm, business_hours: e.target.value })
              }
              placeholder="Business Hours"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                handleSaveCms(
                  "business_profile",
                  profileForm as unknown as Record<string, unknown>
                )
              }
              className="rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Save Business Profile
            </button>
          </div>

          <div className="luxury-card rounded-2xl p-6 space-y-3">
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Homepage Content CMS
            </h2>
            <input
              value={cmsForm.hero_headline}
              onChange={(e) =>
                setCmsForm({ ...cmsForm, hero_headline: e.target.value })
              }
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={cmsForm.hero_subheadline}
              onChange={(e) =>
                setCmsForm({ ...cmsForm, hero_subheadline: e.target.value })
              }
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <input
              value={cmsForm.about_heading}
              onChange={(e) =>
                setCmsForm({ ...cmsForm, about_heading: e.target.value })
              }
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              value={cmsForm.about_body}
              onChange={(e) =>
                setCmsForm({ ...cmsForm, about_body: e.target.value })
              }
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() =>
                handleSaveCms(
                  "homepage_cms",
                  cmsForm as unknown as Record<string, unknown>
                )
              }
              className="rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Save Homepage Content
            </button>
          </div>
        </div>
      )}

      {/* TAB 9: RESTAURANT (RAJPOOT DHABA) */}
      {tab === "restaurant" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddMenuItem}
            className="lg:col-span-5 luxury-card rounded-2xl p-6 space-y-3"
          >
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Add Rajpoot Dhaba Dish
            </h2>
            <select
              value={dishCat}
              onChange={(e) => setDishCat(e.target.value)}
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            >
              {props.menuCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              value={dishName}
              onChange={(e) => setDishName(e.target.value)}
              placeholder="Dish Name"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <input
              type="number"
              value={dishPrice}
              onChange={(e) => setDishPrice(e.target.value)}
              placeholder="Price INR (optional)"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={dishDesc}
              onChange={(e) => setDishDesc(e.target.value)}
              placeholder="Dish description"
              className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-full bg-[#651B2D] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Add Menu Item
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="luxury-card rounded-2xl p-6 space-y-2">
              <h3 className="font-serif text-xl font-bold text-[#651B2D]">
                Menu Items ({menuItems.length})
              </h3>
              {menuItems.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between border-b border-[#C8A96B]/15 py-2 text-xs"
                >
                  <span>
                    <strong>{m.name}</strong> ({m.category_name}) —{" "}
                    {m.price_inr ? `₹${m.price_inr}` : m.price_label}
                  </span>
                </div>
              ))}
            </div>
            <div className="luxury-card rounded-2xl p-6 space-y-2">
              <h3 className="font-serif text-xl font-bold text-[#651B2D]">
                Table Reservations ({props.initialReservations.length})
              </h3>
              {props.initialReservations.map((r) => (
                <div
                  key={String(r.id)}
                  className="rounded-xl bg-[#FAF7F0] px-3 py-2 text-xs"
                >
                  <strong>{String(r.guest_name)}</strong> •{" "}
                  {String(r.reservation_date)} {String(r.time_slot)} • Party of{" "}
                  {String(r.party_size)} ({String(r.phone)})
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 10: STAFF & BOOKING RULES */}
      {tab === "settings" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="luxury-card rounded-2xl p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Add &amp; Remove Admins / Staff
            </h2>
            <form onSubmit={handleAddStaff} className="space-y-3">
              <input
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Admin / Staff Full Name"
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              />
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="Admin / Staff Email"
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              />
              <input
                type="password"
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                placeholder="Password (min 8 chars for new account)"
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              />
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              >
                {props.user.roles.includes("super_admin") && (
                  <option value="super_admin">super_admin</option>
                )}
                <option value="admin">admin</option>
                <option value="booking_manager">booking_manager</option>
                <option value="staff">staff</option>
                <option value="customer">customer</option>
              </select>
              <button
                type="submit"
                className="rounded-full bg-[#651B2D] px-5 py-2 text-xs font-semibold text-white"
              >
                Add Admin / Assign Role
              </button>
            </form>

            <div className="space-y-2 pt-3 border-t border-[#C8A96B]/20">
              {staffList.map((s) => {
                const roles = Array.isArray(s.roles) ? (s.roles as string[]) : [];
                const isSelf = String(s.id) === props.user.id;
                return (
                  <div
                    key={String(s.id)}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#FAF7F0] rounded-xl px-3 py-2.5"
                  >
                    <div>
                      <strong>{String(s.full_name)}</strong>{" "}
                      <span className="text-[#252525]/70">({String(s.email)})</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {roles.map((roleName) => {
                        const canRemove =
                          roleName !== "customer" &&
                          !(
                            isSelf &&
                            (roleName === "super_admin" || roleName === "admin")
                          ) &&
                          (roleName !== "super_admin" ||
                            props.user.roles.includes("super_admin"));
                        return (
                          <span
                            key={roleName}
                            className="inline-flex items-center gap-1 rounded-full bg-white border border-[#C8A96B]/50 px-2.5 py-0.5 font-mono text-[11px] text-[#651B2D] font-semibold"
                          >
                            {roleName}
                            {canRemove && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleRemoveStaffRole(
                                    String(s.id),
                                    roleName,
                                    String(s.email)
                                  )
                                }
                                title={`Remove ${roleName} role`}
                                className="ml-1 text-rose-700 hover:text-rose-900 font-sans font-bold"
                              >
                                ×
                              </button>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="luxury-card rounded-2xl p-6 space-y-3">
            <h2 className="font-serif text-2xl font-bold text-[#651B2D]">
              Booking Rules
            </h2>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={rulesForm.allow_online_inquiries}
                onChange={(e) =>
                  setRulesForm({
                    ...rulesForm,
                    allow_online_inquiries: e.target.checked,
                  })
                }
              />
              Allow Online Booking Inquiries
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={rulesForm.require_admin_confirmation}
                onChange={(e) =>
                  setRulesForm({
                    ...rulesForm,
                    require_admin_confirmation: e.target.checked,
                  })
                }
              />
              Require Admin Approval to Confirm Slot
            </label>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Default Advance Percentage (%)
              </label>
              <input
                type="number"
                value={rulesForm.default_advance_percentage}
                onChange={(e) =>
                  setRulesForm({
                    ...rulesForm,
                    default_advance_percentage: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-[#C8A96B]/50 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                handleSaveCms(
                  "booking_rules",
                  rulesForm as unknown as Record<string, unknown>
                )
              }
              className="rounded-full bg-[#651B2D] px-5 py-2 text-xs font-semibold text-white"
            >
              Save Booking Rules
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
