export type UserRole =
  | "super_admin"
  | "admin"
  | "booking_manager"
  | "staff"
  | "customer";

export const ADMIN_ROLES: UserRole[] = [
  "super_admin",
  "admin",
  "booking_manager",
  "staff",
];

export const MANAGER_ROLES: UserRole[] = [
  "super_admin",
  "admin",
  "booking_manager",
];

export type BookingStatus =
  | "inquiry"
  | "pending_review"
  | "contacted"
  | "quotation_sent"
  | "awaiting_advance"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "rejected";

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  inquiry: "New Inquiry",
  pending_review: "Pending Review",
  contacted: "Contacted",
  quotation_sent: "Quotation Sent",
  awaiting_advance: "Awaiting Advance",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

export interface AuthSessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  roles: UserRole[];
  primaryRole: UserRole;
  authMode: "supabase" | "local_sqlite";
}

export interface Venue {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string;
  venue_type: "lawn" | "banquet_hall" | "mandap_zone" | "combined" | "dining";
  min_capacity: number | null;
  max_capacity: number | null;
  base_price_inr: number | null;
  image_url: string | null;
  is_active: boolean;
  display_order: number;
}

export interface VenueFacility {
  id: string;
  venue_id: string | null;
  title: string;
  description: string;
  category: string;
  icon_name: string;
  is_active: boolean;
  display_order: number;
}

export interface EventType {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
  description: string;
  hero_image_url: string | null;
  highlights: string[];
  is_active: boolean;
  display_order: number;
}

export interface PackageService {
  id: string;
  package_id: string;
  service_name: string;
  description: string | null;
  is_included: boolean;
  addon_price_inr: number | null;
  display_order: number;
}

export interface VenuePackage {
  id: string;
  slug: string;
  name: string;
  event_type_id: string | null;
  venue_id: string | null;
  description: string;
  starting_price_inr: number | null;
  price_label: string;
  guest_range_label: string | null;
  is_featured: boolean;
  is_active: boolean;
  display_order: number;
  services?: PackageService[];
}

export interface AvailabilitySlot {
  id: string;
  code: string;
  label: string;
  start_time: string;
  end_time: string;
  is_full_day: boolean;
  is_active: boolean;
  display_order: number;
}

export interface BlockedDate {
  id: string;
  venue_id: string;
  blocked_date: string;
  slot_id: string | null;
  reason: string;
  created_by: string | null;
  created_at: string;
}

export interface BookingServiceItem {
  id: string;
  booking_id: string;
  service_name: string;
  service_category: string;
  notes: string | null;
  estimated_price_inr: number | null;
}

export interface BookingStatusHistoryItem {
  id: string;
  booking_id: string;
  previous_status: string | null;
  new_status: string;
  changed_by: string | null;
  change_reason: string | null;
  is_internal: boolean;
  created_at: string;
}

export interface Booking {
  id: string;
  booking_reference: string;
  customer_id: string;
  user_id: string | null;
  venue_id: string;
  venue_name?: string;
  event_type_id: string | null;
  package_id: string | null;
  slot_id: string;
  slot_label?: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  event_category: string;
  event_date: string;
  alternative_date: string | null;
  guest_count: number;
  decoration_requirements: string | null;
  catering_requirements: string | null;
  special_instructions: string | null;
  status: BookingStatus;
  internal_admin_notes?: string | null;
  quoted_total_inr: number | null;
  advance_required_inr: number | null;
  advance_paid_inr: number;
  total_paid_inr: number;
  cancellation_requested: boolean;
  cancellation_reason: string | null;
  confirmed_at: string | null;
  confirmed_by: string | null;
  created_at: string;
  updated_at: string;
  services?: BookingServiceItem[];
  history?: BookingStatusHistoryItem[];
}

export interface QuotationItem {
  id: string;
  quotation_id: string;
  item_title: string;
  description: string | null;
  quantity: number;
  unit_price_inr: number;
  line_total_inr: number;
  display_order: number;
}

export interface Quotation {
  id: string;
  quotation_number: string;
  booking_id: string;
  created_by: string | null;
  subtotal_inr: number;
  discount_inr: number;
  tax_inr: number;
  total_inr: number;
  advance_amount_inr: number;
  valid_until: string | null;
  terms: string | null;
  status: "draft" | "sent" | "accepted" | "expired" | "superseded";
  sent_at: string | null;
  created_at: string;
  items?: QuotationItem[];
}

export interface PaymentRecord {
  id: string;
  receipt_number: string | null;
  booking_id: string;
  booking_reference?: string;
  quotation_id: string | null;
  customer_id: string;
  payment_type: "advance" | "balance" | "refund";
  provider: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  amount_inr: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "failed" | "refunded";
  failure_reason: string | null;
  refund_reference: string | null;
  verified_at: string | null;
  created_at: string;
}

export interface GalleryCategory {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
}

export interface GalleryImage {
  id: string;
  category_id: string | null;
  category_slug?: string;
  category_name?: string;
  title: string;
  caption: string | null;
  image_url: string;
  storage_path: string | null;
  section_tag: string | null;
  is_featured: boolean;
  is_active: boolean;
  display_order: number;
}

export interface Testimonial {
  id: string;
  author_name: string;
  event_type: string;
  event_date_label: string | null;
  rating: number;
  quote: string;
  is_verified: boolean;
  is_active: boolean;
  display_order: number;
}

export interface FAQ {
  id: string;
  category: string;
  question: string;
  answer: string;
  is_active: boolean;
  display_order: number;
}

export interface ContactMessage {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  subject: string | null;
  message: string;
  status: "new" | "in_progress" | "resolved";
  created_at: string;
}

export interface RestaurantMenuCategory {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
}

export interface RestaurantMenuItem {
  id: string;
  category_id: string;
  category_name?: string;
  name: string;
  description: string | null;
  price_inr: number | null;
  price_label: string;
  dietary_type: "veg" | "non_veg" | "jain" | "beverage";
  image_url: string | null;
  is_signature: boolean;
  is_available: boolean;
  display_order: number;
}

export interface TableReservation {
  id: string;
  guest_name: string;
  phone: string;
  email: string | null;
  reservation_date: string;
  time_slot: string;
  party_size: number;
  special_request: string | null;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  created_at: string;
}

export interface BusinessProfileSettings {
  business_name: string;
  associated_business: string;
  tagline: string;
  address: string;
  city_state: string;
  primary_phone: string;
  secondary_phone: string;
  whatsapp_number: string;
  contact_email: string;
  google_maps_url: string;
  business_hours: string;
}

export interface BookingRulesSettings {
  allow_online_inquiries: boolean;
  require_admin_confirmation: boolean;
  default_advance_percentage: number;
  max_days_in_advance: number;
  auto_check_slot_conflicts: boolean;
}

export interface HomepageCmsSettings {
  hero_headline: string;
  hero_subheadline: string;
  about_heading: string;
  about_body: string;
}

export interface IntegrationStatus {
  database: {
    mode: "supabase" | "local_sqlite";
    configured: boolean;
    message: string;
  };
  razorpay: {
    configured: boolean;
    mode: "live_or_test_keys" | "unconfigured";
    webhookSecretConfigured: boolean;
  };
  whatsapp: {
    configured: boolean;
    clickToWhatsAppAvailable: boolean;
  };
  email: {
    configured: boolean;
    provider: "smtp" | "unconfigured";
  };
}
