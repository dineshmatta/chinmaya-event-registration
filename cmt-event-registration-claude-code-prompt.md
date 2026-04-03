# Claude Code Prompt: CMT Mothers Day Event Registration App

## Project Overview

Build a **2-step event registration form** for Chinmaya Mission Toronto (CMT) Mother's Day 2026 event. Users register, select payment method (Credit Card or Interac eTransfer), and pay. The app is a **frontend-only app** that talks to two external API endpoints — no backend to build.

**Stack:** Next.js 14+ (App Router), React, Tailwind CSS, TypeScript
**Deployment:** Vercel (or similar)
**Design Reference:** See v0 screenshots attached. Clean, minimal, warm aesthetic with brown/amber accent color.

---

## Design Direction

Follow the v0 prototype design closely:

- **Clean, borderless card layout** — no card borders, minimal shadows
- **Color scheme:** White background, dark text, **brown/amber accent** (#92400e or similar) for primary buttons and active step indicators
- **Step indicator:** Circles with numbers (1, 2) connected by a line. Active step = filled dark circle with white number. Completed step = checkmark.
- **Typography:** Clean sans-serif. Bold headings, normal weight body.
- **Form fields:** Simple bordered inputs with labels above (icon + label text)
- **Attendee counter:** +/- buttons with number display, inline layout
- **Payment method:** Radio buttons with icons. eTransfer selected by default.
- **Yellow info banner** at top: "Already registered? Look up your registration to complete payment."
- **Mobile-first responsive design** — this will primarily be used on phones

---

## Application Flow

### Step 1: Registration Form

**Fields:**
- Full Name (text input, required)
- Email Address (email input, required)
- Phone Number (tel input, required, format: +1 (555) 000-0000)
- Number of Attendees:
  - Adults: counter with +/- buttons (min: 1, default: 1)
  - Children: counter with +/- buttons (min: 0, default: 0)
- Cost display:
  - Subtotal: `$X.00 (N x $5)` where N = adults + children
  - If Credit Card selected: show "+ Processing Fees: $X.XX" (calculated as 2.20% + $0.30 on the subtotal)
  - Total: subtotal + fees (if credit card)
- Payment Method (radio buttons):
  - **e-Transfer** (default selected) — with bank/transfer icon
  - **Credit Card** — with card icon, show `(2.20% + 30¢ processing fee)` in grey text next to it
  - Note below: "Note: Payment method cannot be changed after registration is submitted."
- **"Continue to Payment"** button (dark/black, full width)

**Yellow info banner at top of form:**
- Text: "Already registered? **Look up your registration** to complete payment."
- "Look up your registration" is a clickable link that toggles to a lookup form
- Background: light yellow (#fefce8 or amber-50)

**Registration Lookup Form (toggled via the banner link):**
- Registration ID input (text, 7 characters)
- Email Address input (email)
- "Look Up Registration" button
- "Back to new registration" link to toggle back
- On successful lookup: navigate to Step 2 with the registration data

**On "Continue to Payment" click:**
1. Validate all fields
2. Generate a unique Registration ID (7 alphanumeric uppercase characters, e.g., `5YD5MIF`)
3. POST registration data to Google Sheet endpoint (see API section)
4. If payment method = Credit Card:
   - POST to Stripe endpoint to get payment link (see API section)
5. Navigate to Step 2

### Step 2: Payment Page

**Layout (top to bottom):**

1. **Registration ID card:**
   - Label: "Your Registration ID"
   - Large bold ID: e.g., `IOFJCM6`
   - Copy-to-clipboard button (clipboard icon)
   - Helper text: "Please save this ID for your records"

2. **Order Summary card:**
   - Line items: "Adults x 4 — $20.00", "Children x 2 — $10.00"
   - If credit card: "Processing Fees — $0.96"
   - Total Amount: bold, e.g., "$30.96"

3. **Payment Instructions (varies by method):**

   **If eTransfer:**
   - Card with: "Please send your e-Transfer to:"
   - Email icon + email address: `chinmayatoronto@gmail.com` (get actual email from Vaibhav, use placeholder for now)
   - Text: "Include your Registration ID **IOFJCM6** in the message field."
   - Amount to send shown clearly

   **If Credit Card:**
   - "Proceed to Payment" button that opens the Stripe payment link (received from API) in a new tab or redirects
   - Or: auto-redirect to Stripe payment link

4. **Payment Status banner:**
   - Yellow/amber banner: "⏳ Awaiting Payment — Complete your payment to finish registration"
   - On success (after Stripe redirect back): Green banner "✅ Payment Confirmed — Your registration is complete!"

5. **"Start New Registration"** link at bottom

### Success Page (`/success`)

When Stripe redirects back after payment:
- Show Step 2 with green "Payment Confirmed" status
- Registration ID displayed prominently
- The `client_reference_id` (Registration ID) should be passed via URL params or session storage so the success page knows which registration to show

### Cancel Page (`/cancel`)

When user cancels Stripe payment:
- Show Step 2 again with the payment link available to retry
- "Awaiting Payment" status remains

---

## API Integration

### 1. Send Registration Data → Google Apps Script

**When:** On Step 1 form submission (before navigating to Step 2)

```
POST https://script.google.com/macros/s/AKfycbxyP4bHKNjHjfwDibQJI6PIpodStFgc8CMowudXKuEuJQD1_2qpOsjH256a9jpWrIwxNQ/exec
Content-Type: application/json
```

**Request Payload:**
```json
{
  "registrationId": "5DC67DS",
  "name": "John Doe",
  "email": "john.doe@example.com",
  "phone": "123-456-7890",
  "adults": 2,
  "children": 2,
  "payment_source": "stripe",
  "contribution": 30
}
```

**Field mapping:**
- `registrationId` — the 7-char alphanumeric ID you generated
- `name` — Full Name from form
- `email` — Email Address from form
- `phone` — Phone Number from form
- `adults` — Adults count from counter
- `children` — Children count from counter
- `payment_source` — `"stripe"` or `"etransfer"` based on selection
- `contribution` — total dollar amount (subtotal only, NOT including processing fees)

**Note:** Google Apps Script endpoints may return opaque responses or redirects. Handle CORS — you may need to use `mode: 'no-cors'` or fire-and-forget. Test this early.

### 2. Request Stripe Payment Link → Cloud Run

**When:** On Step 1 submission, ONLY if payment method = Credit Card. Call this AFTER the Google Sheet POST.

```
POST https://stripe-checkout-api-195790402763.northamerica-northeast1.run.app/checkout-link
Content-Type: application/json
x-api-key: cmt_1GHs0bntLheTthY5m3uF913As5wAyFMBJvqsSa2N2sVg7rZk0TVP2oYZVvsowhvc
```

**Request Payload:**
```json
{
  "lineItems": [
    { "name": "Adults", "amount": 5.00, "quantity": 2 },
    { "name": "Child", "amount": 5.00, "quantity": 1 },
    { "name": "Processing Fees", "amount": 0.63, "quantity": 1 }
  ],
  "customerEmail": "customer@example.com",
  "client_reference_id": "5YD5MIF",
  "successUrl": "https://YOUR_DOMAIN/success?regId=5YD5MIF",
  "cancelUrl": "https://YOUR_DOMAIN/cancel?regId=5YD5MIF",
  "metadata": {
    "campaign": "2026MothersDay"
  },
  "branding_settings": {
    "display_name": "CMT Mothers Day"
  }
}
```

**Field mapping:**
- `lineItems` — build dynamically:
  - `{ "name": "Adults", "amount": 5.00, "quantity": adultsCount }` (only if adults > 0)
  - `{ "name": "Child", "amount": 5.00, "quantity": childrenCount }` (only if children > 0)
  - `{ "name": "Processing Fees", "amount": calculatedFee, "quantity": 1 }`
- `customerEmail` — Email from form
- `client_reference_id` — the Registration ID (CRITICAL: this links payment to registration)
- `successUrl` — your app's success page URL with regId param
- `cancelUrl` — your app's cancel page URL with regId param
- `metadata.campaign` — hardcoded: `"2026MothersDay"`
- `branding_settings.display_name` — hardcoded: `"CMT Mothers Day"`

**Processing Fee Calculation:**
```typescript
const subtotal = (adults + children) * 5.00;
const processingFee = Math.round((subtotal * 0.022 + 0.30) * 100) / 100;
// Example: subtotal $15 → fee = $0.63
```

**Expected Response:** The endpoint should return a Stripe Checkout URL. Redirect the user to this URL or open it. (Test the actual response shape — it may be `{ url: "https://checkout.stripe.com/..." }` or similar.)

### 3. Payment Status (TBD — awaiting confirmation from Vaibhav)

**Current plan:** Poll the Google Sheet endpoint for status by Registration ID. This is TBD — for now, implement:

- For **Stripe**: Use the `successUrl` redirect. When user lands on `/success?regId=XXX`, show "Payment Confirmed" status. Store registration data in localStorage/sessionStorage so the success page can display the full details.
- For **eTransfer**: Show "Awaiting Payment" status on Step 2. No real-time update needed — the admin will manually reconcile.
- For **Registration Lookup**: This feature requires reading status from the Google Sheet. If the Google Apps Script endpoint supports GET requests with a registration ID, implement polling. Otherwise, show the registration details from localStorage and indicate status is pending until confirmed.

**TODO: Once Vaibhav confirms the callback/polling mechanism, add:**
- Either: a webhook handler endpoint in Next.js API routes
- Or: periodic polling of the Google Sheet endpoint
- Or: just rely on successUrl for Stripe + manual for eTransfer

---

## Registration ID Generation

Generate a 7-character alphanumeric uppercase string:

```typescript
function generateRegistrationId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 7; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}
```

---

## State Management

Use React state + sessionStorage for persistence across the two steps and success/cancel pages:

```typescript
interface RegistrationState {
  // Step 1 data
  name: string;
  email: string;
  phone: string;
  adults: number;
  children: number;
  paymentMethod: 'etransfer' | 'stripe';

  // Generated
  registrationId: string;
  subtotal: number;         // (adults + children) * 5
  processingFee: number;    // only if stripe
  total: number;

  // Step 2 / Payment
  stripePaymentLink?: string;
  paymentStatus: 'pending' | 'completed' | 'cancelled';
}
```

Store in sessionStorage after Step 1 submission so Step 2, success, and cancel pages can access it.

---

## Page / Route Structure

```
/                     → Step 1 (Registration Form) — default
/payment              → Step 2 (Payment Instructions) — after form submission
/success              → Stripe success redirect — shows confirmed status
/cancel               → Stripe cancel redirect — shows retry option
```

Alternatively, this can be a single-page app with step state — either approach works. The key is that `/success` and `/cancel` URLs must be accessible directly (Stripe redirects to them).

---

## Processing Fee Logic

```typescript
const PRICE_PER_PERSON = 5.00;
const STRIPE_PERCENT_FEE = 0.022;  // 2.20%
const STRIPE_FIXED_FEE = 0.30;     // 30 cents

function calculateTotals(adults: number, children: number, paymentMethod: string) {
  const subtotal = (adults + children) * PRICE_PER_PERSON;
  const processingFee = paymentMethod === 'stripe'
    ? Math.round((subtotal * STRIPE_PERCENT_FEE + STRIPE_FIXED_FEE) * 100) / 100
    : 0;
  const total = subtotal + processingFee;
  return { subtotal, processingFee, total };
}
```

---

## Key Business Rules

1. **Minimum 1 adult** — the registrant counts as an adult
2. **$5 per person** — same price for adults and children
3. **Processing fees only for Credit Card** — eTransfer has no additional fees
4. **Payment method cannot be changed after submission** — show warning note
5. **Registration ID is the correlation key** — used in Stripe metadata, Google Sheet, and eTransfer comment
6. **campaign = "2026MothersDay"** — hardcoded for this event
7. **display_name = "CMT Mothers Day"** — hardcoded for Stripe checkout page branding
8. **eTransfer email** — use placeholder `chinmayatoronto@gmail.com` until confirmed

---

## Edge Cases to Handle

1. **Google Apps Script CORS** — These endpoints often don't return proper CORS headers. You may need to POST with `mode: 'no-cors'` (opaque response) or use a Next.js API route as a proxy.
2. **Stripe endpoint failure** — Show error message, let user retry. Don't lose their form data.
3. **Registration ID collision** — Very unlikely with 7 chars (2.1 billion combinations), but could add a timestamp component if worried.
4. **User refreshes Step 2** — Recover state from sessionStorage.
5. **User navigates directly to /success without paying** — The successUrl is just a redirect hint. For MVP this is acceptable; a bad actor could fake it but the Google Sheet is the source of truth for the admin.
6. **Phone number formatting** — Accept various formats, store as entered.
7. **Mobile experience** — Primary use case. Test on small screens. The +/- counter buttons need to be large enough to tap.

---

## Environment Variables

```bash
# .env.local
NEXT_PUBLIC_STRIPE_API_URL=https://stripe-checkout-api-195790402763.northamerica-northeast1.run.app/checkout-link
NEXT_PUBLIC_GOOGLE_SHEET_URL=https://script.google.com/macros/s/AKfycbxyP4bHKNjHjfwDibQJI6PIpodStFgc8CMowudXKuEuJQD1_2qpOsjH256a9jpWrIwxNQ/exec
STRIPE_API_KEY=cmt_1GHs0bntLheTthY5m3uF913As5wAyFMBJvqsSa2N2sVg7rZk0TVP2oYZVvsowhvc
NEXT_PUBLIC_ETRANSFER_EMAIL=chinmayatoronto@gmail.com
NEXT_PUBLIC_EVENT_CAMPAIGN=2026MothersDay
NEXT_PUBLIC_EVENT_DISPLAY_NAME=CMT Mothers Day
NEXT_PUBLIC_PRICE_PER_PERSON=5
```

**IMPORTANT:** The Stripe API key should NOT be exposed to the client. If the Stripe endpoint requires the `x-api-key` header, the call must go through a Next.js API route (server-side proxy) so the key stays on the server.

```
Client → /api/create-checkout → (server-side, with API key) → Stripe Cloud Run endpoint
```

---

## Proxy API Route for Stripe (to protect API key)

```typescript
// app/api/create-checkout/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const body = await req.json();

  const response = await fetch(process.env.STRIPE_CHECKOUT_URL!, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.STRIPE_API_KEY!,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  return NextResponse.json(data);
}
```

---

## Summary: What to Build

1. **Registration Form page** — Step 1 with all fields, counters, payment method selection, fee calculation
2. **Registration Lookup** — toggle from banner, search by ID + email
3. **Payment page** — Step 2 showing Registration ID, order summary, and payment instructions (eTransfer or Stripe link)
4. **Success page** — for Stripe redirect back, shows confirmed status
5. **Cancel page** — for Stripe cancel, allows retry
6. **API proxy route** — server-side route to call Stripe endpoint with API key
7. **Google Sheet integration** — POST registration data on form submission

No database, no auth, no backend beyond the Next.js API proxy route. The Google Sheet IS the database. Vaibhav's endpoints handle everything else.
