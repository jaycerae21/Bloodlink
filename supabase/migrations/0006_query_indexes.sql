-- 0006_query_indexes.sql
-- Adds composite indexes for common filter paths on blood_requests and profiles
-- (admin queue, reports date range filtering, SMS outreach, and map coverage).

create index if not exists profiles_role_created_idx
  on public.profiles (role, created_at desc);

create index if not exists profiles_role_donor_status_idx
  on public.profiles (role, donor_status);

create index if not exists blood_requests_requester_status_created_idx
  on public.blood_requests (requester_id, status, created_at desc);

create index if not exists blood_requests_status_created_idx
  on public.blood_requests (status, created_at desc);

create index if not exists blood_requests_created_blood_type_idx
  on public.blood_requests (created_at desc, blood_type);
