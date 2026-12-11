import { NextRequest, NextResponse } from "next/server";
import { processRazorpayWebhookEvent } from "@/lib/services/payments";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") || "";
    const eventId = req.headers.get("x-razorpay-event-id") || undefined;

    if (!signature) {
      return NextResponse.json(
        { error: "Missing x-razorpay-signature header" },
        { status: 400 }
      );
    }

    const result = await processRazorpayWebhookEvent({
      rawBody,
      signature,
      eventId,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Webhook rejected" },
      { status: 400 }
    );
  }
}
