import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation/schemas";
import {
  LOCAL_SESSION_COOKIE,
  hasAnyAdminAccount,
  setupFirstSuperAdmin,
} from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  try {
    const alreadyExists = await hasAnyAdminAccount();
    if (alreadyExists) {
      return NextResponse.json(
        { error: "Admin account already initialized. Setup is locked." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const result = await setupFirstSuperAdmin(parsed.data);
    const res = NextResponse.json({ user: result.user }, { status: 201 });
    if (result.sessionToken) {
      res.cookies.set(LOCAL_SESSION_COOKIE, result.sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin setup failed" },
      { status: 400 }
    );
  }
}
