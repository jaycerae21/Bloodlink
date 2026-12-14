-- 0008_onboarding_profile_reliability.sql
-- Idempotent hardening migration ensuring public.profiles, public.consent_records,
-- public.donor_cards, grants, triggers, RLS policies, and constraints match 0001..0005
-- cleanly without weakening RLS or privilege-escalation guards.

-- 1. Ensure all required columns and safe defaults exist on public.profiles
alter table public.profiles
  add column if not exists email text,
  add column if not exists full_name text,
  add column if not exists contact_number text,
  add column if not exists barangay text,
  add column if not exists blood_type text not null default 'Unknown',
  add column if not exists availability text not null default 'Not set',
  add column if not exists role text not null default 'donor',
  add column if not exists consent boolean not null default false,
  add column if not exists sms_opt_out boolean not null default false,
  add column if not exists verification_status text not null default 'unverified',
  add column if not exists verification_grace_until timestamptz,
  add column if not exists donor_status text not null default 'active',
  add column if not exists previous_donation_count integer not null default 0,
  add column if not exists medical_condition_status text not null default 'prefer_not_to_say',
  add column if not exists medical_condition_details text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Align legacy NOT NULL columns created prior to 0001 so handle_new_user() and
-- admin promotion never fail with 23502 when metadata lacks name/phone.
alter table public.profiles
  alter column full_name drop not null,
  alter column contact_number drop not null,
  alter column blood_type set default 'Unknown',
  alter column availability set default 'Not set',
  alter column role set default 'donor',
  alter column consent set default false,
  alter column sms_opt_out set default false,
  alter column verification_status set default 'unverified',
  alter column donor_status set default 'active',
  alter column previous_donation_count set default 0,
  alter column medical_condition_status set default 'prefer_not_to_say';

-- 2. Remove any unexpected legacy CHECK constraints on blood_type or availability,
--    and ensure canonical CHECK constraints exist cleanly.
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.profiles'::regclass
      and c.contype = 'c'
      and (
        pg_get_constraintdef(c.oid) ilike '%blood_type%'
        or pg_get_constraintdef(c.oid) ilike '%availability%'
      )
  loop
    execute format('alter table public.profiles drop constraint %I', constraint_name);
  end loop;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('donor', 'admin'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_verification_status_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_verification_status_check
      check (verification_status in ('unverified', 'pending', 'approved', 'rejected'));
  end if;
end $$;

-- 3. Remove legacy pre-migration RLS policies on public.profiles that exposed
--    all profiles to public/anon, referenced auth.users/user_metadata, or
--    bypassed role='donor' insert restrictions.
drop policy if exists "Admins can view all profiles" on public.profiles;
drop policy if exists "Profiles are viewable by everyone" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can insert their own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Users can view their own profile" on public.profiles;

-- Re-ensure canonical policies from 0002 / 0005
drop policy if exists "Users can view own profile or admin all" on public.profiles;
create policy "Users can view own profile or admin all"
on public.profiles
for select
to authenticated
using (auth.uid() = id or public.is_admin());

drop policy if exists "Users can insert own donor profile" on public.profiles;
create policy "Users can insert own donor profile"
on public.profiles
for insert
to authenticated
with check (
  auth.uid() = id
  and role = 'donor'
  and verification_status in ('unverified', 'pending')
  and donor_status = 'active'
  and consent = false
);

drop policy if exists "Users can update own profile or admin all" on public.profiles;
create policy "Users can update own profile or admin all"
on public.profiles
for update
to authenticated
using (auth.uid() = id or public.is_admin())
with check (auth.uid() = id or public.is_admin());

-- 4. Lock down anon grants and ensure authenticated grants exist (RLS + triggers enforce row/column rules)
revoke all on public.profiles from anon;
revoke all on public.consent_records from anon;
revoke all on public.donor_cards from anon;

grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.consent_records to authenticated;
grant select, insert, delete on public.donor_cards to authenticated;

-- 5. Re-verify signup trigger and consent sync trigger
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (
    id,
    email,
    full_name,
    contact_number,
    barangay,
    role,
    consent,
    verification_status,
    donor_status
  )
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'contact_number', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'barangay', '')), ''),
    'donor',
    false,
    'unverified',
    'active'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.sync_profile_consent_from_record()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  perform set_config('bloodlink.internal_sync', 'on', true);
  update public.profiles
  set consent = true,
      updated_at = now()
  where id = new.user_id;
  perform set_config('bloodlink.internal_sync', 'off', true);
  return new;
end;
$$;

drop trigger if exists trg_sync_profile_consent on public.consent_records;
create trigger trg_sync_profile_consent
  after insert on public.consent_records
  for each row execute function public.sync_profile_consent_from_record();

notify pgrst, 'reload schema';
