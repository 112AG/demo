import { z } from "zod";

const phoneRegex = /^[+]?[\d\s()-]{7,20}$/;

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  email: z.string().trim().email("Valid email address required").toLowerCase(),
  phone: z.string().trim().regex(phoneRegex, "Valid phone number required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Valid email address required").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Reset token is required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const bookingInquirySchema = z.object({
  customerName: z.string().trim().min(2, "Name is required").max(120),
  customerPhone: z.string().trim().regex(phoneRegex, "Valid phone number required"),
  customerEmail: z.string().trim().email("Valid email address required").toLowerCase(),
  eventCategory: z.string().trim().min(2, "Event category is required").max(80),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid event date (YYYY-MM-DD) required"),
  alternativeDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid alternative date")
    .optional()
    .or(z.literal("")),
  guestCount: z.coerce.number().int().min(1, "Guest count must be at least 1").max(20000),
  slotId: z.string().min(1, "Time slot is required"),
  venueId: z.string().min(1, "Venue selection is required"),
  packageId: z.string().optional().or(z.literal("")),
  decorationRequirements: z.string().trim().max(2000).optional().or(z.literal("")),
  cateringRequirements: z.string().trim().max(2000).optional().or(z.literal("")),
  additionalServices: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  specialInstructions: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const adminBookingUpdateSchema = z.object({
  status: z
    .enum([
      "inquiry",
      "pending_review",
      "contacted",
      "quotation_sent",
      "awaiting_advance",
      "confirmed",
      "completed",
      "cancelled",
      "rejected",
    ])
    .optional(),
  venueId: z.string().optional(),
  slotId: z.string().optional(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  internalAdminNotes: z.string().max(4000).optional(),
  changeReason: z.string().max(500).optional(),
});

export const quotationCreateSchema = z.object({
  bookingId: z.string().min(1),
  discountInr: z.coerce.number().min(0).default(0),
  taxInr: z.coerce.number().min(0).default(0),
  advanceAmountInr: z.coerce.number().min(0),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  terms: z.string().max(3000).optional().or(z.literal("")),
  items: z
    .array(
      z.object({
        itemTitle: z.string().trim().min(1).max(200),
        description: z.string().trim().max(500).optional().or(z.literal("")),
        quantity: z.coerce.number().int().min(1).max(10000),
        unitPriceInr: z.coerce.number().min(0),
      })
    )
    .min(1, "At least one quotation line item is required"),
});

export const paymentOrderSchema = z.object({
  bookingId: z.string().min(1),
  quotationId: z.string().optional().nullable(),
  paymentType: z.enum(["advance", "balance"]),
  amountInr: z.coerce.number().positive("Amount must be positive").max(10000000),
});

export const paymentVerifySchema = z.object({
  paymentId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export const contactMessageSchema = z.object({
  fullName: z.string().trim().min(2, "Name is required").max(120),
  phone: z.string().trim().regex(phoneRegex, "Valid phone number required"),
  email: z.string().trim().email("Valid email required").optional().or(z.literal("")),
  subject: z.string().trim().max(200).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(3000),
});

export const blockedDateSchema = z.object({
  venueId: z.string().min(1),
  blockedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotId: z.string().nullable().optional(),
  reason: z.string().trim().min(2).max(250).default("Blocked by administration"),
});

export const packageMutationSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().min(5).max(2000),
  startingPriceInr: z.coerce.number().min(0).nullable().optional(),
  priceLabel: z.string().trim().min(2).max(120),
  guestRangeLabel: z.string().trim().max(120).nullable().optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  services: z
    .array(
      z.object({
        serviceName: z.string().trim().min(1).max(160),
        description: z.string().trim().max(400).optional().or(z.literal("")),
        isIncluded: z.boolean().default(true),
        addonPriceInr: z.coerce.number().min(0).nullable().optional(),
      })
    )
    .optional()
    .default([]),
});

export const menuItemMutationSchema = z.object({
  id: z.string().optional(),
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  priceInr: z.coerce.number().min(0).nullable().optional(),
  priceLabel: z.string().trim().min(1).max(80).default("Available at Dhaba"),
  dietaryType: z.enum(["veg", "non_veg", "jain", "beverage"]).default("veg"),
  imageUrl: z.string().trim().max(500).optional().or(z.literal("")),
  isSignature: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
});

export const tableReservationSchema = z.object({
  guestName: z.string().trim().min(2, "Name is required").max(120),
  phone: z.string().trim().regex(phoneRegex, "Valid phone number required"),
  email: z.string().trim().email().optional().or(z.literal("")),
  reservationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().trim().min(2).max(60),
  partySize: z.coerce.number().int().min(1).max(50),
  specialRequest: z.string().trim().max(1000).optional().or(z.literal("")),
});
