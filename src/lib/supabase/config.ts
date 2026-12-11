import type { IntegrationStatus } from "@/types/domain";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID
  );
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
}

export function isEmailConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS
  );
}

export function getIntegrationStatus(): IntegrationStatus {
  const supabaseReady = isSupabaseConfigured();
  const razorpayReady = isRazorpayConfigured();
  const whatsappReady = isWhatsAppConfigured();
  const emailReady = isEmailConfigured();

  return {
    database: {
      mode: supabaseReady ? "supabase" : "local_sqlite",
      configured: supabaseReady,
      message: supabaseReady
        ? "Connected to Supabase PostgreSQL, Auth & Storage"
        : "Using local relational SQLite database (data/rajpoot-dev.sqlite). Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local for hosted Supabase.",
    },
    razorpay: {
      configured: razorpayReady,
      mode: razorpayReady ? "live_or_test_keys" : "unconfigured",
      webhookSecretConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
    },
    whatsapp: {
      configured: whatsappReady,
      clickToWhatsAppAvailable: true,
    },
    email: {
      configured: emailReady,
      provider: emailReady ? "smtp" : "unconfigured",
    },
  };
}
