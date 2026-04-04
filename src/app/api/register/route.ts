import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const RegisterSchema = z.object({
  registrationId: z.string().regex(/^[A-Z0-9]{7}$/),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(1),
  adults: z.number().int().min(1).max(50),
  children: z.number().int().min(0).max(50),
  payment_source: z.enum(["stripe", "etransfer"]),
  contribution: z.number().min(0),
});

export async function POST(req: NextRequest) {
  let parsed: z.infer<typeof RegisterSchema>;
  try {
    parsed = RegisterSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const googleSheetUrl = process.env.NEXT_PUBLIC_GOOGLE_SHEET_URL;
  if (!googleSheetUrl) {
    return NextResponse.json(
      { error: "Google Sheet URL not configured" },
      { status: 500 }
    );
  }

  try {
    // Server-to-server call — no CORS issues
    const response = await fetch(googleSheetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed),
      redirect: "follow",
    });

    // GAS returns 302 → HTML page, so we just check it didn't hard-fail
    const text = await response.text();
    console.log("Google Sheet response:", response.status, text.substring(0, 200));

    return NextResponse.json({ success: true, registrationId: parsed.registrationId });
  } catch (err) {
    console.error("Google Sheet POST failed:", err);
    return NextResponse.json(
      { error: "Failed to submit registration" },
      { status: 502 }
    );
  }
}
