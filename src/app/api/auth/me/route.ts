import { NextResponse } from "next/server";
import { getCurrentUser, hasAnyAdminAccount } from "@/lib/auth/session";

export async function GET() {
  const [user, adminInitialized] = await Promise.all([
    getCurrentUser(),
    hasAnyAdminAccount(),
  ]);
  return NextResponse.json({ user, adminInitialized });
}
