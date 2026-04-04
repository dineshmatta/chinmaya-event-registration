# CMT Mothers Day 2026 - Event Registration

A 2-step event registration form for Chinmaya Mission Toronto (CMT) Mother's Day 2026 event. Users register, select a payment method (Credit Card or Interac e-Transfer), and pay.

## Stack

- **Next.js 14** (App Router)
- **React 18** + **TypeScript**
- **Tailwind CSS**
- **Zod** (request validation)
- **Vitest** (testing)

## Getting Started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start development server |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm test` | Run tests |
| `pnpm lint` | Run ESLint |

## Environment Variables

Create a `.env.local` file:

```bash
# Google Apps Script endpoint (Google Sheet as database)
NEXT_PUBLIC_GOOGLE_SHEET_URL=https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec

# Client-side config
NEXT_PUBLIC_ETRANSFER_EMAIL=chinmayatoronto@gmail.com
NEXT_PUBLIC_EVENT_CAMPAIGN=2026MothersDay
NEXT_PUBLIC_EVENT_DISPLAY_NAME=CMT Mothers Day
NEXT_PUBLIC_PRICE_PER_PERSON=5

# Server-side only (NEVER prefix with NEXT_PUBLIC_)
STRIPE_CHECKOUT_URL=https://stripe-checkout-api-XXXXX.run.app/checkout-link
STRIPE_API_KEY=your_stripe_api_key_here
WEBHOOK_API_KEY=your_webhook_api_key_here
```

> **Important:** `STRIPE_API_KEY`, `STRIPE_CHECKOUT_URL`, and `WEBHOOK_API_KEY` are server-side only. They are never exposed to the browser. Share the `WEBHOOK_API_KEY` with the backend team so they can authenticate webhook calls.

## Application Flow

### Step 1: Registration (`/`)

The user fills out a registration form:
- Full Name, Email Address, Phone Number
- Number of Attendees: Adults (min 1) and Children (min 0), with +/- counter buttons
- Cost: $5 per person. Subtotal updates dynamically.
- Payment Method: **e-Transfer** (default) or **Credit Card** (adds 2.20% + 30¢ processing fee)
- Yellow banner at top to look up an existing registration

**On submit:**
1. Generates a 7-character uppercase alphanumeric Registration ID
2. POSTs registration data to the Google Sheet endpoint
3. If Credit Card: calls `/api/create-checkout` to get a Stripe checkout URL
4. Saves state to `sessionStorage` and navigates to Step 2

### Step 2: Payment (`/payment`)

Displays registration confirmation and payment instructions:
- Registration ID with copy-to-clipboard button
- Order Summary with line items and total
- **e-Transfer:** Shows recipient email, amount, and instruction to include Registration ID
- **Credit Card:** Shows "Pay Now" button linking to Stripe Checkout
- "Awaiting Payment" status banner

### Success Page (`/success?regId=XXXXX`)

After Stripe payment completes, the user is redirected here:
- Shows green "Payment Confirmed" banner
- Displays registration details from `sessionStorage`

### Cancel Page (`/cancel?regId=XXXXX`)

If the user cancels Stripe payment:
- Shows "Payment Cancelled" banner
- "Retry Payment" button if Stripe payment link is available

## Project Structure

```
src/
├── app/
│   ├── page.tsx                          # Step 1: Registration form
│   ├── payment/page.tsx                  # Step 2: Payment instructions
│   ├── success/page.tsx                  # Stripe success redirect
│   ├── cancel/page.tsx                   # Stripe cancel with retry
│   ├── layout.tsx                        # Root layout (Inter font, metadata)
│   ├── globals.css                       # Tailwind imports
│   └── api/
│       ├── create-checkout/route.ts      # Stripe checkout proxy
│       └── webhooks/
│           └── payment-status/
│               ├── route.ts              # Payment status webhook
│               └── route.test.ts         # Webhook tests (10 cases)
├── components/
│   ├── StepIndicator.tsx                 # Step 1/2 progress indicator
│   └── CounterInput.tsx                  # +/- attendee counter
└── lib/
    ├── types.ts                          # RegistrationState interface
    ├── utils.ts                          # Fee calc, ID generation, sessionStorage
    └── api.ts                            # Google Sheet, Stripe, lookup API calls
```

