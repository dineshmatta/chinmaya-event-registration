import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// --- Rate limiter (in-memory, per-IP) ---
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const RATE_LIMIT_MAX = 5; // 5 requests per window

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT_MAX;
}

// --- Request validation schema ---
const LineItemSchema = z.object({
  name: z.enum(["Adults", "Child", "Processing Fees"]),
  amount: z.number().positive().max(1000),
  quantity: z.number().int().positive().max(100),
});

const CheckoutSchema = z.object({
  lineItems: z.array(LineItemSchema).min(1).max(5),
  customerEmail: z.string().email(),
  client_reference_id: z.string().regex(/^[A-Z0-9]{7}$/),
  successUrl: z.string().url(),
  cancelUrl: z.string().url(),
  metadata: z.object({ campaign: z.string() }).optional(),
  branding_settings: z.object({ display_name: z.string() }).optional(),
});

// --- Server-side price verification ---
const PRICE_PER_PERSON = 5.0;
const STRIPE_PERCENT_FEE = 0.022;
const STRIPE_FIXED_FEE = 0.3;

function verifyPricing(
  lineItems: z.infer<typeof CheckoutSchema>["lineItems"]
): boolean {
  for (const item of lineItems) {
    if (item.name === "Adults" || item.name === "Child") {
      if (item.amount !== PRICE_PER_PERSON) return false;
    }
    if (item.name === "Processing Fees") {
      const otherItems = lineItems.filter((i) => i.name !== "Processing Fees");
      const subtotal = otherItems.reduce(
        (sum, i) => sum + i.amount * i.quantity,
        0
      );
      const expectedFee =
        Math.round((subtotal * STRIPE_PERCENT_FEE + STRIPE_FIXED_FEE) * 100) /
        100;
      if (Math.abs(item.amount - expectedFee) > 0.01) return false;
    }
  }
  return true;
}

export async function POST(req: NextRequest) {
  // Rate limiting
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 }
    );
  }

  // Validate request body
  let parsed: z.infer<typeof CheckoutSchema>;
  try {
    parsed = CheckoutSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  // Verify redirect URLs match our origin
  const allowedOrigin = req.headers.get("origin") || req.nextUrl.origin;
  if (
    !parsed.successUrl.startsWith(allowedOrigin) ||
    !parsed.cancelUrl.startsWith(allowedOrigin)
  ) {
    return NextResponse.json(
      { error: "Invalid redirect URLs" },
      { status: 400 }
    );
  }

  // Verify pricing server-side
  if (!verifyPricing(parsed.lineItems)) {
    return NextResponse.json({ error: "Invalid pricing" }, { status: 400 });
  }

  // Forward validated payload to Stripe
  const response = await fetch(process.env.STRIPE_CHECKOUT_URL!, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.STRIPE_API_KEY!,
    },
    body: JSON.stringify(parsed),
  });

  if (!response.ok) {
    // Log details server-side only, return generic error to client
    const text = await response.text();
    console.error("Stripe checkout error:", response.status, text);
    return NextResponse.json(
      { error: "Failed to create checkout session" },
      { status: 502 }
    );
  }

  const data = await response.json();
  return NextResponse.json(data);
}
