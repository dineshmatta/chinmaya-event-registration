import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  // Verify API key
  const apiKey = req.headers.get("x-api-key");
  if (!apiKey || apiKey !== process.env.WEBHOOK_API_KEY) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();

    const { registrationId, paymentStatus } = body;

    if (!registrationId || !paymentStatus) {
      return NextResponse.json(
        { error: "registrationId and paymentStatus are required" },
        { status: 400 }
      );
    }

    // Forward the payment status update to the Google Sheet
    // so the sheet stays the single source of truth
    const googleSheetUrl = process.env.NEXT_PUBLIC_GOOGLE_SHEET_URL;
    if (googleSheetUrl) {
      await fetch(googleSheetUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId,
          paymentStatus,
          payment_source: body.payment_source || "unknown",
          updatedAt: new Date().toISOString(),
        }),
      }).catch(() => {
        // Don't fail the webhook if Google Sheet update fails
      });
    }

    return NextResponse.json({
      success: true,
      registrationId,
      paymentStatus,
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}
