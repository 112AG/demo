# Rajpoot Lawn & Rajpoot Dhaba — Complete Production Web Application

Luxury wedding venue, banquet hall, event booking engine, customer dashboard, admin operations console, Razorpay payment verification, and Rajpoot Dhaba hospitality module.

## Architecture Overview

- **Frontend:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, React Hook Form, Zod.
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth + Supabase Storage with Row Level Security (`supabase/migrations/*`), plus an automatic persistent local SQLite preview adapter (`node:sqlite`) when Supabase credentials are not yet supplied in `.env.local`.
- **Payments:** Razorpay server-side order creation, HMAC-SHA256 signature verification, webhook signature validation, duplicate payment protection, and digital receipts.
- **Notifications:** Meta WhatsApp Business Cloud API + Nodemailer SMTP transactional email + Click-to-WhatsApp fallback.

## Setup Instructions

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_WEBHOOK_SECRET`
   - `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `SESSION_SECRET`

3. **Apply Supabase PostgreSQL Migrations**
   Run the SQL files in `supabase/migrations/` in order via Supabase Dashboard SQL Editor or `supabase db push`:
   - `0001_initial_schema.sql` (28 relational tables, constraints, indexes, triggers)
   - `0002_rls_policies.sql` (Role-based Row Level Security policies + `rajpoot-media` storage bucket)
   - `0003_functions_and_seed.sql` (Atomic `confirm_booking_atomic` function + initial venues, slots, event types, 7 real property images, and configurable settings)

4. **Initialize First Super Admin**
   Start the app (`npm run dev`), navigate to `/login`, and click **Create Initial Super Admin** (available only until the first admin account exists, then automatically locked).

5. **Configure Business Details**
   Log into `/admin` -> **CMS & Venue** to set the venue phone numbers, address, WhatsApp number, email, business hours, venue capacities, and package pricing.

## Testing & Verification

```bash
npm run typecheck
npm run test
npm run build
```

## Vercel + Supabase Deployment

1. Push the repository to GitHub/GitLab.
2. Import the project in Vercel and add all keys from `.env.example` in Vercel Environment Variables.
3. Point Razorpay Webhooks to `https://your-domain.com/api/payments/webhook` using `RAZORPAY_WEBHOOK_SECRET`.
