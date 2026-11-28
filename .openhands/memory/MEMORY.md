# Project Memory — Garment Factory System

## Identity
- CMT garment factory app, Arabic RTL, English digits, EGP (ج.م). Supabase/Postgres + PWA.
- Repo `Mahmoudmongy/Garment-Factory-System`, workdir `/workspace/project`, deploy `garment-factory.pages.dev`.
- Work directly on `main`, **no PRs**. Login `admin` / `Aseel-2014`.
- Usernames map to auth emails as `<username>@factory.internal` (`preview/db.js:636`).

## Layout
- `supabase/migrations/` — 91 files (through 0091). Next free number: **0092**.
  `0063` is used by two independent files — never rename or reuse a number.
- `supabase/tests/` — pgTAP-style suites, numbered; run by `tools/run_sql_tests.py`.
- `preview/js/` — 27 files; `00-core.js` holds `can()`, `SCREEN_PERM`, `SCREEN_FALLBACK`, router.
- `tools/` — 13 checkers (`check_*.py`), `apply_migrations.py`, `run_sql_tests.py`.

## Paging contract (bit me once — read before adding a list screen)
`preview/js/40-paging.js` keysets on an explicit allow list: `CURSOR_COLS` (view name →
sort key/type) plus `SEARCH_COLS` (searchable columns). `viewPage('name')` for a name
missing from `CURSOR_COLS` throws `E_PAGING_UNSUPPORTED`, and because that code is not in
`ERRORS`, the user just sees «حصل خطأ» on a screen whose data is fine. This is what broke
`#cut-orders` for every role that can open it. `tools/test_view_pagination.js` now scans
every `viewPage('...')` call site and fails if the name is unmapped.

Corollary: the local preview server (`tools/preview_server.py:_rest_get`) understands only
`eq.` filters, so search/`gt.` cursors 400 with `E_UNSUPPORTED_FILTER` locally while working
in production. Do not chase that as an app bug.

## Verify loop (works locally)
```bash
sudo dockerd & sleep 8; sudo chmod 666 /var/run/docker.sock
docker run -d --name gfspg -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=postgres postgres:15-alpine
python3 tools/run_sql_tests.py --container gfspg --db gf3 --rebuild   # applies migrations + runs suites
npm run build && npm run check:all
```
`apply_migrations.py` alone fails on `0002` (`schema "auth" does not exist`) — it needs
`tools/local_supabase_shim.sql`, which only `run_sql_tests.py --rebuild` loads.

## Permission model (root of most bugs)
- `has_permission()` short-circuits on `roles.is_superuser`, so **only `admin` bypasses checks**.
- `fn_require(key)` in every RPC is the real gate; hiding a button in JS is cosmetic.
- `rpc_assign_role_permission` refuses to grant a key the caller does not already hold —
  so a manager cannot unblock themselves; a missing default needs a migration.
- Migration 0008 seeded the catalogue and granted only `.view` keys. 18 action keys
  (`*.create/edit/delete/void/reverse`, `inventory.adjust`, `employee.*`) had **no role**.
  Fixed by `0070_seed_action_permission_defaults.sql`; guarded by `026_permission_coverage`.
- 7 of those 18 are catalogued but referenced by no function — granting them is inert.

## Known data anomaly
- Profile `sameh` holds **all 12 roles** at once, which makes any permission assertion
  on that account meaningless. Likely a test account; confirm before relying on it.

## Views, RLS and grants (the trap that keeps biting)
- `create or replace view` **drops reloptions**, so `security_invoker` is lost and the
  view runs as its owner, reading past RLS. Every view rebuild must end with
  `alter view public.X set (security_invoker = true);`. 0078 fixed three views that had
  lost it; `tools/test_rpc_contract.py` ("views run as their owner") is the guard, and
  `Deploy to Cloudflare Workers` runs it — read that job when a deploy goes red.
- A `security_invoker` view runs with the **reader's** privileges, so the reader needs
  EXECUTE on every function the view calls. Grant such `fn_*` helpers to `authenticated`
  (precedent: `fn_order_costs`, `fn_worker_due`) and add them to the allowlist in
  `supabase/tests/020_rpc_access_control.test.sql` with a comment saying why.
- **Corollary I hit:** such a helper must NOT be `security definer` unless it truly needs
  to bypass RLS. A wrapper around `has_permission()` (already granted to `authenticated`)
  needs no elevation, and marking it definer trips the 020 allowlist assertion. Least
  privilege first; only elevate when the body reads a table the caller can't.
- A SQL suite that reads a security_invoker view must `set local role authenticated;`
  first — reading as `service_role`/superuser hides missing grants (suite 032 did, and
  shipped a screen that raised `permission denied for function`).

## CI (both jobs gate the deploy)
- `Apply database migrations` — runs `tools/apply_migrations.py` on push to main.
  It tracks file checksums, so **never edit an already-applied migration**; add a new one.
- `Deploy to Cloudflare Workers` — RPC contract test + all SQL suites + static checks.
  Watch with `gh run list --workflow="..."`; `--log-failed` names the failing check.

## Frontend module bundling (bit me twice)
- `preview/js/*.js` are concatenated into `app.js` by BOTH `tools/build-static.js` and
  `server.js` — two independent exclusion lists. Keep them in sync (a named
  `STANDALONE` Set now does).
