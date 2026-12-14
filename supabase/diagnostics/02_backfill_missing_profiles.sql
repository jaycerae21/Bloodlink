-- 02_backfill_missing_profiles.sql
-- Step A: READ-ONLY diagnostic query to inspect affected accounts before modifying anything.
-- Step B: Idempotent backfill that safely repairs non-admin accounts only (never alters existing roles).

-- =============================================================================
-- STEP A: READ-ONLY DIAGNOSTIC (Run this first!)
-- =============================================================================
select
  count(*) filter (where p.id is null) as auth_users_without_profile,
  count(*) filter (
    where p.id is not null
      and p.role = 'donor'
      and (
        nullif(trim(coalesce(p.full_name, '')), '') is null
        or nullif(trim(coalesce(p.contact_number, '')), '') is null
        or nullif(trim(coalesce(p.barangay, '')), '') is null
      )
  ) as half_saved_donor_profiles,
  count(*) filter (
    where p.id is null
      and exists (select 1 from public.consent_records cr where cr.user_id = u.id)
  ) as consent_without_profile,
  count(*) filter (
    where p.id is not null
      and p.consent = false
      and exists (select 1 from public.consent_records cr where cr.user_id = u.id)
  ) as consent_record_not_synced_to_profile
from auth.users u
left join public.profiles p on p.id = u.id;

-- Optional: Inspect the specific user IDs affected (no sensitive phone/health details shown)
select
  u.id as user_id,
  u.email,
  u.created_at as auth_created_at,
  p.id is not null as has_profile,
  p.role as profile_role,
  coalesce(u.raw_user_meta_data ->> 'role', '') as metadata_role,
  p.consent as profile_consent,
  exists (select 1 from public.consent_records cr where cr.user_id = u.id) as has_consent_record
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null
   or (p.consent = false and exists (select 1 from public.consent_records cr where cr.user_id = u.id))
   or (p.role = 'donor' and (
        nullif(trim(coalesce(p.full_name, '')), '') is null
        or nullif(trim(coalesce(p.contact_number, '')), '') is null
        or nullif(trim(coalesce(p.barangay, '')), '') is null
      ))
order by u.created_at desc;

-- =============================================================================
-- STEP B: IDEMPOTENT BACKFILL (Run in Supabase SQL Editor as postgres)
-- =============================================================================
-- 1. Create missing profile rows ONLY for non-admin auth.users (never auto-create or overwrite admins).
--    Skips any auth user whose raw_app_meta_data or raw_user_meta_data claims role = 'admin'
--    so those accounts can be reviewed explicitly via 03_admin_inspect_and_restore.sql.
insert into public.profiles (
  id,
  email,
  full_name,
  contact_number,
  barangay,
  blood_type,
  availability,
  role,
  consent,
  verification_status,
  donor_status
)
select
  u.id,
  u.email,
  nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''),
  nullif(trim(coalesce(u.raw_user_meta_data ->> 'contact_number', '')), ''),
  nullif(trim(coalesce(u.raw_user_meta_data ->> 'barangay', '')), ''),
  'Unknown',
  'Not set',
  'donor',
  exists (select 1 from public.consent_records cr where cr.user_id = u.id),
  case
    when exists (
      select 1
      from public.donor_cards dc
      where dc.donor_id = u.id
        and dc.superseded_at is null
        and dc.status = 'approved'
    ) then 'approved'
    when exists (
      select 1
      from public.donor_cards dc
      where dc.donor_id = u.id
        and dc.superseded_at is null
        and dc.status = 'rejected'
    ) then 'rejected'
    when exists (
      select 1
      from public.donor_cards dc
      where dc.donor_id = u.id
        and dc.superseded_at is null
        and dc.status = 'pending'
    ) then 'pending'
    else 'unverified'
  end,
  'active'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
  and lower(coalesce(u.raw_app_meta_data ->> 'role', '')) <> 'admin'
  and lower(coalesce(u.raw_user_meta_data ->> 'role', '')) <> 'admin'
on conflict (id) do nothing;

-- 2. Backfill blank email / full_name / contact_number / barangay from auth.users metadata
--    for existing donor rows without overwriting existing non-empty values or roles.
update public.profiles p
set
  email = coalesce(nullif(trim(p.email), ''), u.email),
  full_name = coalesce(nullif(trim(p.full_name), ''), nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '')),
  contact_number = coalesce(nullif(trim(p.contact_number), ''), nullif(trim(coalesce(u.raw_user_meta_data ->> 'contact_number', '')), '')),
  barangay = coalesce(nullif(trim(p.barangay), ''), nullif(trim(coalesce(u.raw_user_meta_data ->> 'barangay', '')), '')),
  consent = p.consent or exists (select 1 from public.consent_records cr where cr.user_id = p.id),
  updated_at = now()
from auth.users u
where p.id = u.id
  and p.role = 'donor'
  and (
    nullif(trim(coalesce(p.email, '')), '') is null
    or nullif(trim(coalesce(p.full_name, '')), '') is null
    or nullif(trim(coalesce(p.contact_number, '')), '') is null
    or nullif(trim(coalesce(p.barangay, '')), '') is null
    or (p.consent = false and exists (select 1 from public.consent_records cr where cr.user_id = p.id))
  );
