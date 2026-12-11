import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { paymentVerifySchema } from "@/lib/validation/schemas";
import { verifyAndCaptureRazorpayPayment } from "@/lib/services/payments";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = paymentVerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid verification payload" },
        { status: 400 }
      );
    }

    const payment = await verifyAndCaptureRazorpayPayment(parsed.data);
    return NextResponse.json({ verified: true, payment });
  } catch (err) {
    return NextResponse.json(
      {
        verified: false,
        error: err instanceof Error ? err.message : "Verification failed",
      },
      { status: 400 }
    );
  }
}
