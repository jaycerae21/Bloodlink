-- Blood request storage for donor submissions and admin review.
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

alter table if exists public.profiles
  add column if not exists verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected')),
  add column if not exists donor_status text not null default 'active' check (donor_status in ('active', 'inactive', 'unavailable', 'deferred')),
  add column if not exists previous_donation_count integer not null default 0 check (previous_donation_count >= 0),
  add column if not exists medical_condition_status text not null default 'prefer_not_to_say' check (medical_condition_status in ('yes', 'no', 'prefer_not_to_say')),
  add column if not exists medical_condition_details text;

create index if not exists blood_requests_requester_id_idx
  on public.blood_requests (requester_id);

create index if not exists blood_requests_status_created_at_idx
  on public.blood_requests (status, created_at desc);

create index if not exists blood_inventory_blood_type_idx
  on public.blood_inventory (blood_type);

create index if not exists blood_assignments_request_id_idx
  on public.blood_assignments (request_id);

alter table public.blood_requests enable row level security;
alter table public.blood_inventory enable row level security;
alter table public.blood_assignments enable row level security;

-- A signed-in donor can submit a request only for their own account.
drop policy if exists "Donors can submit blood requests" on public.blood_requests;
create policy "Donors can submit blood requests"
on public.blood_requests
for insert
to authenticated
with check (auth.uid() = requester_id);

-- Donors can see their own requests; admins can see all requests.
drop policy if exists "Donors and admins can view blood requests" on public.blood_requests;
create policy "Donors and admins can view blood requests"
on public.blood_requests
for select
to authenticated
using (
  auth.uid() = requester_id
  or (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
);

-- Only admins can change request status during review.
drop policy if exists "Admins can update blood requests" on public.blood_requests;
create policy "Admins can update blood requests"
on public.blood_requests
for update
to authenticated
using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');

-- Only admins can manage blood inventory.
drop policy if exists "Admins can manage blood inventory" on public.blood_inventory;
create policy "Admins can manage blood inventory"
on public.blood_inventory
for all
to authenticated
using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');

-- Admins can manage donor assignments; donors can view their own assignment records.
drop policy if exists "Admins can manage blood assignments" on public.blood_assignments;
create policy "Admins can manage blood assignments"
on public.blood_assignments
for all
to authenticated
using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin')
with check ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin');

drop policy if exists "Donors can view own assignments" on public.blood_assignments;
create policy "Donors can view own assignments"
on public.blood_assignments
for select
to authenticated
using (auth.uid() = donor_id);
