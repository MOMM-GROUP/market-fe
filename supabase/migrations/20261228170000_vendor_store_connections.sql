-- Stores that vendors connect, and the products read from them.
-- Only the server (service_role) can touch these tables. Row security is on with no
-- policies, and browser roles have no grants, so store keys can never reach a browser.

create table public.store_connections (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors (id) on delete cascade,
  kind text not null check (kind in ('shopify_link', 'woocommerce', 'feed')),
  address text not null,
  status text not null default 'ready'
    check (status in ('awaiting_store_approval', 'ready', 'connected', 'error', 'disconnected')),
  credentials text,
  state_hash text unique,
  state_expires_at timestamptz,
  -- When the vendor confirmed that MOMM may show these products and photos.
  permission_given_at timestamptz not null,
  product_count integer not null default 0,
  last_attempt_at timestamptz,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (vendor_id, address)
);

create index store_connections_refresh_idx
  on public.store_connections (last_attempt_at nulls first)
  where status in ('ready', 'connected', 'error');

create table public.store_products (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.store_connections (id) on delete cascade,
  external_id text not null,
  name text not null,
  url text not null,
  description text,
  brand text,
  product_type text,
  price numeric,
  currency text,
  available boolean,
  gtin text,
  images jsonb not null default '[]',
  tags jsonb not null default '[]',
  variants jsonb not null default '[]',
  -- MOMM's decision. A refresh never changes it.
  review_status text not null default 'awaiting_review'
    check (review_status in ('awaiting_review', 'approved', 'rejected')),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null,
  removed_at timestamptz,
  unique (connection_id, external_id)
);

create index store_products_review_idx on public.store_products (review_status, first_seen_at);

alter table public.store_connections enable row level security;
alter table public.store_products enable row level security;
revoke all on public.store_connections, public.store_products from anon, authenticated;
grant select, insert, update, delete on public.store_connections, public.store_products to service_role;