## API Reference

### 1. Create Stripe Checkout Session

Creates a Stripe checkout session via a server-side proxy that protects the API key.

```
POST /api/create-checkout
Content-Type: application/json
```

**Request:**
```json
{
  "lineItems": [
    { "name": "Adults", "amount": 5.00, "quantity": 2 },
    { "name": "Child", "amount": 5.00, "quantity": 1 },
    { "name": "Processing Fees", "amount": 0.63, "quantity": 1 }
  ],
  "customerEmail": "user@example.com",
  "client_reference_id": "ABC1234",
  "successUrl": "https://your-domain.com/success?regId=ABC1234",
  "cancelUrl": "https://your-domain.com/cancel?regId=ABC1234",
  "metadata": { "campaign": "2026MothersDay" },
  "branding_settings": { "display_name": "CMT Mothers Day" }
}
```

**Response (200):**
```json
{
  "checkoutUrl": "https://checkout.stripe.com/c/pay/cs_test_...",
  "sessionId": "cs_test_..."
}
```

**Error Responses:**
- `400` — Invalid request (validation failed, bad pricing, invalid redirect URL)
- `429` — Rate limited (max 5 requests/minute per IP)
- `502` — Stripe backend error

**Validation rules:**
- `lineItems[].name` must be one of: `"Adults"`, `"Child"`, `"Processing Fees"`
- `lineItems[].amount` must be > 0 and <= 1000
- `lineItems[].quantity` must be integer > 0 and <= 100
- `client_reference_id` must match `^[A-Z0-9]{7}$`
- `customerEmail` must be a valid email
- `successUrl` / `cancelUrl` must match the request origin
- Per-person price verified server-side at $5.00
- Processing fee recalculated and verified server-side

### 2. Payment Status Webhook

Receives payment status updates from the backend (e.g., when an e-Transfer is confirmed).

```
POST /api/webhooks/payment-status
Content-Type: application/json
x-api-key: <WEBHOOK_API_KEY>
```

**Authentication:** Requires a valid `x-api-key` header matching the `WEBHOOK_API_KEY` environment variable. Requests without a valid key receive `401 Unauthorized`.

**Request:**
```json
{
  "registrationId": "ABC1234",
  "paymentStatus": "completed",
  "payment_source": "etransfer"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `registrationId` | string | Yes | 7-char registration ID |
| `paymentStatus` | string | Yes | Status: `"completed"`, `"pending"`, `"failed"`, `"refunded"` |
| `payment_source` | string | No | `"stripe"`, `"etransfer"`, etc. Defaults to `"unknown"` |

**Response (200):**
```json
{
  "success": true,
  "registrationId": "ABC1234",
  "paymentStatus": "completed"
}
```

**Error Responses:**

`401` — Missing or invalid API key:
```json
{
  "error": "Unauthorized"
}
```

`400` — Missing required fields:
```json
{
  "error": "registrationId and paymentStatus are required"
}
```

`400` — Invalid JSON body:
```json
{
  "error": "Invalid request body"
}
```

**Behavior:**
- Validates `x-api-key` header against `WEBHOOK_API_KEY` env var
- Forwards the status update to the Google Sheet endpoint (fire-and-forget)
- Returns success even if the Google Sheet update fails

**Example curl:**
```bash
curl -X POST https://your-domain.vercel.app/api/webhooks/payment-status \
  -H "Content-Type: application/json" \
  -H "x-api-key: your_webhook_api_key" \
  -d '{"registrationId":"ABC1234","paymentStatus":"completed","payment_source":"etransfer"}'
