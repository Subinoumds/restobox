-- ============================================================
-- Miamboxd — Supabase Database Schema
-- "Letterboxd des restos" — MVP V1
-- ============================================================

-- Enable UUID generation
create extension if not exists "uuid-ossp";

-- ============================================================
-- 1. PROFILES (extends Supabase auth.users)
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text unique not null,
  avatar_url text,
  main_city text,
  default_visibility text not null default 'public'
    check (default_visibility in ('public', 'anonyme')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- RLS
alter table public.profiles enable row level security;

create policy "Profiles are viewable by everyone"
  on public.profiles for select using (true);

create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, pseudo, avatar_url, main_city)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'pseudo', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', null),
    coalesce(new.raw_user_meta_data ->> 'main_city', null)
  );
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ============================================================
-- 2. RESTAURANTS
-- ============================================================
create table public.restaurants (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  city text not null,
  address text,
  google_place_id text unique, -- Link to Google Places
  categories text[] default '{}',
  photo_url text,
  price_level integer default 2,
  average_rating numeric(2,1) default 0,
  validated_review_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- Prevent exact duplicates
create unique index idx_restaurants_unique
  on public.restaurants (lower(name), lower(city), lower(coalesce(address, '')));

-- RLS
alter table public.restaurants enable row level security;

create policy "Restaurants are viewable by everyone"
  on public.restaurants for select using (true);

create policy "Authenticated users can create restaurants"
  on public.restaurants for insert with check (auth.role() = 'authenticated');

create policy "Admins can update restaurants"
  on public.restaurants for update using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.is_admin = true
    )
  );


-- ============================================================
-- 3. VISITS (= avis / reviews)
-- ============================================================
create table public.visits (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  rating numeric(2,1) not null check (rating >= 0.5 and rating <= 5.0),
  review_text text,
  receipt_photo_url text not null,
  food_photo_url text,
  visibility text not null default 'public'
    check (visibility in ('public', 'anonyme')),
  status text not null default 'en_attente'
    check (status in ('en_attente', 'valide', 'rejete')),
  reject_reason text,
  visited_at date default current_date,
  created_at timestamptz not null default now()
);

-- RLS
alter table public.visits enable row level security;

-- Everyone can see validated public visits
create policy "Public validated visits are viewable by everyone"
  on public.visits for select using (
    (status = 'valide' and visibility = 'public')
    or (user_id = auth.uid())  -- users always see their own
  );

create policy "Admins can see all visits"
  on public.visits for select using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.is_admin = true
    )
  );

create policy "Authenticated users can create visits"
  on public.visits for insert with check (
    auth.uid() = user_id
  );

create policy "Admins can update visit status"
  on public.visits for update using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.is_admin = true
    )
  );

create policy "Users can update their own visits"
  on public.visits for update using (
    auth.uid() = user_id
  );

create policy "Users can delete their own visits"
  on public.visits for delete using (
    auth.uid() = user_id
  );


-- ============================================================
-- 4. REWARDS (récompenses mensuelles)
-- ============================================================
create table public.rewards (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null, -- city name or 'national'
  month text not null, -- format 'YYYY-MM'
  status text not null default 'attribue'
    check (status in ('attribue', 'en_cours', 'termine')),
  created_at timestamptz not null default now(),
  unique (scope, month) -- one winner per scope per month
);

-- RLS
alter table public.rewards enable row level security;

create policy "Rewards are viewable by everyone"
  on public.rewards for select using (true);

create policy "Admins can manage rewards"
  on public.rewards for all using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.is_admin = true
    )
  );


-- ============================================================
-- 5. FUNCTIONS & TRIGGERS
-- ============================================================

-- Recalculate restaurant stats when a visit is validated
create or replace function public.update_restaurant_stats()
returns trigger
language plpgsql
security definer
as $$
begin
  -- Only act when status changes to 'valide'
  if new.status = 'valide' and (old.status is null or old.status != 'valide') then
    update public.restaurants
    set
      average_rating = (
        select round(avg(rating)::numeric, 1)
        from public.visits
        where restaurant_id = new.restaurant_id and status = 'valide'
      ),
      validated_review_count = (
        select count(*)
        from public.visits
        where restaurant_id = new.restaurant_id and status = 'valide'
      )
    where id = new.restaurant_id;
  end if;

  -- Handle un-validation (if status moves away from 'valide')
  if old.status = 'valide' and new.status != 'valide' then
    update public.restaurants
    set
      average_rating = coalesce(
        (select round(avg(rating)::numeric, 1)
         from public.visits
         where restaurant_id = new.restaurant_id and status = 'valide'),
        0
      ),
      validated_review_count = (
        select count(*)
        from public.visits
        where restaurant_id = new.restaurant_id and status = 'valide'
      )
    where id = new.restaurant_id;
  end if;

  return new;
end;
$$;

create trigger on_visit_status_change
  after update of status on public.visits
  for each row execute function public.update_restaurant_stats();

-- Prevent users from auto-validating their visits
create or replace function public.prevent_status_update_by_user()
returns trigger
language plpgsql
security definer
as $$
declare
  is_current_user_admin boolean;
