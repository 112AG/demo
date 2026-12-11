import crypto from "node:crypto";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  AvailabilitySlot,
  BookingRulesSettings,
  BusinessProfileSettings,
  ContactMessage,
  EventType,
  FAQ,
  GalleryCategory,
  GalleryImage,
  HomepageCmsSettings,
  RestaurantMenuCategory,
  RestaurantMenuItem,
  TableReservation,
  Testimonial,
  Venue,
  VenueFacility,
  VenuePackage,
} from "@/types/domain";

function toBool(v: unknown): boolean {
  return v === true || v === 1 || v === "1";
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (raw && typeof raw === "object") return raw as T;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export async function getBusinessProfile(): Promise<BusinessProfileSettings> {
  const defaults: BusinessProfileSettings = {
    business_name: "Rajpoot Lawn",
    associated_business: "Rajpoot Dhaba",
    tagline: "Celebrate Your Special Moments at Rajpoot Lawn.",
    address: "Address configurable via Admin Settings",
    city_state: "Location configurable via Admin Settings",
    primary_phone: "",
    secondary_phone: "",
    whatsapp_number: "",
    contact_email: "",
    google_maps_url: "",
    business_hours: "Hours configurable via Admin Settings",
  };

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("business_settings")
      .select("setting_value")
      .eq("setting_key", "business_profile")
      .single();
    return { ...defaults, ...parseJson(data?.setting_value, {}) };
  }

  const db = getSqliteDb();
  const row = db
    .prepare(
      "SELECT setting_value FROM business_settings WHERE setting_key = 'business_profile'"
    )
    .get() as { setting_value: string } | undefined;
  return { ...defaults, ...parseJson(row?.setting_value, {}) };
}

export async function getHomepageCms(): Promise<HomepageCmsSettings> {
  const defaults: HomepageCmsSettings = {
    hero_headline: "Celebrate Your Special Moments at Rajpoot Lawn.",
    hero_subheadline:
      "A distinguished wedding venue, chandelier banquet hall, and celebration destination complemented by Rajpoot Dhaba hospitality.",
    about_heading: "Crafted for Grand Celebrations & Intimate Traditions",
    about_body:
      "From sacred wedding rituals beneath our crimson floral mandap to joyous receptions in our climate-controlled banquet hall, Rajpoot Lawn combines thoughtful hospitality with welcoming elegance.",
  };

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("business_settings")
      .select("setting_value")
      .eq("setting_key", "homepage_cms")
      .single();
    return { ...defaults, ...parseJson(data?.setting_value, {}) };
  }

  const db = getSqliteDb();
  const row = db
    .prepare(
      "SELECT setting_value FROM business_settings WHERE setting_key = 'homepage_cms'"
    )
    .get() as { setting_value: string } | undefined;
  return { ...defaults, ...parseJson(row?.setting_value, {}) };
}

export async function getBookingRules(): Promise<BookingRulesSettings> {
  const defaults: BookingRulesSettings = {
    allow_online_inquiries: true,
    require_admin_confirmation: true,
    default_advance_percentage: 25,
    max_days_in_advance: 540,
    auto_check_slot_conflicts: true,
  };

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("business_settings")
      .select("setting_value")
      .eq("setting_key", "booking_rules")
      .single();
    return { ...defaults, ...parseJson(data?.setting_value, {}) };
  }

  const db = getSqliteDb();
  const row = db
    .prepare(
      "SELECT setting_value FROM business_settings WHERE setting_key = 'booking_rules'"
    )
    .get() as { setting_value: string } | undefined;
  return { ...defaults, ...parseJson(row?.setting_value, {}) };
}

export async function updateBusinessSetting(
  settingKey: string,
  settingGroup: string,
  value: Record<string, unknown>,
  actorId: string
) {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin.from("business_settings").upsert(
      {
        setting_key: settingKey,
        setting_group: settingGroup,
        setting_value: value,
        updated_by: actorId,
      },
      { onConflict: "setting_key" }
    );
    return;
  }

  const db = getSqliteDb();
  const existing = db
    .prepare("SELECT id FROM business_settings WHERE setting_key = ?")
    .get(settingKey) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      "UPDATE business_settings SET setting_value = ?, updated_by = ?, updated_at = datetime('now') WHERE setting_key = ?"
    ).run(JSON.stringify(value), actorId, settingKey);
  } else {
    db.prepare(
      "INSERT INTO business_settings (id, setting_key, setting_group, setting_value, updated_by) VALUES (?, ?, ?, ?, ?)"
    ).run(
      crypto.randomUUID(),
      settingKey,
      settingGroup,
      JSON.stringify(value),
      actorId
    );
  }
}