```

### 3. Google Sheet Registration

Submits registration data to the Google Apps Script endpoint. Called client-side with `mode: 'no-cors'` (fire-and-forget).

```
POST <NEXT_PUBLIC_GOOGLE_SHEET_URL>
Content-Type: application/json
```

**Payload:**
```json
{
  "registrationId": "ABC1234",
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "416-555-0000",
  "adults": 2,
  "children": 1,
  "payment_source": "stripe",
  "contribution": 15
}
```

> **Note:** `contribution` is the subtotal WITHOUT processing fees. The Google Sheet is the source of truth for all registrations.

## Payment Flow by Method

### Credit Card (Stripe)

```
User fills form → POST to Google Sheet → POST to /api/create-checkout
→ Receive checkoutUrl → Navigate to /payment → User clicks "Pay Now"
→ Stripe Checkout page → Payment completes
→ Stripe redirects to /success?regId=XXXXX → "Payment Confirmed" shown
```

The `client_reference_id` in Stripe metadata links the payment to the registration. No backend webhook logic needed from Vaibhav for Stripe — the success URL redirect handles everything.

### e-Transfer

```
User fills form → POST to Google Sheet → Navigate to /payment
→ User sees e-Transfer instructions (recipient email + registration ID)
→ User sends e-Transfer manually
→ Admin confirms payment → Backend POSTs to /api/webhooks/payment-status
→ Google Sheet updated with payment status
```

## Key Business Rules

| Rule | Value |
|------|-------|
| Price per person | $5.00 (same for adults and children) |
| Min adults | 1 |
| Max per counter | 50 |
| Processing fee (credit card) | 2.20% + $0.30 |
| Registration ID format | 7 uppercase alphanumeric characters |
| Campaign | `2026MothersDay` |
| Stripe display name | `CMT Mothers Day` |
| eTransfer email | `chinmayatoronto@gmail.com` |

## Processing Fee Calculation

```
subtotal = (adults + children) * $5.00
processingFee = round((subtotal * 0.022 + 0.30) * 100) / 100
total = subtotal + processingFee
```

Examples:
- 1 person: subtotal $5.00, fee $0.41, total $5.41
- 3 people: subtotal $15.00, fee $0.63, total $15.63
- 5 people: subtotal $25.00, fee $0.85, total $25.85

## Security

| Measure | Details |
|---------|---------|
| API key protection | Stripe key is server-side only, proxied via `/api/create-checkout` |
| Request validation | Zod schemas validate all checkout requests |
| Price verification | Server recalculates and verifies prices, prevents manipulation |
| Rate limiting | 5 requests/minute per IP on checkout endpoint |
| Registration IDs | Generated with `crypto.getRandomValues()`, not `Math.random()` |
| Error handling | Upstream errors logged server-side only, generic messages to client |
| Redirect validation | `successUrl`/`cancelUrl` must match request origin |
| Security headers | X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy |
| Secrets in git | `.env.local` excluded via `.gitignore` |

## Testing

```bash
pnpm test
```

**Webhook endpoint tests (10 cases):**
- Valid payload returns success
- Missing `registrationId` returns 400
- Missing `paymentStatus` returns 400
- Empty body returns 400
- Invalid JSON returns 400
- Google Sheet forwarding with correct payload
- Default `payment_source` to `"unknown"`
- Succeeds even if Google Sheet call fails
- Skips Google Sheet when URL not configured
- Accepts various `paymentStatus` values

## Deployment

Deployed on **Vercel**. Push to `main` triggers automatic deployment.

```bash
pnpm build    # verify build passes locally
git push origin main
```

### Vercel Environment Variables

Set these in Vercel project settings (Settings > Environment Variables):

| Variable | Type |
|----------|------|
| `NEXT_PUBLIC_GOOGLE_SHEET_URL` | Plain text |
| `NEXT_PUBLIC_ETRANSFER_EMAIL` | Plain text |
| `NEXT_PUBLIC_EVENT_CAMPAIGN` | Plain text |
| `NEXT_PUBLIC_EVENT_DISPLAY_NAME` | Plain text |
| `NEXT_PUBLIC_PRICE_PER_PERSON` | Plain text |
| `STRIPE_CHECKOUT_URL` | Sensitive |
| `STRIPE_API_KEY` | Sensitive |
| `WEBHOOK_API_KEY` | Sensitive |