- Standalone modules: `12-cut-orders.js`, `30-reports.js`, `34-help.js`, `40-paging.js`.
  The bundled ones **share comment delimiters**: each file ends with a bare `/*` opener
  that the next file's title line closes. So extracting a module requires giving it its
  own `/*` header *and* its own closing `*/`; copying it verbatim yields
  `SyntaxError: Invalid or unexpected token`.
- Any new standalone module must also get a budget in `tools/perf_check.py`, or it
  silently escapes the size cap.

## Testing
- `npm run check:all` — static guards + node tests. New node tests must be appended
  there or they never run.
- SQL: `python3 tools/run_sql_tests.py --container gfspg --db gf_audit --rebuild`.
- **Guard blind spot:** `check_view_columns.py` traces `x.col` back to a view only when
  `x` is bound by a local view read. Rows arriving as a **function parameter** are
  unchecked — a wrong key there passes every static check and fails at runtime (shipped
  a bug where `l.bundle_id` was always undefined against a view exposing `id`).
  Cover such helpers with a vm test: real module + DOM stub, click real handlers,
  assert on `innerHTML`. `tools/test_cut_order_ui.js` is the pattern. Always verify the
  test FAILS when the fix is reverted — otherwise it asserts nothing.
- DOM-stub pitfall: nested `querySelector` must return a truthy element, not `null`,
  or handlers throw before the assertions run.

## Mirrored predicates
- `rpc_correct_cut_order` and `v_ui_cut_orders.has_work` must use the *same* predicate
  (`work_receipts` on `wa.stage_code <> 'cut'`). The cut stage's own receipt must not
  lock editing — the correction recalculates the cut wage, so counting it hides the
  edit button on every normal cut. Change one, change both (guarded by suite `029`).
- Remote Supabase (`xfttxitgwqvqztssbxra`) **does** get migrations automatically: the
  `Apply database migrations` GitHub workflow runs on push to main (secret
  `SUPABASE_DB_URL` is set). Local runs still need `tools/local_supabase_shim.sql`.
- Perf cap: `tools/perf_check.py` measures `dist/app.js`, so run
  `node tools/build-static.js` first — a stale dist shows phantom overages.
  Cap is 450KB raw; prefer deduping (one function + flag, shared column
  consts, `tbl()` helper) over raising it.
- `tools/run_db_tests_local.sh` deletes its container unless `--keep`, which
  leaves the browser on a dead DB (stale DOM + «اتصال متأخر»). Preview reads
  DB `gf3` on `127.0.0.1:55432`; rebuild it with the shim + migrations +
  `seed_base.sql` + `seed_demo.sql`, then re-read employee UUIDs (they change
  per seed) before linking a test worker.
- Reference dictionaries a worker must read (e.g. `reject_reasons`) get RLS
  `for select to authenticated using (true)` — not an admin permission gate.

## SQL suites must pass on demo data *and* on a clean rebuild
- Run both: `python3 tools/run_sql_tests.py --container gfspg --db gf3` (has demo
  data) and `--db gf_ci --rebuild` (89 migrations, empty). 34/34 in both.
- A suite passing only on the empty DB is broken — it measures shared data, not code.
- Absolute figures over a shared table need isolation: a dedicated month temp table
  for monthly overhead, an empty date window for row counts, or read the baseline
  first. Never assume a table is empty or that a fixture letter/code is unused.
- `fn_bundle_code(p_order, p_size)` — 2nd arg is the SIZE; the letter comes from the
  order's customer. Passing a letter there silently breaks the code format.

## Branch landscape (checked 2026-11-20)
- `main` is the single source of truth. Of 20 local branches not merged into `main`,
  almost all are already cherry-picked/squashed in — verify with
  `git cherry main <branch>` before assuming work is lost.
- Genuinely absent from `main`: `fix/ui-parity-22`'s `0030_employee_documents.sql`
  exists in main; suppliers (0031) and machine_edit (0029) are in main too.
  `refactor/split-app-js` is the split that main already adopted.
- Do NOT bulk-merge those branches — they are 160-270 commits behind and would
  revert current work.
- Deploy chain: push to main → `Apply database migrations` + `Secret scan` +
  `Deploy to Cloudflare Workers`. The deploy runs `npm run check:all`, so a
  comment that pushes a file over its raw-KB cap fails the whole deploy
  (`db.js` cap is 42KB raw and `app.js` 450KB — watch both when editing).

## This project (Malak & Sons, `/workspace/project`)
- Stack: React+TS+Vite, TanStack Query, Supabase auth/Postgres, Cloudflare worker assets.
- Production Supabase: `wgdldjvmjrvpzqivauii` (publishable key in `.env.example`).
  Its schema was **not** deployed as of 2026-11-28 — `supabase/schema.sql` is the file to run.
- `/` = Dashboard (quick actions + alerts), `/summary` = the analytical screen.
- Run `?demo=1` for the offline demo dataset; it is the fastest way to screenshot mobile QA.
- No `GITHUB_TOKEN` and no `git` repo (no commits) in the workspace: deliver a zip, don't push.