begin
  if new.status is distinct from old.status then
    select is_admin into is_current_user_admin from public.profiles where id = auth.uid();
    if coalesce(is_current_user_admin, false) = false then
      raise exception 'Only administrators can change the status of a visit.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_status_update_admin_only on public.visits;
create trigger enforce_status_update_admin_only
  before update on public.visits
  for each row execute function public.prevent_status_update_by_user();


-- ============================================================
-- 6. VIEWS (Classements)
-- ============================================================

-- Restaurant rankings view (requires at least 3 reviews)
drop view if exists public.v_restaurant_rankings;
create or replace view public.v_restaurant_rankings as
select
  r.id,
  r.google_place_id,
  r.name,
  r.city,
  r.address,
  r.categories,
  r.photo_url,
  r.average_rating,
  r.validated_review_count,
  rank() over (partition by r.city order by r.average_rating desc, r.validated_review_count desc) as city_rank
from public.restaurants r
where r.validated_review_count >= 3;

-- Monthly restaurant rankings view (Top Restos du mois)
drop view if exists public.v_monthly_restaurant_rankings;
create or replace view public.v_monthly_restaurant_rankings as
select
  r.id,
  r.google_place_id,
  r.name,
  r.city,
  r.address,
  r.categories,
  r.photo_url,
  to_char(v.visited_at, 'YYYY-MM') as month,
  round(avg(v.rating)::numeric, 1) as monthly_avg_rating,
  count(v.id) as monthly_review_count,
  rank() over (
    partition by r.city, to_char(v.visited_at, 'YYYY-MM')
    order by avg(v.rating) desc, count(v.id) desc
  ) as city_rank,
  rank() over (
    partition by to_char(v.visited_at, 'YYYY-MM')
    order by avg(v.rating) desc, count(v.id) desc
  ) as national_rank
from public.restaurants r
join public.visits v on v.restaurant_id = r.id
where v.status = 'valide'
group by r.id, r.google_place_id, r.name, r.city, r.address, r.categories, r.photo_url, to_char(v.visited_at, 'YYYY-MM');

-- Monthly "biggest eaters" rankings
drop view if exists public.v_monthly_rankings;
create or replace view public.v_monthly_rankings as
select
  v.user_id,
  p.pseudo,
  p.avatar_url,
  p.main_city as city,
  to_char(v.visited_at, 'YYYY-MM') as month,
  count(distinct case when r.city = p.main_city then v.restaurant_id else null end) as distinct_restaurants,
  count(distinct v.restaurant_id) as total_distinct_restaurants,
  rank() over (
    partition by p.main_city, to_char(v.visited_at, 'YYYY-MM')
    order by count(distinct case when r.city = p.main_city then v.restaurant_id else null end) desc
  ) as city_rank,
  rank() over (
    partition by to_char(v.visited_at, 'YYYY-MM')
    order by count(distinct v.restaurant_id) desc
  ) as national_rank
from public.visits v
join public.profiles p on p.id = v.user_id
join public.restaurants r on r.id = v.restaurant_id
where v.status = 'valide' and p.is_public = true
group by v.user_id, p.pseudo, p.avatar_url, p.main_city, to_char(v.visited_at, 'YYYY-MM');

-- Cumulative all-time rankings
drop view if exists public.v_cumulative_rankings;
create or replace view public.v_cumulative_rankings as
select
  v.user_id,
  p.pseudo,
  p.avatar_url,
  p.main_city as city,
  count(distinct case when r.city = p.main_city then v.restaurant_id else null end) as distinct_restaurants,
  count(distinct v.restaurant_id) as total_distinct_restaurants,
  count(distinct r.city) as total_cities,
  round(avg(v.rating)::numeric, 1) as avg_rating_given,
  rank() over (
    partition by p.main_city
    order by count(distinct case when r.city = p.main_city then v.restaurant_id else null end) desc
  ) as city_rank,
  rank() over (order by count(distinct v.restaurant_id) desc) as national_rank
from public.visits v
join public.profiles p on p.id = v.user_id
join public.restaurants r on r.id = v.restaurant_id
where v.status = 'valide' and p.is_public = true
group by v.user_id, p.pseudo, p.avatar_url, p.main_city;

-- Search function for restaurants (fuzzy matching)
create or replace function public.search_restaurants(
  search_query text,
  filter_city text default null
)
returns setof public.restaurants
language plpgsql
security definer
as $$
begin
  return query
  select *
  from public.restaurants
  where
    (name ilike '%' || search_query || '%'
     or address ilike '%' || search_query || '%'
     or search_query = any(categories))
    and (filter_city is null or city ilike '%' || filter_city || '%')
  order by
    case when name ilike search_query || '%' then 0 else 1 end,
    validated_review_count desc
  limit 20;
end;
$$;


-- ============================================================
-- 7. STORAGE BUCKETS (run in Supabase dashboard)
-- ============================================================
-- 7. STORAGE BUCKETS (run in Supabase dashboard)
-- ============================================================
-- Create these buckets and their policies in the Supabase SQL Editor:

