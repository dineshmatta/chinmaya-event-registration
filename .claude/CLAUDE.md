<!-- OMC:START -->
<!-- OMC:VERSION:4.10.1 -->

# oh-my-claudecode - Intelligent Multi-Agent Orchestration

You are running with oh-my-claudecode (OMC), a multi-agent orchestration layer for Claude Code.
Coordinate specialized agents, tools, and skills so work is completed accurately and efficiently.

<operating_principles>
- Delegate specialized work to the most appropriate agent.
- Prefer evidence over assumptions: verify outcomes before final claims.
- Choose the lightest-weight path that preserves quality.
- Consult official docs before implementing with SDKs/frameworks/APIs.
</operating_principles>

<delegation_rules>
Delegate for: multi-file changes, refactors, debugging, reviews, planning, research, verification.
Work directly for: trivial ops, small clarifications, single commands.
Route code to `executor` (use `model=opus` for complex work). Uncertain SDK usage → `document-specialist` (repo docs first; Context Hub / `chub` when available, graceful web fallback otherwise).
</delegation_rules>

<model_routing>
`haiku` (quick lookups), `sonnet` (standard), `opus` (architecture, deep analysis).
Direct writes OK for: `~/.claude/**`, `.omc/**`, `.claude/**`, `CLAUDE.md`, `AGENTS.md`.
</model_routing>

<skills>
Invoke via `/oh-my-claudecode:<name>`. Trigger patterns auto-detect keywords.
Tier-0 workflows include `autopilot`, `ultrawork`, `ralph`, `team`, and `ralplan`.
Keyword triggers: `"autopilot"→autopilot`, `"ralph"→ralph`, `"ulw"→ultrawork`, `"ccg"→ccg`, `"ralplan"→ralplan`, `"deep interview"→deep-interview`, `"deslop"`/`"anti-slop"`→ai-slop-cleaner, `"deep-analyze"`→analysis mode, `"tdd"`→TDD mode, `"deepsearch"`→codebase search, `"ultrathink"`→deep reasoning, `"cancelomc"`→cancel.
Team orchestration is explicit via `/team`.
Detailed agent catalog, tools, team pipeline, commit protocol, and full skills registry live in the native `omc-reference` skill when skills are available, including reference for `explore`, `planner`, `architect`, `executor`, `designer`, and `writer`; this file remains sufficient without skill support.
</skills>

<verification>
Verify before claiming completion. Size appropriately: small→haiku, standard→sonnet, large/security→opus.
If verification fails, keep iterating.
</verification>

<execution_protocols>
Broad requests: explore first, then plan. 2+ independent tasks in parallel. `run_in_background` for builds/tests.
Keep authoring and review as separate passes: writer pass creates or revises content, reviewer/verifier pass evaluates it later in a separate lane.
Never self-approve in the same active context; use `code-reviewer` or `verifier` for the approval pass.
Before concluding: zero pending tasks, tests passing, verifier evidence collected.
</execution_protocols>

<hooks_and_context>
Hooks inject `<system-reminder>` tags. Key patterns: `hook success: Success` (proceed), `[MAGIC KEYWORD: ...]` (invoke skill), `The boulder never stops` (ralph/ultrawork active).
Persistence: `<remember>` (7 days), `<remember priority>` (permanent).
Kill switches: `DISABLE_OMC`, `OMC_SKIP_HOOKS` (comma-separated).
</hooks_and_context>

<cancellation>
`/oh-my-claudecode:cancel` ends execution modes. Cancel when done+verified or blocked. Don't cancel if work incomplete.
</cancellation>

<worktree_paths>
State: `.omc/state/`, `.omc/state/sessions/{sessionId}/`, `.omc/notepad.md`, `.omc/project-memory.json`, `.omc/plans/`, `.omc/research/`, `.omc/logs/`
</worktree_paths>

## Setup

Say "setup omc" or run `/oh-my-claudecode:omc-setup`.

<!-- OMC:END -->

# CMT Event Registration - Project Guide

## Project Overview
A 2-step event registration app for Chinmaya Mission Toronto (CMT) Mother's Day 2026 event. Frontend-only Next.js app that talks to Google Apps Script (Google Sheet) and a Stripe Cloud Run endpoint. No custom backend besides two API proxy routes.

## Stack
- Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Zod
- Package manager: pnpm
- Testing: vitest
- Deployment: Vercel (push to `main` auto-deploys)

## Commands
- `pnpm dev` - start dev server
- `pnpm build` - production build
- `pnpm test` - run tests (vitest)
- `pnpm lint` - eslint

## Project Structure
```
src/
  app/
    page.tsx                              # Step 1: Registration form
    payment/page.tsx                      # Step 2: Payment instructions
    success/page.tsx                      # Stripe success redirect
    cancel/page.tsx                       # Stripe cancel redirect
    layout.tsx                            # Root layout
    globals.css                           # Tailwind imports
    api/
      create-checkout/route.ts            # Stripe proxy (server-side, protects API key)
      webhooks/payment-status/route.ts    # Payment status webhook from backend
      webhooks/payment-status/route.test.ts
  components/
    StepIndicator.tsx                     # Step 1/2 indicator
    CounterInput.tsx                      # +/- attendee counter
  lib/
    types.ts                              # RegistrationState interface
    utils.ts                              # Fee calc, ID generation, sessionStorage
    api.ts                                # Google Sheet POST, Stripe checkout, lookup
```

## Key Business Rules
- $5 per person (adults and children same price)
- Min 1 adult, max 50 per counter
- Processing fee for credit card only: (subtotal * 0.022 + 0.30)
- Registration ID: 7-char uppercase alphanumeric via crypto.getRandomValues()
- Campaign: "2026MothersDay", Display name: "CMT Mothers Day"
- eTransfer email: chinmayatoronto@gmail.com
- Google Sheet is the source of truth for registrations

## API Endpoints
- `POST /api/create-checkout` - Stripe checkout proxy (Zod validated, rate limited, price verified server-side)
- `POST /api/webhooks/payment-status` - Receives `{registrationId, paymentStatus}` from backend

## Security
- Stripe API key is server-side only (no NEXT_PUBLIC_ prefix)
- All checkout requests validated with Zod schemas + server-side price verification
- Rate limiting: 5 req/min per IP on checkout endpoint
- Registration IDs use crypto.getRandomValues()
- Security headers configured in next.config.mjs
- Upstream errors logged server-side only, generic messages to client

## Environment Variables
Server-side only (never expose to client):
- `STRIPE_CHECKOUT_URL` - Stripe Cloud Run endpoint
- `STRIPE_API_KEY` - Stripe API key
- `WEBHOOK_API_KEY` - API key for payment status webhook authentication

Client-side (NEXT_PUBLIC_):
- `NEXT_PUBLIC_GOOGLE_SHEET_URL` - Google Apps Script endpoint
- `NEXT_PUBLIC_ETRANSFER_EMAIL` - eTransfer recipient email
- `NEXT_PUBLIC_PRICE_PER_PERSON` - price per person

## Git
- Remote: origin → git@github.com:CMTDeveloper/chinmaya-event-registration.git
- Author: CMT Developer <developer@chinmayatoronto.org>
- Branch: main (auto-deploys to Vercel)
