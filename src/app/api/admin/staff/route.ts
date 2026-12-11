import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, userHasAnyRole } from "@/lib/auth/session";
import {
  assignStaffAccountOrRole,
  listStaffAndRoles,
  removeStaffOrAdminRole,
} from "@/lib/services/admin";
import type { UserRole } from "@/types/domain";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !userHasAnyRole(user, ["super_admin", "admin"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const staff = await listStaffAndRoles(user);
  return NextResponse.json({ staff });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !userHasAnyRole(user, ["super_admin", "admin"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      fullName: string;
      email: string;
      phone?: string;
      password?: string;
      role: UserRole;
    };
    const res = await assignStaffAccountOrRole(user, body);
    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to assign role" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !userHasAnyRole(user, ["super_admin", "admin"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const role = searchParams.get("role") as UserRole | null;
    if (!userId || !role) {
      return NextResponse.json(
        { error: "userId and role are required" },
        { status: 400 }
      );
    }

    await removeStaffOrAdminRole(user, { userId, role });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to remove role" },
      { status: 400 }
    );
  }
}