export async function listVenues(includeInactive = false): Promise<Venue[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let q = admin.from("venues").select("*").order("display_order");
    if (!includeInactive) q = q.eq("is_active", true);
    const { data } = await q;
    return (data ?? []) as Venue[];
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT * FROM venues ${includeInactive ? "" : "WHERE is_active = 1"} ORDER BY display_order ASC`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as Venue),
    is_active: toBool(r.is_active),
  }));
}

export async function listAvailabilitySlots(
  includeInactive = false
): Promise<AvailabilitySlot[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let q = admin.from("availability_slots").select("*").order("display_order");
    if (!includeInactive) q = q.eq("is_active", true);
    const { data } = await q;
    return (data ?? []) as AvailabilitySlot[];
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT * FROM availability_slots ${includeInactive ? "" : "WHERE is_active = 1"} ORDER BY display_order ASC`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as AvailabilitySlot),
    is_full_day: toBool(r.is_full_day),
    is_active: toBool(r.is_active),
  }));
}

export async function listFacilities(): Promise<VenueFacility[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("venue_facilities")
      .select("*")
      .eq("is_active", true)
      .order("display_order");
    return (data ?? []) as VenueFacility[];
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      "SELECT * FROM venue_facilities WHERE is_active = 1 ORDER BY display_order ASC"
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as VenueFacility),
    is_active: toBool(r.is_active),
  }));
}

export async function listEventTypes(): Promise<EventType[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("event_types")
      .select("*")
      .eq("is_active", true)
      .order("display_order");
    return (data ?? []).map((e) => ({
      ...(e as EventType),
      highlights: Array.isArray(e.highlights) ? e.highlights : [],
    }));
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      "SELECT * FROM event_types WHERE is_active = 1 ORDER BY display_order ASC"
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as EventType),
    highlights: parseJson<string[]>(r.highlights, []),
    is_active: toBool(r.is_active),
  }));
}

export async function getEventTypeBySlug(
  slug: string
): Promise<EventType | null> {
  const all = await listEventTypes();
  return all.find((e) => e.slug === slug) ?? null;
}

export async function listPackages(
  includeInactive = false
): Promise<VenuePackage[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let q = admin
      .from("packages")
      .select("*, package_services(*)")
      .order("display_order");
    if (!includeInactive) q = q.eq("is_active", true);
    const { data } = await q;
    return (data ?? []).map((p) => ({
      ...(p as VenuePackage),
      services: (p.package_services ?? []) as VenuePackage["services"],
    }));
  }

  const db = getSqliteDb();
  const pkgs = db
    .prepare(
      `SELECT * FROM packages ${includeInactive ? "" : "WHERE is_active = 1"} ORDER BY display_order ASC`
    )
    .all() as Array<Record<string, unknown>>;
  const services = db
    .prepare("SELECT * FROM package_services ORDER BY display_order ASC")
    .all() as Array<Record<string, unknown>>;

  return pkgs.map((p) => ({
    ...(p as unknown as VenuePackage),
    is_featured: toBool(p.is_featured),
    is_active: toBool(p.is_active),
    services: services
      .filter((s) => s.package_id === p.id)
      .map((s) => ({
        id: String(s.id),
        package_id: String(s.package_id),
        service_name: String(s.service_name),
        description: s.description ? String(s.description) : null,
        is_included: toBool(s.is_included),
        addon_price_inr:
          s.addon_price_inr !== null ? Number(s.addon_price_inr) : null,
        display_order: Number(s.display_order),
      })),
  }));
}

export async function listGalleryCategories(): Promise<GalleryCategory[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("gallery_categories")
      .select("*")
      .eq("is_active", true)
      .order("display_order");
    return (data ?? []) as GalleryCategory[];
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      "SELECT * FROM gallery_categories WHERE is_active = 1 ORDER BY display_order ASC"
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as GalleryCategory),
    is_active: toBool(r.is_active),
  }));
}

export async function listGalleryImages(
  includeInactive = false
): Promise<GalleryImage[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let q = admin
      .from("gallery_images")
      .select("*, gallery_categories(slug, name)")
      .order("display_order");
    if (!includeInactive) q = q.eq("is_active", true);
    const { data } = await q;
    return (data ?? []).map((img) => {
      const cat = img.gallery_categories as
        | { slug?: string; name?: string }
        | null;
      return {
        ...(img as GalleryImage),
        category_slug: cat?.slug,
        category_name: cat?.name,
      };
    });
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT gi.*, gc.slug as category_slug, gc.name as category_name
       FROM gallery_images gi
       LEFT JOIN gallery_categories gc ON gc.id = gi.category_id
       ${includeInactive ? "" : "WHERE gi.is_active = 1"}
       ORDER BY gi.display_order ASC, gi.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as GalleryImage),
    is_featured: toBool(r.is_featured),
    is_active: toBool(r.is_active),
  }));
}

