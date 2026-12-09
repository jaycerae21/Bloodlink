-- 0002_rls_and_core_tables.sql
-- Enables RLS across all core tables, adds consent_records & data_requests,
-- and replaces all user_metadata role checks with public.is_admin().

create table if not exists public.blood_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  requester_name text not null,
  requester_email text not null,
  patient_name text not null,
  blood_type text not null,
  units_needed integer not null default 1 check (units_needed > 0),
  urgency text not null default 'normal' check (urgency in ('normal', 'urgent', 'critical')),
  barangay text not null,
  hospital text not null,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'fulfilled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.blood_inventory (
  id uuid primary key default gen_random_uuid(),
  blood_type text not null unique,
  units_available integer not null default 0 check (units_available >= 0),
  minimum_stock integer not null default 0 check (minimum_stock >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.blood_assignments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.blood_requests(id) on delete cascade,
  donor_id uuid not null references public.profiles(id) on delete cascade,
  donor_name text not null,
  donor_barangay text,
  blood_type text not null,
  units_needed integer not null default 1 check (units_needed > 0),
  status text not null default 'assigned' check (status in ('assigned', 'completed', 'cancelled')),
  assigned_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  policy_version text not null,
  accepted_at timestamptz not null default now(),
  unique (user_id, policy_version)
);

create index if not exists consent_records_user_policy_idx
  on public.consent_records (user_id, policy_version);

-- Sync profiles.consent = true via SECURITY DEFINER trigger when a user records consent.
create or replace function public.sync_profile_consent_from_record()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  update public.profiles
  set consent = true,
      updated_at = now()
  where id = new.user_id;
  return new;
end;
$$;

drop trigger if exists trg_sync_profile_consent on public.consent_records;
create trigger trg_sync_profile_consent
  after insert on public.consent_records
  for each row execute function public.sync_profile_consent_from_record();

-- Data export / deletion request records (RA 10173 data subject rights).
create table if not exists public.data_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check (request_type in ('export', 'deletion')),
  reason text,
  status text not null default 'pending' check (status in ('pending', 'completed', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists data_requests_user_id_idx
  on public.data_requests (user_id, created_at desc);

-- Enable RLS everywhere (default deny)
alter table public.profiles enable row level security;
alter table public.blood_requests enable row level security;
alter table public.blood_inventory enable row level security;
alter table public.blood_assignments enable row level security;
alter table public.consent_records enable row level security;
alter table public.data_requests enable row level security;

-- Ensure public.is_admin() exists even if 0001 was partially run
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

-- PROFILES policies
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
  and verification_status = 'pending'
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

-- CONSENT_RECORDS policies
drop policy if exists "Users can view own consent records or admin all" on public.consent_records;
create policy "Users can view own consent records or admin all"
on public.consent_records
for select
to authenticated
using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can insert own consent record" on public.consent_records;
create policy "Users can insert own consent record"
on public.consent_records
for insert
to authenticated
with check (auth.uid() = user_id);

-- BLOOD_REQUESTS policies
drop policy if exists "Donors can submit blood requests" on public.blood_requests;
create policy "Donors can submit blood requests"
on public.blood_requests
for insert
to authenticated
with check (
  auth.uid() = requester_id
  and status = 'pending'
);

drop policy if exists "Donors and admins can view blood requests" on public.blood_requests;
create policy "Donors and admins can view blood requests"
on public.blood_requests
for select
to authenticated
using (auth.uid() = requester_id or public.is_admin());

drop policy if exists "Admins can update blood requests" on public.blood_requests;
create policy "Admins can update blood requests"
on public.blood_requests
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- BLOOD_INVENTORY policies (admin-only)
drop policy if exists "Admins can manage blood inventory" on public.blood_inventory;
create policy "Admins can manage blood inventory"
on public.blood_inventory
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- BLOOD_ASSIGNMENTS policies (admin manage, donor select own)
drop policy if exists "Admins can manage blood assignments" on public.blood_assignments;
create policy "Admins can manage blood assignments"
on public.blood_assignments
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Donors can view own assignments" on public.blood_assignments;
create policy "Donors can view own assignments"
on public.blood_assignments
for select
to authenticated
using (auth.uid() = donor_id);

-- DATA_REQUESTS policies
drop policy if exists "Users can view own data requests or admin all" on public.data_requests;
create policy "Users can view own data requests or admin all"
on public.data_requests
for select
to authenticated
using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can insert own data requests" on public.data_requests;
create policy "Users can insert own data requests"
on public.data_requests
for insert
to authenticated
with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "Admins can update data requests" on public.data_requests;
create policy "Admins can update data requests"
on public.data_requests
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

notify pgrst, 'reload schema';
