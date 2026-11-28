# MS-Factory

Production, stock and books for the factory, rebuilt screen by screen on top of the existing
Supabase database and deployed to Cloudflare Workers.

The app is a thin, fast client over one server-side contract: the `factory_load_bootstrap`
RPC returns the whole company snapshot (settings, items, stock layers, contacts, invoices,
payments, work orders, movements, ledger) in a single call. Screens read that snapshot and
derived totals; reports call the ledger RPCs (`get_profit_loss`, `get_trial_balance`,
`get_stock_valuation`).

## Screens

| Route | Screen | What it answers |
| --- | --- | --- |
| `/` | Dashboard | Sales, purchases, stock value, receivables, 12-month bars, top customers, reorder list, recent movements, debt ageing |
| `/summary` | Summary (المخلص) | The closing sheet for a month: trading account, cash movement, balances, production, stock by warehouse, closing checks |
| `/work-orders` | Work orders | Every run: planned vs produced, materials consumed, unit cost, outputs |
| `/items` | Items | Every item with variants, stock on hand and value |
| `/stock` | Stock on hand | FIFO valuation per item, variant and warehouse |
| `/movements` | Movements | Every in and out, with reference |
| `/invoices` | Invoices | Purchases, sales and returns with outstanding amounts |
| `/payments` | Payments | Money received and paid, and the invoices they settle |
| `/contacts` | Customers & suppliers | One ledger per contact with its running balance |
| `/reports` | Reports | Profit & loss and trial balance per month, straight from the ledger |
| `/accounts` | Chart of accounts | Posted accounts by type |
| `/settings` | Settings | Company profile, warehouses, units and team |

## Local development

```bash
npm install
npm run dev     # http://localhost:12000
npm run build   # typecheck + production bundle in dist/
```

## Environment

`.env.example` documents the two client-safe values. Both are defaults in `src/lib/env.ts`,
so the app works without an `.env` file.

| Variable | Meaning |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_KEY` | Publishable (anon) key — safe in the client bundle |

Never put a `service_role` / `sb_secret_` key in the client. Users sign in with their own
factory account; row access is governed by the memberships and RLS policies in the database.

## Deploy

```bash
npm run deploy   # build + wrangler deploy
```

`wrangler.jsonc` serves `dist/` as a single-page app on the `ms-factory` worker.

## Layout

```
src/
  app/        shell, navigation, router, auth, routes
  erp/        bootstrap types, API, store, derived totals (KPI)
  screens/    one file per screen
  ui/         primitives (buttons, cards, sheets, tables, icons)
  styles/     design tokens, base, shell, components, screen styles
```