export async function listTestimonials(): Promise<Testimonial[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("testimonials")
      .select("*")
      .eq("is_active", true)
      .order("display_order");
    return (data ?? []) as Testimonial[];
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      "SELECT * FROM testimonials WHERE is_active = 1 ORDER BY display_order ASC"
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as Testimonial),
    is_verified: toBool(r.is_verified),
    is_active: toBool(r.is_active),
  }));
}

export async function listFaqs(): Promise<FAQ[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("faqs")
      .select("*")
      .eq("is_active", true)
      .order("display_order");
    return (data ?? []) as FAQ[];
  }

  const db = getSqliteDb();
  const rows = db
    .prepare("SELECT * FROM faqs WHERE is_active = 1 ORDER BY display_order ASC")
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as FAQ),
    is_active: toBool(r.is_active),
  }));
}

export async function listMenuCategories(): Promise<RestaurantMenuCategory[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data } = await admin
      .from("restaurant_menu_categories")
      .select("*")
      .eq("is_active", true)
      .order("display_order");
    return (data ?? []) as RestaurantMenuCategory[];
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      "SELECT * FROM restaurant_menu_categories WHERE is_active = 1 ORDER BY display_order ASC"
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as RestaurantMenuCategory),
    is_active: toBool(r.is_active),
  }));
}

export async function listMenuItems(
  includeUnavailable = false
): Promise<RestaurantMenuItem[]> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    let q = admin
      .from("restaurant_menu_items")
      .select("*, restaurant_menu_categories(name)")
      .order("display_order");
    if (!includeUnavailable) q = q.eq("is_available", true);
    const { data } = await q;
    return (data ?? []).map((m) => ({
      ...(m as RestaurantMenuItem),
      category_name: (m.restaurant_menu_categories as { name?: string } | null)
        ?.name,
    }));
  }

  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT rmi.*, rmc.name as category_name
       FROM restaurant_menu_items rmi
       LEFT JOIN restaurant_menu_categories rmc ON rmc.id = rmi.category_id
       ${includeUnavailable ? "" : "WHERE rmi.is_available = 1"}
       ORDER BY rmi.display_order ASC, rmi.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    ...(r as unknown as RestaurantMenuItem),
    is_signature: toBool(r.is_signature),
    is_available: toBool(r.is_available),
  }));
}

export async function createContactMessage(input: {
  fullName: string;
  phone: string;
  email?: string;
  subject?: string;
  message: string;
}): Promise<ContactMessage> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from("contact_messages")
      .insert({
        full_name: input.fullName,
        phone: input.phone,
        email: input.email || null,
        subject: input.subject || null,
        message: input.message,
      })
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Failed to save message");
    return data as ContactMessage;
  }

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO contact_messages (id, full_name, phone, email, subject, message)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.fullName,
    input.phone,
    input.email || null,
    input.subject || null,
    input.message
  );
  return db
    .prepare("SELECT * FROM contact_messages WHERE id = ?")
    .get(id) as unknown as ContactMessage;
}

export async function createTableReservation(input: {
  guestName: string;
  phone: string;
  email?: string;
  reservationDate: string;
  timeSlot: string;
  partySize: number;
  specialRequest?: string;
}): Promise<TableReservation> {
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from("restaurant_table_reservations")
      .insert({
        guest_name: input.guestName,
        phone: input.phone,
        email: input.email || null,
        reservation_date: input.reservationDate,
        time_slot: input.timeSlot,
        party_size: input.partySize,
        special_request: input.specialRequest || null,
      })
      .select("*")
      .single();
    if (error || !data)
      throw new Error(error?.message ?? "Failed to create table reservation");
    return data as TableReservation;
  }

  const db = getSqliteDb();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO restaurant_table_reservations
      (id, guest_name, phone, email, reservation_date, time_slot, party_size, special_request)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.guestName,
    input.phone,
    input.email || null,
    input.reservationDate,
    input.timeSlot,
    input.partySize,
    input.specialRequest || null
  );
  return db
    .prepare("SELECT * FROM restaurant_table_reservations WHERE id = ?")
    .get(id) as unknown as TableReservation;
}