-- 1. "receipts" — private bucket for ticket photos
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false) on conflict (id) do nothing;
drop policy if exists "Users can upload their own receipts." on storage.objects;
create policy "Users can upload their own receipts." on storage.objects for insert with check (bucket_id = 'receipts' and auth.role() = 'authenticated');
drop policy if exists "Admins can view receipts." on storage.objects;
create policy "Admins can view receipts." on storage.objects for select using (
  bucket_id = 'receipts' and 
  exists (
    select 1 from public.profiles
    where profiles.id = auth.uid() and profiles.is_admin = true
  )
);

-- 2. "food-photos" — public bucket for food/dish photos
insert into storage.buckets (id, name, public) values ('food-photos', 'food-photos', true) on conflict (id) do nothing;
create policy "Users can upload food photos." on storage.objects for insert with check (bucket_id = 'food-photos' and auth.role() = 'authenticated');
create policy "Food photos are publicly accessible." on storage.objects for select using (bucket_id = 'food-photos');

-- 3. "avatars" — public bucket for user profile photos
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict (id) do nothing;
drop policy if exists "Users can upload their own avatar." on storage.objects;
create policy "Users can upload their own avatar." on storage.objects for insert with check (
  bucket_id = 'avatars' and auth.role() = 'authenticated' and (auth.uid()::text = (string_to_array(name, '/'))[1])
);
drop policy if exists "Users can update their own avatar." on storage.objects;
create policy "Users can update their own avatar." on storage.objects for update using (
  bucket_id = 'avatars' and auth.role() = 'authenticated' and (auth.uid()::text = (string_to_array(name, '/'))[1])
);
drop policy if exists "Avatars are publicly accessible." on storage.objects;
create policy "Avatars are publicly accessible." on storage.objects for select using (bucket_id = 'avatars');

ALTER TABLE public.restaurants ADD COLUMN google_place_id text UNIQUE;
ALTER TABLE public.restaurants ADD COLUMN price_level integer DEFAULT 2;

UPDATE public.profiles SET is_admin = true WHERE pseudo = 'votre_pseudo';

-- ============================================================
-- 8. LATEST UPDATES
-- ============================================================
-- Run this in your Supabase dashboard to support multiple food photos
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS food_photos text[];

-- Run this in your Supabase dashboard to support anonymous reviews and private profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_public boolean DEFAULT true;
ALTER TABLE public.visits ADD COLUMN IF NOT EXISTS is_anonymous boolean DEFAULT false;

-- ============================================================
-- 9. RPC FUNCTIONS
-- ============================================================
-- Allow users to delete their own account
create or replace function public.delete_user()
returns void
language plpgsql
security definer
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

-- ============================================================
-- 10. LIKES SYSTEM
-- ============================================================
create table public.likes (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  visit_id uuid references public.visits(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, visit_id)
);

alter table public.likes enable row level security;

create policy "Users can see all likes"
  on public.likes for select
  using (true);

create policy "Users can insert their own likes"
  on public.likes for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own likes"
  on public.likes for delete
  using (auth.uid() = user_id);

-- ============================================================
-- 11. REPORTS & BLOCKS (UGC COMPLIANCE)
-- ============================================================

create table public.blocks (
  id uuid default gen_random_uuid() primary key,
  blocker_id uuid references public.profiles(id) on delete cascade not null,
  blocked_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(blocker_id, blocked_id)
);

alter table public.blocks enable row level security;

create policy "Users can see blocks they created"
  on public.blocks for select
  using (auth.uid() = blocker_id);

create policy "Users can insert their own blocks"
  on public.blocks for insert
  with check (auth.uid() = blocker_id);

create policy "Users can delete their own blocks"
  on public.blocks for delete
  using (auth.uid() = blocker_id);

create table public.reports (
  id uuid default gen_random_uuid() primary key,
  reporter_id uuid references public.profiles(id) on delete cascade not null,
  reported_visit_id uuid references public.visits(id) on delete cascade,
  reported_user_id uuid references public.profiles(id) on delete cascade,
  reason text not null,
  status text default 'pending' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.reports enable row level security;

-- Newsletter Subscribers Table
create table if not exists public.newsletter_subscribers (
  id uuid default gen_random_uuid() primary key,
  email text unique not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.newsletter_subscribers enable row level security;

create policy "Anyone can subscribe to newsletter"
  on public.newsletter_subscribers for insert
  with check (true);

create policy "Admins can view newsletter subscribers"
  on public.newsletter_subscribers for select
  using (true);

create policy "Users can insert their own reports"
  on public.reports for insert
  with check (auth.uid() = reporter_id);

-- ============================================================
-- 12. FOLLOWS (Social feature)
-- ============================================================
create table public.follows (
  follower_id uuid references public.profiles(id) on delete cascade not null,
  following_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (follower_id, following_id)
);

alter table public.follows enable row level security;

create policy "Follows are viewable by everyone"
  on public.follows for select using (true);

create policy "Users can insert their own follows"
  on public.follows for insert
  with check (auth.uid() = follower_id);

create policy "Users can delete their own follows"
  on public.follows for delete
  using (auth.uid() = follower_id);
