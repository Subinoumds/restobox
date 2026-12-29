-- ============================================================
-- Miamboxd — Push Notifications Migration
-- Run this once in your Supabase SQL Editor
-- ============================================================

-- 1. Store each user's Expo Push Token on their profile
alter table public.profiles
  add column if not exists expo_push_token text;

create index if not exists idx_profiles_expo_push_token
  on public.profiles (expo_push_token)
  where expo_push_token is not null;
