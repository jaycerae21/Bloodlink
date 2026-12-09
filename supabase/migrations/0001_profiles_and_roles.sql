-- 0001_profiles_and_roles.sql
-- Idempotent base schema for public.profiles, signup trigger, is_admin(), and self-escalation guard.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  contact_number text,
  barangay text,
  blood_type text not null default 'Unknown',
  availability text not null default 'Not set',
  role text not null default 'donor' check (role in ('donor', 'admin')),
  consent boolean not null default false,
  sms_opt_out boolean not null default false,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected')),
  donor_status text not null default 'active' check (donor_status in ('active', 'inactive', 'unavailable', 'deferred')),
  previous_donation_count integer not null default 0 check (previous_donation_count >= 0),
  medical_condition_status text not null default 'prefer_not_to_say' check (medical_condition_status in ('yes', 'no', 'prefer_not_to_say')),
  medical_condition_details text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
  add column if not exists verification_status text not null default 'pending',
  add column if not exists donor_status text not null default 'active',
  add column if not exists previous_donation_count integer not null default 0,
  add column if not exists medical_condition_status text not null default 'prefer_not_to_say',
  add column if not exists medical_condition_details text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Ensure role check constraint exists cleanly
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('donor', 'admin'));
  end if;
end $$;

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_barangay_idx on public.profiles (barangay);

-- Authoritative admin check reading ONLY public.profiles.role (never user_metadata).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Trigger on auth.users insert: ALWAYS creates profile with role = 'donor',
-- ignoring any role supplied in raw_user_meta_data.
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
    'pending',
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

-- Prevent authenticated non-admin users from changing role, verification_status,
-- donor_status, or consent directly on public.profiles.
-- Service role / SQL editor calls (auth.uid() is null) and verified admins may update status fields.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Insufficient privilege to change profile role' using errcode = '42501';
    end if;
    if new.verification_status is distinct from old.verification_status then
      raise exception 'Insufficient privilege to change verification_status' using errcode = '42501';
    end if;
    if new.donor_status is distinct from old.donor_status then
      raise exception 'Insufficient privilege to change donor_status' using errcode = '42501';
    end if;
    if new.consent is distinct from old.consent then
      raise exception 'Insufficient privilege to modify consent directly' using errcode = '42501';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_privilege_escalation on public.profiles;
create trigger trg_prevent_profile_privilege_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

notify pgrst, 'reload schema';
