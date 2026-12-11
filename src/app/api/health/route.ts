import { NextResponse } from "next/server";
import { getIntegrationStatus } from "@/lib/supabase/config";
import { hasAnyAdminAccount } from "@/lib/auth/session";
import { listVenues } from "@/lib/services/catalog";

export async function GET() {
  try {
    const status = getIntegrationStatus();
    const [venues, adminExists] = await Promise.all([
      listVenues(false),
      hasAnyAdminAccount(),
    ]);
    return NextResponse.json({
      ok: true,
      integrations: status,
      venuesCount: venues.length,
      adminInitialized: adminExists,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Health check failed" },
      { status: 500 }
    );
  }
}
