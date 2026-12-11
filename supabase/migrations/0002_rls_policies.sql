-- ==============================================================================
-- RAJPOOT LAWN — MIGRATION 0002: ROW LEVEL SECURITY (RLS) & STORAGE POLICIES
-- ==============================================================================

-- Helper functions for role checking (SECURITY DEFINER to avoid recursive RLS)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND ur.role = ANY(_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, ARRAY['super_admin', 'admin', 'booking_manager', 'staff']);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_manager(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, ARRAY['super_admin', 'admin', 'booking_manager']);
$$;

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venue_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.package_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_table_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "profiles_select_own_or_staff" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_staff(auth.uid()));
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin']));

-- USER ROLES (Only super_admin / admin can assign or view all roles; users can read own roles)
CREATE POLICY "user_roles_read_own" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), ARRAY['super_admin', 'admin']));
CREATE POLICY "user_roles_super_admin_manage" ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin']))
  WITH CHECK (public.has_role(auth.uid(), ARRAY['super_admin', 'admin']));

-- CUSTOMERS (Customers isolated to own row)
CREATE POLICY "customers_select_own_or_staff" ON public.customers
  FOR SELECT USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "customers_update_own" ON public.customers
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "customers_staff_manage" ON public.customers
  FOR ALL USING (public.is_admin_or_manager(auth.uid()));

-- PUBLIC READ CATALOG TABLES
CREATE POLICY "public_read_venues" ON public.venues FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_venues" ON public.venues FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_facilities" ON public.venue_facilities FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_facilities" ON public.venue_facilities FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_event_types" ON public.event_types FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_event_types" ON public.event_types FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_packages" ON public.packages FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_packages" ON public.packages FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_package_services" ON public.package_services FOR SELECT USING (TRUE);
CREATE POLICY "admin_manage_package_services" ON public.package_services FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_slots" ON public.availability_slots FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_slots" ON public.availability_slots FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_blocked_dates" ON public.blocked_dates FOR SELECT USING (TRUE);
CREATE POLICY "admin_manage_blocked_dates" ON public.blocked_dates FOR ALL USING (public.is_admin_or_manager(auth.uid()));

-- BOOKINGS (Strict customer isolation; staff can view, managers/admins can update)
CREATE POLICY "bookings_select_own_or_staff" ON public.bookings
  FOR SELECT USING (user_id = auth.uid() OR public.is_staff(auth.uid()));
CREATE POLICY "bookings_insert_authenticated_or_own" ON public.bookings
  FOR INSERT WITH CHECK (user_id IS NULL OR user_id = auth.uid() OR public.is_admin_or_manager(auth.uid()));
CREATE POLICY "bookings_staff_update" ON public.bookings
  FOR UPDATE USING (public.is_admin_or_manager(auth.uid()));

-- BOOKING SERVICES
CREATE POLICY "booking_services_select_own_or_staff" ON public.booking_services
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.bookings b
      WHERE b.id = booking_id AND (b.user_id = auth.uid() OR public.is_staff(auth.uid()))
    )
  );
CREATE POLICY "booking_services_admin_manage" ON public.booking_services
  FOR ALL USING (public.is_admin_or_manager(auth.uid()));

-- BOOKING STATUS HISTORY (Hide internal-only notes from customers)
CREATE POLICY "booking_history_select" ON public.booking_status_history
  FOR SELECT USING (
    public.is_staff(auth.uid())
    OR (
      is_internal = FALSE
      AND EXISTS (
        SELECT 1 FROM public.bookings b
        WHERE b.id = booking_id AND b.user_id = auth.uid()
      )
    )
  );
CREATE POLICY "booking_history_admin_insert" ON public.booking_status_history
  FOR INSERT WITH CHECK (public.is_admin_or_manager(auth.uid()));

-- QUOTATIONS & QUOTATION ITEMS
CREATE POLICY "quotations_select_own_or_staff" ON public.quotations
  FOR SELECT USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.bookings b WHERE b.id = booking_id AND b.user_id = auth.uid()
    )
  );
CREATE POLICY "quotations_admin_manage" ON public.quotations
  FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "quotation_items_select_own_or_staff" ON public.quotation_items
  FOR SELECT USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.quotations q
      JOIN public.bookings b ON b.id = q.booking_id
      WHERE q.id = quotation_id AND b.user_id = auth.uid()
    )
  );
CREATE POLICY "quotation_items_admin_manage" ON public.quotation_items
  FOR ALL USING (public.is_admin_or_manager(auth.uid()));

-- PAYMENTS & WEBHOOKS
CREATE POLICY "payments_select_own_or_staff" ON public.payments
  FOR SELECT USING (
    public.is_staff(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.bookings b WHERE b.id = booking_id AND b.user_id = auth.uid()
    )
  );
CREATE POLICY "payments_admin_manage" ON public.payments
  FOR ALL USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin', 'booking_manager']));

CREATE POLICY "webhooks_admin_only" ON public.payment_webhooks
  FOR SELECT USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin']));

-- GALLERY, TESTIMONIALS, FAQS, RESTAURANT
CREATE POLICY "public_read_gallery_categories" ON public.gallery_categories FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_gallery_categories" ON public.gallery_categories FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_gallery_images" ON public.gallery_images FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_gallery_images" ON public.gallery_images FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_testimonials" ON public.testimonials FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_testimonials" ON public.testimonials FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_faqs" ON public.faqs FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_faqs" ON public.faqs FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_menu_categories" ON public.restaurant_menu_categories FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_menu_categories" ON public.restaurant_menu_categories FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_read_menu_items" ON public.restaurant_menu_items FOR SELECT USING (is_available = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_menu_items" ON public.restaurant_menu_items FOR ALL USING (public.is_admin_or_manager(auth.uid()));

CREATE POLICY "public_insert_table_reservations" ON public.restaurant_table_reservations FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "staff_manage_table_reservations" ON public.restaurant_table_reservations FOR ALL USING (public.is_staff(auth.uid()));

-- CONTACT, NOTIFICATIONS, SETTINGS, AUDIT LOGS
CREATE POLICY "public_insert_contact" ON public.contact_messages FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "staff_manage_contact" ON public.contact_messages FOR ALL USING (public.is_staff(auth.uid()));

CREATE POLICY "staff_read_notifications" ON public.notifications FOR SELECT USING (public.is_staff(auth.uid()));

CREATE POLICY "public_read_public_settings" ON public.business_settings
  FOR SELECT USING (setting_group IN ('public_profile', 'cms', 'booking_rules', 'business_hours') OR public.is_staff(auth.uid()));
CREATE POLICY "admin_manage_settings" ON public.business_settings
  FOR ALL USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin']));

CREATE POLICY "admin_read_audit_logs" ON public.audit_logs
  FOR SELECT USING (public.has_role(auth.uid(), ARRAY['super_admin', 'admin']));

-- STORAGE BUCKET SETUP (for Supabase Storage gallery & restaurant images)
INSERT INTO storage.buckets (id, name, public)
VALUES ('rajpoot-media', 'rajpoot-media', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "public_read_rajpoot_media" ON storage.objects
  FOR SELECT USING (bucket_id = 'rajpoot-media');

CREATE POLICY "staff_upload_rajpoot_media" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'rajpoot-media' AND public.is_admin_or_manager(auth.uid()));

CREATE POLICY "staff_delete_rajpoot_media" ON storage.objects
  FOR DELETE USING (bucket_id = 'rajpoot-media' AND public.is_admin_or_manager(auth.uid()));
