# Partner proposals

A small shared tool for two people: a lead board with notes, a rate card in US dollars, a quote builder that works out the partner fee, a case study library and a client proposal page. Slack posts to one shared channel.

Phase 1 leaves out contracts, signing, invoices, commissions, hours and resourcing.

## Stack

Next.js 16 (App Router, server actions), Drizzle on Postgres (Supabase, London), Tailwind 4. Hosted on Vercel.

## Rules the code keeps

- **White label.** A client page on a partner only lead can't be approved or published if any client visible text names the studio. Internal tool names are blocked on every page (`src/lib/white-label.ts`).
- **Nothing is sent.** Publishing makes a link work. People share links themselves. The client's "go ahead" button only records it and posts to Slack. No payments, no signing.
- **Base prices and the fee never reach the browser** on a client page (`src/lib/client-view.ts`).
- **The fee is its own setting**, not baked into prices. Gross up: client = base / (1 − fee). The studio is paid its exact base; rounding lands on the fee (`src/lib/pricing.ts`).
- **Proposal lines are snapshots** of the rate card, so a later price change never alters a proposal.
- **Any edit clears approvals.** The first N proposals (setting, default 10) need both people to approve.
- **Logs carry IDs, not message bodies or emails.**

## Environment

| Name | What |
|---|---|
| `DATABASE_URL` | Postgres as `app_user`, through the Supabase transaction pooler (port 6543) |
| `APP_URL` | The public base URL, used in links |
| `SLACK_WEBHOOK_URL` | Incoming webhook for the shared channel. Optional: without it, activity is only recorded |

## Commands

- `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm typecheck`, `pnpm lint`
- `pnpm db:generate` after a schema change, `pnpm db:migrate` to apply
- `pnpm db:seed` first run data (needs `SEED_STUDIO_EMAIL`, `SEED_PARTNER_EMAIL`)
- `pnpm invite you@example.com` prints a one time link to set a password (Settings can make these too)

## Database role

Migration `0001` creates `app_user` (no login) with grants and a row level security policy on every table. Nothing else has a policy, so the public Data API reads nothing. Set its password outside the repo:

```sql
alter role app_user login password '...';
```
