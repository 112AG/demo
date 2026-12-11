import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const globalForSqlite = globalThis as unknown as {
  __rajpootSqliteDb?: DatabaseSync;
  __rajpootSqlitePath?: string;
};

export function getSqliteDb(): DatabaseSync {
  const targetPath =
    process.env.SQLITE_DB_PATH ||
    path.join(process.cwd(), "data", "rajpoot-dev.sqlite");

  if (
    globalForSqlite.__rajpootSqliteDb &&
    globalForSqlite.__rajpootSqlitePath === targetPath
  ) {
    return globalForSqlite.__rajpootSqliteDb;
  }

  if (targetPath !== ":memory:") {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  db.exec("PRAGMA foreign_keys = ON;");
  if (targetPath !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }

  initializeSqliteSchema(db);
  seedSqliteDatabase(db);

  globalForSqlite.__rajpootSqliteDb = db;
  globalForSqlite.__rajpootSqlitePath = targetPath;
  return db;
}

export function resetSqliteForTests(newPath?: string) {
  if (globalForSqlite.__rajpootSqliteDb) {
    try {
      globalForSqlite.__rajpootSqliteDb.close();
    } catch {
      // ignore
    }
  }
  globalForSqlite.__rajpootSqliteDb = undefined;
  globalForSqlite.__rajpootSqlitePath = undefined;
  if (newPath) {
    process.env.SQLITE_DB_PATH = newPath;
  }
}

function initializeSqliteSchema(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT,
      avatar_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_roles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'booking_manager', 'staff', 'customer')),
      assigned_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, role)
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE REFERENCES profiles(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      alternate_phone TEXT,
      city TEXT,
      address TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS venues (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tagline TEXT,
      description TEXT NOT NULL,
      venue_type TEXT NOT NULL CHECK (venue_type IN ('lawn', 'banquet_hall', 'mandap_zone', 'combined', 'dining')),
      min_capacity INTEGER,
      max_capacity INTEGER,
      base_price_inr REAL,
      image_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS venue_facilities (
      id TEXT PRIMARY KEY,
      venue_id TEXT REFERENCES venues(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      icon_name TEXT NOT NULL DEFAULT 'Sparkles',
      is_active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS event_types (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      subtitle TEXT,
      description TEXT NOT NULL,
      hero_image_url TEXT,
      highlights TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      event_type_id TEXT REFERENCES event_types(id) ON DELETE SET NULL,
      venue_id TEXT REFERENCES venues(id) ON DELETE SET NULL,
      description TEXT NOT NULL,
      starting_price_inr REAL,
      price_label TEXT NOT NULL DEFAULT 'Custom Quotation',
      guest_range_label TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS package_services (
      id TEXT PRIMARY KEY,
      package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
      service_name TEXT NOT NULL,
      description TEXT,
      is_included INTEGER NOT NULL DEFAULT 1,
      addon_price_inr REAL,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS availability_slots (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      is_full_day INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS blocked_dates (
      id TEXT PRIMARY KEY,
      venue_id TEXT NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
      blocked_date TEXT NOT NULL,
      slot_id TEXT REFERENCES availability_slots(id) ON DELETE CASCADE,
      reason TEXT NOT NULL DEFAULT 'Unavailable',
      created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_blocked_venue_date_slot
      ON blocked_dates (venue_id, blocked_date, COALESCE(slot_id, 'ALL'));

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      booking_reference TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      venue_id TEXT NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
      event_type_id TEXT REFERENCES event_types(id) ON DELETE SET NULL,
      package_id TEXT REFERENCES packages(id) ON DELETE SET NULL,
      slot_id TEXT NOT NULL REFERENCES availability_slots(id) ON DELETE RESTRICT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      event_category TEXT NOT NULL,
      event_date TEXT NOT NULL,
      alternative_date TEXT,
      guest_count INTEGER NOT NULL CHECK (guest_count > 0 AND guest_count <= 20000),
      decoration_requirements TEXT,
      catering_requirements TEXT,
      special_instructions TEXT,
      status TEXT NOT NULL DEFAULT 'inquiry' CHECK (
        status IN (
          'inquiry', 'pending_review', 'contacted', 'quotation_sent',
          'awaiting_advance', 'confirmed', 'completed', 'cancelled', 'rejected'
        )
      ),
      internal_admin_notes TEXT,
      quoted_total_inr REAL,
      advance_required_inr REAL,
      advance_paid_inr REAL NOT NULL DEFAULT 0,
      total_paid_inr REAL NOT NULL DEFAULT 0,
      cancellation_requested INTEGER NOT NULL DEFAULT 0,
      cancellation_reason TEXT,
      confirmed_at TEXT,
      confirmed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_confirmed_booking_venue_date_slot
      ON bookings (venue_id, event_date, slot_id)
      WHERE status = 'confirmed';

    CREATE TABLE IF NOT EXISTS booking_services (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      service_name TEXT NOT NULL,
      service_category TEXT NOT NULL DEFAULT 'addon',
      notes TEXT,
      estimated_price_inr REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS booking_status_history (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      changed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      change_reason TEXT,
      is_internal INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quotations (
      id TEXT PRIMARY KEY,
      quotation_number TEXT NOT NULL UNIQUE,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      subtotal_inr REAL NOT NULL DEFAULT 0,
      discount_inr REAL NOT NULL DEFAULT 0,
      tax_inr REAL NOT NULL DEFAULT 0,
      total_inr REAL NOT NULL DEFAULT 0,
      advance_amount_inr REAL NOT NULL DEFAULT 0,
      valid_until TEXT,
      terms TEXT,
      status TEXT NOT NULL DEFAULT 'sent',
      sent_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS quotation_items (
      id TEXT PRIMARY KEY,
      quotation_id TEXT NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
      item_title TEXT NOT NULL,
      description TEXT,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price_inr REAL NOT NULL,
      line_total_inr REAL NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      receipt_number TEXT UNIQUE,
      booking_id TEXT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
      quotation_id TEXT REFERENCES quotations(id) ON DELETE SET NULL,
      customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
      payment_type TEXT NOT NULL CHECK (payment_type IN ('advance', 'balance', 'refund')),
      provider TEXT NOT NULL DEFAULT 'razorpay',
      razorpay_order_id TEXT UNIQUE,
      razorpay_payment_id TEXT UNIQUE,
      razorpay_signature TEXT,
      amount_inr REAL NOT NULL CHECK (amount_inr > 0),
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'authorized', 'captured', 'failed', 'refunded')),
      failure_reason TEXT,
      refund_reference TEXT,
      verified_at TEXT,
      metadata TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_webhooks (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL DEFAULT 'razorpay',
      event_id TEXT UNIQUE,
      event_type TEXT NOT NULL,
      signature_valid INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      processed INTEGER NOT NULL DEFAULT 0,
      processing_error TEXT,
      received_at TEXT NOT NULL DEFAULT (datetime('now')),
      processed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS gallery_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gallery_images (
      id TEXT PRIMARY KEY,
      category_id TEXT REFERENCES gallery_categories(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      caption TEXT,
      image_url TEXT NOT NULL,
      storage_path TEXT,
      section_tag TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      uploaded_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id TEXT PRIMARY KEY,
      author_name TEXT NOT NULL,
      event_type TEXT NOT NULL,
      event_date_label TEXT,
      rating INTEGER NOT NULL DEFAULT 5,
      quote TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS faqs (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL DEFAULT 'general',
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      subject TEXT,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
      assigned_to TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL,
      channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email', 'internal')),
      event_type TEXT NOT NULL,
      recipient TEXT NOT NULL,
      subject TEXT,
      body TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      provider_response TEXT,
      error_message TEXT,
      sent_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS restaurant_menu_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS restaurant_menu_items (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES restaurant_menu_categories(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      price_inr REAL,
      price_label TEXT NOT NULL DEFAULT 'Available at Dhaba',
      dietary_type TEXT NOT NULL DEFAULT 'veg',
      image_url TEXT,
      is_signature INTEGER NOT NULL DEFAULT 0,
      is_available INTEGER NOT NULL DEFAULT 1,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS restaurant_table_reservations (
      id TEXT PRIMARY KEY,
      guest_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      reservation_date TEXT NOT NULL,
      time_slot TEXT NOT NULL,
      party_size INTEGER NOT NULL,
      special_request TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS business_settings (
      id TEXT PRIMARY KEY,
      setting_key TEXT NOT NULL UNIQUE,
      setting_group TEXT NOT NULL DEFAULT 'general',
      setting_value TEXT NOT NULL DEFAULT '{}',
      updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      actor_role TEXT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedSqliteDatabase(db: DatabaseSync) {
  const venueCount = db.prepare("SELECT COUNT(*) as c FROM venues").get() as { c: number };
  if (venueCount.c > 0) return;

  const id = () => crypto.randomUUID();

  // Venues
  const insertVenue = db.prepare(`
    INSERT INTO venues (id, slug, name, tagline, description, venue_type, min_capacity, max_capacity, base_price_inr, image_url, display_order)
    VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?)
  `);
  const vHall = id();
  const vCourtyard = id();
  const vMandap = id();
  const vFull = id();

  insertVenue.run(
    vHall,
    "grand-banquet-hall",
    "Rajpoot Lawn Grand Banquet Hall",
    "Air-conditioned chandelier banquet hall with royal stage & mandap space",
    "Spacious marble-floored indoor banquet hall equipped with cassette air-conditioning, decorative crystal chandeliers, lounge sofa seating, dedicated mandap pavilion zone, and elevated floral wedding stage.",
    "banquet_hall",
    "/images/banquet-hall.jpg",
    1
  );
  insertVenue.run(
    vCourtyard,
    "royal-courtyard-lawn",
    "Rajpoot Lawn Front Courtyard & Venue Complex",
    "Multi-level hospitality complex with paved courtyard entrance",
    "Modern multi-storey Rajpoot Lawn hospitality complex featuring dual glass entrance doors, paved stone courtyard for baraat welcome, and full event infrastructure.",
    "lawn",
    "/images/hero-exterior.jpg",
    2
  );
  insertVenue.run(
    vMandap,
    "mandap-ceremony-pavilion",
    "Sacred Mandap & Ritual Pavilion",
    "Intimate crimson-draped floral mandap setup inside the main hall",
    "Dedicated ceremony zone tailored for pheras, varmala, and traditional rituals with polished stone reflection floors and bespoke floral canopy draping.",
    "mandap_zone",
    "/images/mandap-gallery.jpg",
    3
  );
  insertVenue.run(
    vFull,
    "full-venue-exclusive",
    "Complete Rajpoot Lawn Complex (Full Venue)",
    "Exclusive full-day booking across courtyard, banquet hall & stage",
    "Reserve the entire Rajpoot Lawn property for grand weddings and multi-function celebrations with seamless guest flow.",
    "combined",
    "/images/venue-corner.jpg",
    4
  );

  // Slots
  const insertSlot = db.prepare(`
    INSERT INTO availability_slots (id, code, label, start_time, end_time, is_full_day, display_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertSlot.run(id(), "morning", "Morning Rituals (08:00 AM - 02:00 PM)", "08:00", "14:00", 0, 1);
  insertSlot.run(id(), "evening", "Evening Grand Celebration (05:00 PM - 11:30 PM)", "17:00", "23:30", 0, 2);
  insertSlot.run(id(), "full_day", "Full Day Exclusive (08:00 AM - 11:30 PM)", "08:00", "23:30", 1, 3);

  // Event Types
  const insertEvent = db.prepare(`
    INSERT INTO event_types (id, slug, name, subtitle, description, hero_image_url, highlights, display_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const events: Array<[string, string, string, string, string, string[]]> = [
    ["wedding", "Royal Weddings", "Sacred rituals, grand stage & timeless hospitality", "Celebrate your wedding ceremony with a dedicated red floral mandap pavilion, elevated couple stage, plush sofa lounges, and full banquet seating at Rajpoot Lawn.", "/images/wedding-stage.jpg", ["Elevated Royal Couple Stage", "Crimson Floral Mandap Setup", "Paved Baraat Welcome Courtyard", "Customizable Catering & Decor"]],
    ["reception", "Grand Receptions", "Evening celebrations under crystal chandeliers", "Host an unforgettable wedding reception in our air-conditioned marble banquet hall with curated seating, stage lighting, and hospitality support.", "/images/banquet-hall.jpg", ["Chandelier Banquet Hall", "VIP Sofa Lounge & Guest Seating", "Floral Stage Backdrop", "On-site Rajpoot Dhaba Culinary Support"]],
    ["engagement", "Engagement & Ring Ceremonies", "Intimate elegance for your new beginning", "Tailored indoor arrangements for ring ceremonies, roka, and sagan functions with stylish seating and photo-ready floral arches.", "/images/mandap-gallery.jpg", ["Floral Arch & Ring Ceremony Stage", "Plush Guest Sofas", "Climate-Controlled Hall", "Flexible Morning & Evening Slots"]],
    ["birthday", "Birthday Celebrations", "Joyful milestone gatherings for every age", "From grand first birthdays to milestone family dinners, Rajpoot Lawn provides a vibrant, comfortable indoor setting with customizable decor.", "/images/hall-seating.jpg", ["Custom Theme Stage & Backdrop", "Family Lounge Seating", "Refreshment & Buffet Arrangements", "Dedicated Event Coordination"]],
    ["anniversary", "Anniversary Galas", "Honouring cherished milestones together", "Celebrate silver, golden, and family anniversaries with warm hospitality, traditional floral elegance, and curated dining.", "/images/venue-corner.jpg", ["Warm Floral Stage Setup", "Comfortable Senior-Friendly Seating", "Indoor Climate Control", "Custom Quotation Packages"]],
    ["corporate", "Corporate Functions & Conferences", "Professional gatherings & annual celebrations", "Host dealer meets, award nights, seminars, and corporate banquets in our spacious hall with flexible theatre or lounge seating.", "/images/hero-exterior.jpg", ["Theatre & Lounge Seating Configurations", "Dedicated Stage Platform", "Convenient Courtyard Access", "Full-Day & Half-Day Slots"]],
  ];
  events.forEach(([slug, name, sub, desc, img, hl], idx) => {
    insertEvent.run(id(), slug, name, sub, desc, img, JSON.stringify(hl), idx + 1);
  });

  // Facilities
  const insertFac = db.prepare(`
    INSERT INTO venue_facilities (id, venue_id, title, description, category, icon_name, display_order)
    VALUES (?, NULL, ?, ?, ?, ?, ?)
  `);
  const facilities: Array<[string, string, string, string]> = [
    ["Climate-Controlled Banquet Hall", "Cassette air-conditioning units across the ceiling ensure year-round comfort for guests.", "comfort", "Wind"],
    ["Royal Floral Wedding Stage", "Elevated stage platform with carved royal seating, floral arch, and twin access steps.", "decor", "Crown"],
    ["Dedicated Mandap Pavilion", "Crimson-draped four-pillar floral mandap setup for traditional wedding rituals.", "ceremony", "Sparkles"],
    ["Lounge Sofa & Banquet Seating", "Combination of cushioned guest sofas and structured banquet chairs across glossy marble flooring.", "seating", "Armchair"],
    ["Crystal Chandelier Lighting", "Multiple ceiling-mounted crystal chandeliers delivering warm, festive illumination.", "ambience", "LampCeiling"],
    ["Paved Front Courtyard", "Wide stone-paved exterior entrance courtyard suitable for guest arrival and processions.", "exterior", "Building2"],
    ["Associated Rajpoot Dhaba Dining", "Adjacent Rajpoot Dhaba culinary wing supporting family dining and event hospitality.", "dining", "UtensilsCrossed"],
    ["Solar-Assisted Power Infrastructure", "Rooftop solar panels visible on the complex supporting reliable venue operations.", "utilities", "Sun"],
  ];
  facilities.forEach(([title, desc, cat, icon], idx) => {
    insertFac.run(id(), title, desc, cat, icon, idx + 1);
  });

  // Packages
  const insertPkg = db.prepare(`
    INSERT INTO packages (id, slug, name, description, starting_price_inr, price_label, guest_range_label, is_featured, display_order)
    VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)
  `);
  const insertPkgSvc = db.prepare(`
    INSERT INTO package_services (id, package_id, service_name, description, is_included, display_order)
    VALUES (?, ?, ?, ?, 1, ?)
  `);

  const p1 = id();
  const p2 = id();
  const p3 = id();
  insertPkg.run(p1, "essential-celebration", "Essential Celebration Package", "Ideal for engagements, birthdays, and intimate family gatherings. Pricing and guest capacity are tailored via custom quotation.", "Custom Quotation (Configure in Admin)", "Configurable Guest Capacity", 0, 1);
  insertPkgSvc.run(id(), p1, "Air-Conditioned Banquet Hall Access", "Climate-controlled indoor hall with chandelier lighting", 1);
  insertPkgSvc.run(id(), p1, "Lounge Sofa & Guest Chair Seating", "Arranged per event layout", 2);

  insertPkg.run(p2, "royal-wedding-signature", "Royal Wedding & Mandap Signature", "Comprehensive banquet hall, elevated couple stage, red floral mandap pavilion, and courtyard welcome access.", "Custom Quotation (Configure in Admin)", "Configurable Guest Capacity", 1, 2);
  insertPkgSvc.run(id(), p2, "Grand Banquet Hall & Courtyard", "Full indoor hall and stone-paved welcome courtyard", 1);
  insertPkgSvc.run(id(), p2, "Elevated Floral Couple Stage", "Carved royal couple sofa set and floral arch", 2);
  insertPkgSvc.run(id(), p2, "Crimson Floral Mandap Pavilion", "Four-pillar draped mandap setup inside the hall", 3);

  insertPkg.run(p3, "grand-full-venue-experience", "Grand Full-Venue Exclusive", "Full-day access to Rajpoot Lawn complex with customizable decor, seating layout, and Rajpoot Dhaba catering coordination.", "Custom Quotation (Configure in Admin)", "Configurable Guest Capacity", 0, 3);
  insertPkgSvc.run(id(), p3, "Full-Day Exclusive Property Access", "Morning through late evening full complex reservation", 1);
  insertPkgSvc.run(id(), p3, "Rajpoot Dhaba Catering Coordination", "Customizable feast planning with our dining wing", 2);

  // Gallery Categories & 7 Original Photos
  const insertCat = db.prepare(`
    INSERT INTO gallery_categories (id, slug, name, description, display_order)
    VALUES (?, ?, ?, ?, ?)
  `);
  const cExt = id(), cHall = id(), cStage = id(), cMandap = id(), cSeat = id(), cRest = id();
  insertCat.run(cExt, "exterior", "Venue Exterior", "Front facade, architecture, and courtyard of Rajpoot Lawn", 1);
  insertCat.run(cHall, "banquet-hall", "Banquet Hall", "Panoramic views of the air-conditioned chandelier hall", 2);
  insertCat.run(cStage, "wedding-stage", "Wedding Stage", "Elevated couple stage and royal seating setups", 3);
  insertCat.run(cMandap, "mandap", "Mandap Pavilion", "Crimson floral mandap arrangements for rituals", 4);
  insertCat.run(cSeat, "seating", "Guest Seating", "Plush sofa lounges and banquet seating arrangements", 5);
  insertCat.run(cRest, "restaurant", "Rajpoot Dhaba", "Associated family restaurant and highway dining wing", 6);

  const insertImg = db.prepare(`
    INSERT INTO gallery_images (id, category_id, title, caption, image_url, section_tag, is_featured, display_order)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
  `);
  insertImg.run(id(), cExt, "Rajpoot Lawn Front Facade", "Modern multi-storey facade with dual glass entrance doors and stone-paved courtyard", "/images/hero-exterior.jpg", "homepage_hero", 1);
  insertImg.run(id(), cExt, "Rajpoot Lawn Architectural View", "Signature Rajpoot Lawn corner signage and grand entrance complex", "/images/venue-corner.jpg", "venue_intro", 2);
  insertImg.run(id(), cHall, "Grand Chandelier Banquet Hall", "Full view of the air-conditioned marble banquet hall facing the stage and mandap", "/images/banquet-hall.jpg", "banquet_hall", 3);
  insertImg.run(id(), cStage, "Decorated Wedding Stage", "Elevated couple stage with royal carved sofa set, floral arch, and twin steps", "/images/wedding-stage.jpg", "wedding_stage", 4);
  insertImg.run(id(), cMandap, "Crimson Floral Mandap", "Traditional red draped mandap pavilion with golden pillars on polished marble floor", "/images/mandap-gallery.jpg", "mandap_gallery", 5);
  insertImg.run(id(), cSeat, "Plush Lounge & Sofa Seating", "Cushioned grey sofas with golden pillows and rear heritage murals inside the hall", "/images/hall-seating.jpg", "seating_section", 6);
  insertImg.run(id(), cRest, "Rajpoot Dhaba Exterior", "Associated Rajpoot Dhaba dining wing for authentic hospitality and family meals", "/images/rajpoot-dhaba.jpg", "restaurant_section", 7);

  // Restaurant Categories (items configurable in admin without fabricated pricing)
  const insertMenuCat = db.prepare(`
    INSERT INTO restaurant_menu_categories (id, slug, name, description, display_order)
    VALUES (?, ?, ?, ?, ?)
  `);
  const mc1 = id(), mc2 = id(), mc3 = id(), mc4 = id();
  insertMenuCat.run(mc1, "starters", "Starters & Tandoor", "Freshly prepared appetizers and tandoori platters (Configure exact dishes & prices in Admin)", 1);
  insertMenuCat.run(mc2, "main-course", "Main Course Specialties", "Traditional North Indian curries, dals, and dhaba signature dishes", 2);
  insertMenuCat.run(mc3, "breads-rice", "Roti, Naan & Biryani", "Artisanal Indian breads and fragrant rice preparations", 3);
  insertMenuCat.run(mc4, "beverages-sweets", "Beverages & Desserts", "Traditional lassi, tea, refreshments, and celebratory sweets", 4);

  const insertMenuItem = db.prepare(`
    INSERT INTO restaurant_menu_items (id, category_id, name, description, price_inr, price_label, dietary_type, is_signature, display_order)
    VALUES (?, ?, ?, ?, NULL, 'Menu price configurable in Admin', ?, 1, ?)
  `);
  insertMenuItem.run(id(), mc1, "Tandoori Platter Selection", "Assorted freshly roasted appetizers served hot from the clay oven.", "veg", 1);
  insertMenuItem.run(id(), mc2, "Rajpoot Dhaba Special Thali", "Wholesome traditional platter featuring signature dhaba curries, dal, breads, and rice.", "veg", 2);
  insertMenuItem.run(id(), mc3, "Assorted Tandoori Breads & Pulao", "Freshly baked naan, tandoori roti, and aromatic jeera pulao.", "veg", 3);
  insertMenuItem.run(id(), mc4, "Traditional Masala Chai & Sweet Lassi", "Signature highway hospitality refreshments served fresh.", "beverage", 4);

  // FAQs
  const insertFaq = db.prepare(`
    INSERT INTO faqs (id, category, question, answer, display_order)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertFaq.run(id(), "booking", "How do I check availability and submit a booking enquiry at Rajpoot Lawn?", "Visit our Contact & Booking page or click Check Availability to select your event category, preferred date, venue zone, and time slot. Once submitted, our team reviews your enquiry and sends a tailored quotation.", 1);
  insertFaq.run(id(), "booking", "Does submitting an enquiry automatically confirm my wedding date?", "No. All online submissions are registered as enquiries first. Dates are officially reserved only after quotation approval, advance payment verification, and confirmation by an authorized Rajpoot Lawn administrator.", 2);
  insertFaq.run(id(), "payments", "How are advance and balance payments handled?", "Once our team issues a quotation in your customer dashboard, you can pay the advance amount securely online via Razorpay (UPI, cards, net banking) or coordinate directly with the office. Official digital receipts are generated upon verification.", 3);
  insertFaq.run(id(), "dining", "Is Rajpoot Dhaba associated with Rajpoot Lawn?", "Yes, Rajpoot Dhaba is our associated dining establishment. You can explore dining highlights and submit table or group dining enquiries via the Restaurant section.", 4);

  // Testimonials (Honest configurable placeholder testimonials note: keep authentic & editable in Admin CMS)
  const insertTest = db.prepare(`
    INSERT INTO testimonials (id, author_name, event_type, event_date_label, rating, quote, is_verified, display_order)
    VALUES (?, ?, ?, ?, 5, ?, 1, ?)
  `);
  insertTest.run(id(), "Verified Wedding Host", "Wedding & Mandap Ceremony", "Editable via Admin CMS", "The chandelier banquet hall, crimson floral mandap, and spacious sofa seating made our family wedding comfortable and memorable for every guest.", 1);
  insertTest.run(id(), "Verified Reception Family", "Evening Reception", "Editable via Admin CMS", "From the paved courtyard welcome to the elevated floral stage and climate-controlled hall, every detail was thoughtfully arranged.", 2);
  insertTest.run(id(), "Verified Celebration Guest", "Engagement & Family Dining", "Editable via Admin CMS", "Having Rajpoot Dhaba hospitality alongside the banquet hall made hosting outstation relatives seamless.", 3);

  // Business Settings
  const insertSetting = db.prepare(`
    INSERT INTO business_settings (id, setting_key, setting_group, setting_value)
    VALUES (?, ?, ?, ?)
  `);
  insertSetting.run(
    id(),
    "business_profile",
    "public_profile",
    JSON.stringify({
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
    })
  );
  insertSetting.run(
    id(),
    "booking_rules",
    "booking_rules",
    JSON.stringify({
      allow_online_inquiries: true,
      require_admin_confirmation: true,
      default_advance_percentage: 25,
      max_days_in_advance: 540,
      auto_check_slot_conflicts: true,
    })
  );
  insertSetting.run(
    id(),
    "homepage_cms",
    "cms",
    JSON.stringify({
      hero_headline: "Celebrate Your Special Moments at Rajpoot Lawn.",
      hero_subheadline:
        "A distinguished wedding venue, chandelier banquet hall, and celebration destination complemented by Rajpoot Dhaba hospitality.",
      about_heading: "Crafted for Grand Celebrations & Intimate Traditions",
      about_body:
        "From sacred wedding rituals beneath our crimson floral mandap to joyous receptions in our climate-controlled banquet hall, Rajpoot Lawn combines thoughtful hospitality with welcoming elegance.",
    })
  );
}
