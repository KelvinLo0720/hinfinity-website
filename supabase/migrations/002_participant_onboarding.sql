create extension if not exists pgcrypto;
create table if not exists public.participant_onboarding_invites (
 id uuid primary key default gen_random_uuid(),
 token_hash text not null unique,
 participant_ref text not null unique,
 participant_email text not null,
 expires_at timestamptz not null,
 used_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.participant_onboarding_submissions (
 id uuid primary key default gen_random_uuid(),
 invite_id uuid not null unique references public.participant_onboarding_invites(id),
 participant_ref text not null unique,
 chinese_name text not null, english_name text not null,
 email text not null, phone text not null,
 team_name text, biography text not null,
 photo_path text not null,
 dietary_preferences text[] not null,
 food_allergies text, emergency_name text not null,
 emergency_relationship text not null, emergency_phone text not null,
 media_consent boolean not null, profile_consent boolean not null,
 privacy_acknowledged boolean not null,
 signature_name text not null, consent_version text not null,
 signed_at timestamptz not null default now()
);
alter table public.participant_onboarding_invites enable row level security;
alter table public.participant_onboarding_submissions enable row level security;
revoke all on public.participant_onboarding_invites from anon, authenticated;
revoke all on public.participant_onboarding_submissions from anon, authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('participant-profile-photos','participant-profile-photos',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=excluded.allowed_mime_types;
