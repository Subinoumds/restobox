-- ============================================================
-- Miamboxd — Watchlist ("À tester") Cloud Sync Migration
-- Run this once in your Supabase SQL Editor
-- ============================================================

create table if not exists public.watchlist (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  place_id text not null,
  name text not null,
  city text,
  address text,
  photo_url text,
  rating numeric(2,1),
  price_level integer default 2,
  created_at timestamptz not null default now(),
  unique (user_id, place_id)
);

alter table public.watchlist enable row level security;

drop policy if exists "Watchlist is viewable for public profiles" on public.watchlist;
create policy "Watchlist is viewable for public profiles"
  on public.watchlist for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.profiles
      where profiles.id = watchlist.user_id and coalesce(profiles.is_public, true) = true
    )
  );

drop policy if exists "Users can insert into their own watchlist" on public.watchlist;
create policy "Users can insert into their own watchlist"
  on public.watchlist for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete from their own watchlist" on public.watchlist;
create policy "Users can delete from their own watchlist"
  on public.watchlist for delete
  using (auth.uid() = user_id);

create index if not exists idx_watchlist_user_id on public.watchlist (user_id);
create index if not exists idx_watchlist_place_id on public.watchlist (place_id);
