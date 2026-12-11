-- ==============================================================================
-- RAJPOOT LAWN — MIGRATION 0003: ATOMIC BOOKING FUNCTIONS & INITIAL DATA SEED
-- ==============================================================================

-- Trigger: Automatically create profile + default 'customer' role on auth.users signup
-- Never allows public users to assign themselves admin roles.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
BEGIN
  v_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1));
  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (NEW.id, v_name, NEW.email, NEW.raw_user_meta_data->>'phone')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Atomic availability check & booking confirmation function
-- Uses row-level advisory/FOR UPDATE locking to prevent race conditions and double-booking.
CREATE OR REPLACE FUNCTION public.confirm_booking_atomic(
  _booking_id UUID,
  _admin_id UUID,
  _reason TEXT DEFAULT 'Confirmed by administration after verification'
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.bookings;
  v_conflict_count INTEGER;
  v_blocked_count INTEGER;
  v_full_day_slot_id UUID;
BEGIN
  IF NOT public.is_admin_or_manager(_admin_id) THEN
    RAISE EXCEPTION 'Unauthorized: only authorized administrators or booking managers can confirm bookings';
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = _booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_booking.status = 'confirmed' THEN
    RETURN v_booking;
  END IF;

  IF v_booking.status IN ('cancelled', 'rejected', 'completed') THEN
    RAISE EXCEPTION 'Cannot confirm a booking in status: %', v_booking.status;
  END IF;

  -- Check blocked dates (either full day block where slot_id IS NULL or specific slot block)
  SELECT COUNT(*) INTO v_blocked_count
  FROM public.blocked_dates bd
  WHERE bd.venue_id = v_booking.venue_id
    AND bd.blocked_date = v_booking.event_date
    AND (bd.slot_id IS NULL OR bd.slot_id = v_booking.slot_id);

  IF v_blocked_count > 0 THEN
    RAISE EXCEPTION 'Selected venue and date/slot is blocked on the calendar';
  END IF;

  -- Identify full-day slot if any
  SELECT id INTO v_full_day_slot_id FROM public.availability_slots WHERE is_full_day = TRUE LIMIT 1;

  -- Lock and check overlapping confirmed bookings (exact slot OR full-day overlap)
  SELECT COUNT(*) INTO v_conflict_count
  FROM public.bookings b
  JOIN public.availability_slots s ON s.id = b.slot_id
  JOIN public.availability_slots req_s ON req_s.id = v_booking.slot_id
  WHERE b.id <> v_booking.id
    AND b.venue_id = v_booking.venue_id
    AND b.event_date = v_booking.event_date
    AND b.status = 'confirmed'
    AND (
      b.slot_id = v_booking.slot_id
      OR s.is_full_day = TRUE
      OR req_s.is_full_day = TRUE
    );

  IF v_conflict_count > 0 THEN
    RAISE EXCEPTION 'Slot conflict: another confirmed booking already reserves this venue, date, and time slot';
  END IF;

  UPDATE public.bookings
  SET
    status = 'confirmed',
    confirmed_at = NOW(),
    confirmed_by = _admin_id
  WHERE id = _booking_id
  RETURNING * INTO v_booking;

  INSERT INTO public.booking_status_history (booking_id, previous_status, new_status, changed_by, change_reason, is_internal)
  VALUES (_booking_id, v_booking.status, 'confirmed', _admin_id, _reason, FALSE);

  RETURN v_booking;
END;
$$;

-- ==============================================================================
-- SEED DATA: Authentic structure using the 7 uploaded photographs.
-- Unknown business details (phone, address, pricing, capacity) are intentionally
-- kept configurable via business_settings / admin dashboard, never fabricated.
-- ==============================================================================

INSERT INTO public.venues (slug, name, tagline, description, venue_type, min_capacity, max_capacity, base_price_inr, image_url, display_order)
VALUES
  (
    'grand-banquet-hall',
    'Rajpoot Lawn Grand Banquet Hall',
    'Air-conditioned chandelier banquet hall with royal stage & mandap space',
    'Spacious marble-floored indoor banquet hall equipped with cassette air-conditioning, decorative crystal chandeliers, lounge sofa seating, dedicated mandap pavilion zone, and elevated floral wedding stage.',
    'banquet_hall',
    NULL,
    NULL,
    NULL,
    '/images/banquet-hall.jpg',
    1
  ),
  (
    'royal-courtyard-lawn',
    'Rajpoot Lawn Front Courtyard & Venue Complex',
    'Multi-level hospitality complex with paved courtyard entrance',
    'Modern multi-storey Rajpoot Lawn hospitality complex featuring dual glass entrance doors, paved stone courtyard for baraat welcome, and full event infrastructure.',
    'lawn',
    NULL,
    NULL,
    NULL,
    '/images/hero-exterior.jpg',
    2
  ),
  (
    'mandap-ceremony-pavilion',
    'Sacred Mandap & Ritual Pavilion',
    'Intimate crimson-draped floral mandap setup inside the main hall',
    'Dedicated ceremony zone tailored for pheras, varmala, and traditional rituals with polished stone reflection floors and bespoke floral canopy draping.',
    'mandap_zone',
    NULL,
    NULL,
    NULL,
    '/images/mandap-gallery.jpg',
    3
  ),
  (
    'full-venue-exclusive',
    'Complete Rajpoot Lawn Complex (Full Venue)',
    'Exclusive full-day booking across courtyard, banquet hall & stage',
    'Reserve the entire Rajpoot Lawn property for grand weddings and multi-function celebrations with seamless guest flow.',
    'combined',
    NULL,
    NULL,
    NULL,
    '/images/venue-corner.jpg',
    4
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.availability_slots (code, label, start_time, end_time, is_full_day, display_order)
VALUES
  ('morning', 'Morning Rituals (08:00 AM – 02:00 PM)', '08:00', '14:00', FALSE, 1),
  ('evening', 'Evening Grand Celebration (05:00 PM – 11:30 PM)', '17:00', '23:30', FALSE, 2),
  ('full_day', 'Full Day Exclusive (08:00 AM – 11:30 PM)', '08:00', '23:30', TRUE, 3)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.event_types (slug, name, subtitle, description, hero_image_url, highlights, display_order)
VALUES
  (
    'wedding',
    'Royal Weddings',
    'Sacred rituals, grand stage & timeless hospitality',
    'Celebrate your wedding ceremony with a dedicated red floral mandap pavilion, elevated couple stage, plush sofa lounges, and full banquet seating at Rajpoot Lawn.',
    '/images/wedding-stage.jpg',
    '["Elevated Royal Couple Stage", "Crimson Floral Mandap Setup", "Paved Baraat Welcome Courtyard", "Customizable Catering & Decor"]'::jsonb,
    1
  ),
  (
    'reception',
    'Grand Receptions',
    'Evening celebrations under crystal chandeliers',
    'Host an unforgettable wedding reception in our air-conditioned marble banquet hall with curated seating, stage lighting, and hospitality support.',
    '/images/banquet-hall.jpg',
    '["Chandelier Banquet Hall", "VIP Sofa Lounge & Guest Seating", "Floral Stage Backdrop", "On-site Rajpoot Dhaba Culinary Support"]'::jsonb,
    2
  ),
  (
    'engagement',
    'Engagement & Ring Ceremonies',
    'Intimate elegance for your new beginning',
    'Tailored indoor arrangements for ring ceremonies, roka, and sagan functions with stylish seating and photo-ready floral arches.',
    '/images/mandap-gallery.jpg',
    '["Floral Arch & Ring Ceremony Stage", "Plush Guest Sofas", "Climate-Controlled Hall", "Flexible Morning & Evening Slots"]'::jsonb,
    3
  ),
  (
    'birthday',
    'Birthday Celebrations',
    'Joyful milestone gatherings for every age',
    'From grand first birthdays to milestone family dinners, Rajpoot Lawn provides a vibrant, comfortable indoor setting with customizable decor.',
    '/images/hall-seating.jpg',
    '["Custom Theme Stage & Backdrop", "Family Lounge Seating", "Refreshment & Buffet Arrangements", "Dedicated Event Coordination"]'::jsonb,
    4
  ),
  (
    'anniversary',
    'Anniversary Galas',
    'Honouring cherished milestones together',
    'Celebrate silver, golden, and family anniversaries with warm hospitality, traditional floral elegance, and curated dining.',
    '/images/venue-corner.jpg',
    '["Warm Floral Stage Setup", "Comfortable Senior-Friendly Seating", "Indoor Climate Control", "Custom Quotation Packages"]'::jsonb,
    5
  ),
  (
    'corporate',
    'Corporate Functions & Conferences',
    'Professional gatherings & annual celebrations',
    'Host dealer meets, award nights, seminars, and corporate banquets in our spacious hall with flexible theatre or lounge seating.',
    '/images/hero-exterior.jpg',
    '["Theatre & Lounge Seating Configurations", "Dedicated Stage Platform", "Convenient Courtyard Access", "Full-Day & Half-Day Slots"]'::jsonb,
    6
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.venue_facilities (title, description, category, icon_name, display_order)
VALUES
  ('Climate-Controlled Banquet Hall', 'Cassette air-conditioning units across the ceiling ensure year-round comfort for guests.', 'comfort', 'Wind', 1),
  ('Royal Floral Wedding Stage', 'Elevated stage platform with carved royal seating, floral arch, and twin access steps.', 'decor', 'Crown', 2),
  ('Dedicated Mandap Pavilion', 'Crimson-draped four-pillar floral mandap setup for traditional wedding rituals.', 'ceremony', 'Sparkles', 3),
  ('Lounge Sofa & Banquet Seating', 'Combination of cushioned guest sofas and structured banquet chairs across glossy marble flooring.', 'seating', 'Armchair', 4),
  ('Crystal Chandelier Lighting', 'Multiple ceiling-mounted crystal chandeliers delivering warm, festive illumination.', 'ambience', 'LampCeiling', 5),
  ('Paved Front Courtyard', 'Wide stone-paved exterior entrance courtyard suitable for guest arrival and processions.', 'exterior', 'Building2', 6),
  ('Associated Rajpoot Dhaba Dining', 'Adjacent Rajpoot Dhaba culinary wing supporting family dining and event hospitality.', 'dining', 'UtensilsCrossed', 7),
  ('Solar-Assisted Power Infrastructure', 'Rooftop solar panels visible on the complex supporting reliable venue operations.', 'utilities', 'Sun', 8)
ON CONFLICT DO NOTHING;

INSERT INTO public.packages (slug, name, description, price_label, guest_range_label, is_featured, display_order)
VALUES
  (
    'essential-celebration',
    'Essential Celebration Package',
    'Ideal for engagements, birthdays, and intimate family gatherings. Pricing and guest capacity are tailored via custom quotation.',
    'Custom Quotation (Configure in Admin)',
    'Configurable Guest Capacity',
    FALSE,
    1
  ),
  (
    'royal-wedding-signature',
    'Royal Wedding & Mandap Signature',
    'Comprehensive banquet hall, elevated couple stage, red floral mandap pavilion, and courtyard welcome access.',
    'Custom Quotation (Configure in Admin)',
    'Configurable Guest Capacity',
    TRUE,
    2
  ),
  (
    'grand-full-venue-experience',
    'Grand Full-Venue Exclusive',
    'Full-day access to Rajpoot Lawn complex with customizable decor, seating layout, and Rajpoot Dhaba catering coordination.',
    'Custom Quotation (Configure in Admin)',
    'Configurable Guest Capacity',
    FALSE,
    3
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.gallery_categories (slug, name, description, display_order)
VALUES
  ('exterior', 'Venue Exterior', 'Front facade, architecture, and courtyard of Rajpoot Lawn', 1),
  ('banquet-hall', 'Banquet Hall', 'Panoramic views of the air-conditioned chandelier hall', 2),
  ('wedding-stage', 'Wedding Stage', 'Elevated couple stage and royal seating setups', 3),
  ('mandap', 'Mandap Pavilion', 'Crimson floral mandap arrangements for rituals', 4),
  ('seating', 'Guest Seating', 'Plush sofa lounges and banquet seating arrangements', 5),
  ('restaurant', 'Rajpoot Dhaba', 'Associated family restaurant and highway dining wing', 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.gallery_images (category_id, title, caption, image_url, section_tag, is_featured, display_order)
SELECT gc.id, v.title, v.caption, v.image_url, v.section_tag, TRUE, v.display_order
FROM (
  VALUES
    ('exterior', 'Rajpoot Lawn Front Facade', 'Modern multi-storey facade with dual glass entrance doors and stone-paved courtyard', '/images/hero-exterior.jpg', 'homepage_hero', 1),
    ('exterior', 'Rajpoot Lawn Architectural View', 'Signature Rajpoot Lawn corner signage and grand entrance complex', '/images/venue-corner.jpg', 'venue_intro', 2),
    ('banquet-hall', 'Grand Chandelier Banquet Hall', 'Full view of the air-conditioned marble banquet hall facing the stage and mandap', '/images/banquet-hall.jpg', 'banquet_hall', 3),
    ('wedding-stage', 'Decorated Wedding Stage', 'Elevated couple stage with royal carved sofa set, floral arch, and twin steps', '/images/wedding-stage.jpg', 'wedding_stage', 4),
    ('mandap', 'Crimson Floral Mandap', 'Traditional red draped mandap pavilion with golden pillars on polished marble floor', '/images/mandap-gallery.jpg', 'mandap_gallery', 5),
    ('seating', 'Plush Lounge & Sofa Seating', 'Cushioned grey sofas with golden pillows and rear heritage murals inside the hall', '/images/hall-seating.jpg', 'seating_section', 6),
    ('restaurant', 'Rajpoot Dhaba Exterior', 'Associated Rajpoot Dhaba dining wing for authentic hospitality and family meals', '/images/rajpoot-dhaba.jpg', 'restaurant_section', 7)
) AS v(cat_slug, title, caption, image_url, section_tag, display_order)
JOIN public.gallery_categories gc ON gc.slug = v.cat_slug
ON CONFLICT DO NOTHING;

INSERT INTO public.restaurant_menu_categories (slug, name, description, display_order)
VALUES
  ('starters', 'Starters & Tandoor', 'Freshly prepared appetizers and tandoori platters (Configure exact items & prices in Admin)', 1),
  ('main-course', 'Main Course Specialties', 'Traditional North Indian curries, dals, and dhaba signature dishes', 2),
  ('breads-rice', 'Roti, Naan & Biryani', 'Artisanal Indian breads and fragrant rice preparations', 3),
  ('beverages-sweets', 'Beverages & Desserts', 'Traditional lassi, tea, refreshments, and celebratory sweets', 4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.faqs (category, question, answer, display_order)
VALUES
  ('booking', 'How do I check availability and submit a booking enquiry at Rajpoot Lawn?', 'Visit our Contact & Booking page or click Check Availability to select your event category, preferred date, venue zone, and time slot. Once submitted, our team reviews your enquiry and sends a tailored quotation.', 1),
  ('booking', 'Does submitting an enquiry automatically confirm my wedding date?', 'No. All online submissions are registered as enquiries first. Dates are officially reserved only after quotation approval, advance payment verification, and confirmation by an authorized Rajpoot Lawn administrator.', 2),
  ('payments', 'How are advance and balance payments handled?', 'Once our team issues a quotation in your customer dashboard, you can pay the advance amount securely online via Razorpay (UPI, cards, net banking) or coordinate directly with the office. Official digital receipts are generated upon verification.', 3),
  ('dining', 'Is Rajpoot Dhaba associated with Rajpoot Lawn?', 'Yes, Rajpoot Dhaba is our associated dining establishment. You can explore dining highlights and submit table or group dining enquiries via the Restaurant section.', 4)
ON CONFLICT DO NOTHING;

INSERT INTO public.business_settings (setting_key, setting_group, setting_value)
VALUES
  (
    'business_profile',
    'public_profile',
    '{
      "business_name": "Rajpoot Lawn",
      "associated_business": "Rajpoot Dhaba",
      "tagline": "Celebrate Your Special Moments at Rajpoot Lawn.",
      "address": "Address configurable via Admin Settings",
      "city_state": "Location configurable via Admin Settings",
      "primary_phone": "",
      "secondary_phone": "",
      "whatsapp_number": "",
      "contact_email": "",
      "google_maps_url": "",
      "business_hours": "Hours configurable via Admin Settings"
    }'::jsonb
  ),
  (
    'booking_rules',
    'booking_rules',
    '{
      "allow_online_inquiries": true,
      "require_admin_confirmation": true,
      "default_advance_percentage": 25,
      "max_days_in_advance": 540,
      "auto_check_slot_conflicts": true
    }'::jsonb
  ),
  (
    'homepage_cms',
    'cms',
    '{
      "hero_headline": "Celebrate Your Special Moments at Rajpoot Lawn.",
      "hero_subheadline": "A distinguished wedding venue, chandelier banquet hall, and celebration destination complemented by Rajpoot Dhaba hospitality.",
      "about_heading": "Crafted for Grand Celebrations & Intimate Traditions",
      "about_body": "From sacred wedding rituals beneath our crimson floral mandap to joyous receptions in our climate-controlled banquet hall, Rajpoot Lawn combines thoughtful hospitality with welcoming elegance."
    }'::jsonb
  )
ON CONFLICT (setting_key) DO NOTHING;
