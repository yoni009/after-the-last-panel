-- After the Last Panel — Supabase Cloud Save & Entitlements Schema
-- Run this in your Supabase SQL Editor when enabling accounts & paid unlocks.

create table if not exists public.player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  save_data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.player_saves enable row level security;

create policy "Players can read own save"
  on public.player_saves for select
  using (auth.uid() = user_id);

create policy "Players can upsert own save"
  on public.player_saves for insert
  with check (auth.uid() = user_id);

create policy "Players can update own save"
  on public.player_saves for update
  using (auth.uid() = user_id);

create table if not exists public.player_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_sku text not null, -- e.g. 'act2_pass', 'supporter_pack'
  provider text not null,    -- e.g. 'stripe', 'lemonsqueezy', 'itch'
  provider_tx_id text unique not null,
  created_at timestamptz not null default now()
);

alter table public.player_entitlements enable row level security;

create policy "Players can view own entitlements"
  on public.player_entitlements for select
  using (auth.uid() = user_id);
-- Note: Inserts into player_entitlements should ONLY happen from your server webhook using the service_role key.

create table if not exists public.act2_waitlist (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  ending_chosen text,
  created_at timestamptz not null default now()
);

alter table public.act2_waitlist enable row level security;
create policy "Allow public waitlist insert"
  on public.act2_waitlist for insert
  with check (true);
