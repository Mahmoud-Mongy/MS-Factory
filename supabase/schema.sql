-- Malak & Sons — production schema.
-- Run once in the Supabase SQL editor (or `psql "$DATABASE_URL" -f supabase/schema.sql`).
-- Re-runnable: objects are created "if not exists" and policies are dropped first.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables

create table if not exists public.recipes (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  category text not null default 'Gelato',
  steps jsonb not null default '[]'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists public.products (
  id text primary key default gen_random_uuid()::text,
  name text not null unique,
  category text not null default 'Gelato',
  active boolean not null default true
);

create table if not exists public.materials (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  unit text not null default 'kg',
  threshold numeric not null default 0,
  category text
);

create table if not exists public.items (
  id text primary key default gen_random_uuid()::text,
  material text not null,
  supplier text,
  brand text,
  product text,
  pack_qty numeric,
  pack_unit text,
  base_unit text,
  pack_in_base numeric,
  price numeric,
  par_packs numeric,
  item_type text,
  notes text,
  is_primary boolean default false,
  active boolean default true
);

create table if not exists public.clients (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  phone text,
  email text,
  portal_id text unique,
  address text,
  prices jsonb
);

create table if not exists public.employees (
  id text primary key default gen_random_uuid()::text,
  emp_id text unique not null,
  name text not null
);

create table if not exists public.batches (
  id text primary key default gen_random_uuid()::text,
  batch_num text not null,
  recipe_name text not null,
  employee_name text,
  factor numeric not null default 1,
  start_time timestamptz not null default now(),
  end_time timestamptz,
  status text not null default 'running'
);

create table if not exists public.stock_moves (
  id text primary key default gen_random_uuid()::text,
  product text not null,
  delta numeric not null,
  reason text not null,
  batch_num text,
  client text,
  note text,
  employee text,
  invoice_number text,
  status text,
  created_at timestamptz not null default now()
);

create table if not exists public.material_moves (
  id text primary key default gen_random_uuid()::text,
  material text not null,
  delta numeric not null,
  unit text,
  reason text not null,
  batch_num text,
  supplier text,
  note text,
  employee text,
  item_id text,
  packs numeric,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id text primary key default gen_random_uuid()::text,
  number text not null unique,
  client text not null,
  client_info jsonb,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null default 0,
  total numeric not null default 0,
  note text,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id text primary key default gen_random_uuid()::text,
  client text not null,
  amount numeric not null,
  method text,
  note text,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key default gen_random_uuid()::text,
  client text not null,
  items jsonb not null default '[]'::jsonb,
  status text not null default 'pending',
  invoice_number text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.schedule (
  id text primary key default gen_random_uuid()::text,
  day date not null,
  recipe_name text not null,
  qty numeric not null default 0
);

create table if not exists public.punches (
  id text primary key default gen_random_uuid()::text,
  emp_id text not null,
  emp_name text not null,
  clock_in timestamptz not null default now(),
  clock_out timestamptz,
  breaks jsonb not null default '[]'::jsonb,
  lunches jsonb not null default '[]'::jsonb,
  in_lat double precision, in_lng double precision, in_dist double precision,
  out_lat double precision, out_lng double precision, out_dist double precision,
  geo_flag boolean not null default false
);

create table if not exists public.business (
  id integer primary key default 1,
  name text not null default 'Malak & Sons',
  address text, phone text, email text,
  pay_etransfer text, pay_bank text, pay_cheque text, pay_note text,
  pay_card_on boolean not null default true,
  geo_on boolean not null default false,
  geo_lat double precision, geo_lng double precision,
  geo_radius_m integer not null default 150,
  constraint business_singleton check (id = 1)
);

create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  email text not null unique
);

-- ---------------------------------------------------------------- indexes

create index if not exists stock_moves_created_idx on public.stock_moves (created_at desc);
create index if not exists material_moves_created_idx on public.material_moves (created_at desc);
create index if not exists invoices_created_idx on public.invoices (created_at desc);
create index if not exists payments_client_idx on public.payments (client);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists schedule_day_idx on public.schedule (day);
create index if not exists punches_emp_idx on public.punches (emp_id, clock_in desc);

-- ---------------------------------------------------------------- RLS

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

grant execute on function public.is_admin() to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'recipes','products','materials','items','clients','employees','batches',
    'stock_moves','material_moves','invoices','payments','orders','schedule',
    'punches','business','admins'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists staff_select on public.%I', t);
    execute format('drop policy if exists staff_insert on public.%I', t);
    execute format('drop policy if exists staff_update on public.%I', t);
    execute format('drop policy if exists admin_delete on public.%I', t);
    execute format('create policy staff_select on public.%I for select to authenticated using (true)', t);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (true)', t);
    execute format('create policy staff_update on public.%I for update to authenticated using (true) with check (true)', t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;
end $$;

-- Supabase grants new tables to authenticated by default; be explicit so the
-- schema behaves the same when applied with psql.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Seed: the first admin, then the single business row.
insert into public.admins (email)
select 'admin@malakandsons.com'
where not exists (select 1 from public.admins);

insert into public.business (id, name)
values (1, 'Malak & Sons')
on conflict (id) do nothing;
