-- 03_admin_inspect_and_restore.sql
-- Exact SQL to inspect and restore an administrator account by user ID.
--
-- IMPORTANT:
-- 1. First run query #0 below to find the target admin's auth.users.id UUID.
-- 2. Replace '00000000-0000-0000-0000-000000000000' in queries 1-3 with that exact UUID.
-- 3. After running the restore statement(s), the admin MUST log out and log back in
--    (at /admin/login or /login) so their session refreshes cleanly.

-- 0. List users so you can copy the target admin's UUID
select
  u.id as user_id,
  u.email,
  u.raw_user_meta_data ->> 'role' as user_metadata_role,
  p.role as profile_role,
  u.created_at
from auth.users u
left join public.profiles p on p.id = u.id
order by u.created_at desc;

-- 1. Inspect current admin account state in auth.users and public.profiles
select
  u.id as user_id,
  u.email,
  u.raw_user_meta_data ->> 'role' as user_metadata_role,
  u.raw_app_meta_data ->> 'role' as app_metadata_role,
  p.role as profile_role,
  p.verification_status,
  p.donor_status
from auth.users u
left join public.profiles p on p.id = u.id
where u.id = '00000000-0000-0000-0000-000000000000'::uuid;

-- 2. Authoritative restore in public.profiles.role (used by BloodLink app, proxy, and RLS is_admin())
--    Creates the profile row if missing, or updates role = 'admin' if it exists, and returns the row.
insert into public.profiles (
  id,
  email,
  full_name,
  contact_number,
  barangay,
  blood_type,
  role,
  verification_status,
  donor_status
)
select
  u.id,
  u.email,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), 'BloodLink Administrator'),
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'contact_number'), ''), '09000000000'),
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'barangay'), ''), 'Tankulan'),
  'Unknown',
  'admin',
  'approved',
  'active'
from auth.users u
where u.id = '00000000-0000-0000-0000-000000000000'::uuid
on conflict (id) do update
  set role = 'admin',
      verification_status = 'approved',
      updated_at = now()
returning id, email, role, verification_status, donor_status, updated_at;

-- 3. Optional / Legacy sync: restore role = 'admin' in auth.users.raw_user_meta_data by user ID
--    (Only needed if any legacy tool/script still inspects user_metadata; app & RLS read public.profiles.role.)
update auth.users
set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin'),
    updated_at = now()
where id = '00000000-0000-0000-0000-000000000000'::uuid
returning id, email, raw_user_meta_data ->> 'role' as restored_user_metadata_role, updated_at;
