# CMT Mothers Day 2026 - Event Registration

A 2-step event registration form for Chinmaya Mission Toronto (CMT) Mother's Day 2026 event.

## Stack

- **Next.js 14** (App Router)
- **React 18** + **TypeScript**
- **Tailwind CSS**
- **Zod** (request validation)

## Getting Started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

Copy `.env.local.example` or create `.env.local`:

```
NEXT_PUBLIC_GOOGLE_SHEET_URL=<Google Apps Script URL>
NEXT_PUBLIC_ETRANSFER_EMAIL=chinmayatoronto@gmail.com
NEXT_PUBLIC_EVENT_CAMPAIGN=2026MothersDay
NEXT_PUBLIC_EVENT_DISPLAY_NAME=CMT Mothers Day
NEXT_PUBLIC_PRICE_PER_PERSON=5
STRIPE_CHECKOUT_URL=<Stripe Cloud Run endpoint>
STRIPE_API_KEY=<Stripe API key - server-side only>
```

## Application Flow

1. **Step 1** (`/`) - Registration form: name, email, phone, attendee count, payment method
2. **Step 2** (`/payment`) - Payment instructions (e-Transfer or Stripe checkout)
3. `/success` - Stripe payment confirmation
4. `/cancel` - Stripe payment cancellation with retry

## API Integration

- **Google Apps Script** - Registration data submitted to Google Sheet
- **Stripe Checkout** - Server-side proxy at `/api/create-checkout` (API key never exposed to client)

## Security Measures

### Request Validation (Critical fix)
- All requests to `/api/create-checkout` are validated with Zod schemas
- Line item names restricted to `["Adults", "Child", "Processing Fees"]`
- Amounts and quantities bounded (max 1000 / max 100)
- Registration ID format enforced: `^[A-Z0-9]{7}$`
- Redirect URLs verified against request origin to prevent open redirects

### Server-Side Price Verification (Critical fix)
- Per-person price ($5.00) verified server-side, not trusted from client
- Processing fee recalculated and compared (2.20% + $0.30) with tolerance
- Prevents price manipulation attacks

### Rate Limiting (High fix)
- In-memory rate limiter on `/api/create-checkout`: 5 requests per minute per IP
- Prevents Stripe checkout session flooding

### Cryptographic Registration IDs (High fix)
- Uses `crypto.getRandomValues()` instead of `Math.random()`
- 7-character alphanumeric IDs are unpredictable

### Error Handling
- Upstream Stripe errors logged server-side only
- Generic error messages returned to client (no internal detail leakage)

### Security Headers
- `X-Frame-Options: DENY` (clickjacking protection)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

### Input Bounds
- Attendee counter max capped at 50
- Client-side form validation (email format, required fields)

### Secrets Management
- Stripe API key is server-side only (no `NEXT_PUBLIC_` prefix)
- `.env.local` excluded from git via `.gitignore`
- API key passed via Next.js API route proxy, never exposed to browser

## Deployment

Deployed on Vercel. Push to `main` triggers automatic deployment.

```bash
pnpm build
```
