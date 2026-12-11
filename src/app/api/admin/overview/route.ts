import { NextResponse } from "next/server";
import { getCurrentUser, isAdminUser } from "@/lib/auth/session";
import {
  getAdminOverviewMetrics,
  listAllCustomersForAdmin,
} from "@/lib/services/admin";
import { getIntegrationStatus, isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSqliteDb } from "@/lib/db/sqlite";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const [metrics, customers] = await Promise.all([
    getAdminOverviewMetrics(user),
    listAllCustomersForAdmin(user),
  ]);

  let notifications: unknown[] = [];
  let auditLogs: unknown[] = [];
  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    const [{ data: notifs }, { data: logs }] = await Promise.all([
      admin
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    notifications = notifs ?? [];
    auditLogs = logs ?? [];
  } else {
    const db = getSqliteDb();
    notifications = db
      .prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 50")
      .all();
    auditLogs = db
      .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50")
      .all();
  }

  return NextResponse.json({
    metrics,
    customers,
    notifications,
    auditLogs,
    integrations: getIntegrationStatus(),
  });
}
