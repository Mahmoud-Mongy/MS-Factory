# Malak & Sons — Factory

Production, stock and billing for an artisan gelato & pastry workshop.
React + TypeScript + Vite, PWA-ready, Supabase (auth + Postgres), deployable to Cloudflare Workers/Pages.

## Screens

- **Dashboard** (`/`) — today's plan, alerts (low stock, pending orders, old balances), quick actions.
- **Summary** (`/summary`) — the day at a glance: KPIs, schedule, activity feed.
- **Production** — recipe picker → batch setup (multiplier) → step-by-step weighing → QR label.
- **Stock** — finished stock, shipments, batch lookup by QR/batch number, movement history.
- **Raw materials** — par levels, receiving, reorder sheet, item catalog, movement log.
- **Supplies**, **Schedule**, **Time clock** (breaks/lunch, optional geo check).
- **Sales** — clients, client portal orders, invoices, payments, balances, product catalog.
- **Insights** — reports, audit log, business info, admin (recipes, employees, admins).

## Local development

```bash
npm install
npm run dev          # http://localhost:12000
npm run dev -- --demo  # or open /?demo=1 for the in-browser demo dataset
```

`?demo=1` swaps the data layer for an in-memory dataset — no network, no real data.

## Environment

Copy `.env.example` to `.env`:

| Variable | Meaning |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_KEY` | Publishable (anon) key — safe in the client bundle |
| `VITE_DEMO` | `1` forces the demo dataset |

## Database

The app expects the schema in [`supabase/schema.sql`](supabase/schema.sql). Run it once in the
Supabase SQL editor. It creates every table, enables RLS (staff read/write, admin-only delete)
and seeds the `business` row plus one admin email.

After that, create staff accounts in **Authentication → Users** (email + password). An account
gets the owner/administrator role when its email also exists in `public.admins`.

## Deploy

```bash
npm run build
npx wrangler deploy     # Cloudflare Workers with static assets (wrangler.jsonc)
```

Any static host works too — `dist/` is a plain SPA, so rewrite unknown paths to `index.html`.

## Checks

```bash
npm run typecheck
npm run build
```
