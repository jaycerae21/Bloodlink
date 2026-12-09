-- Owner-run SQL script to promote an existing registered user to administrator.
-- Run this in the Supabase Dashboard -> SQL Editor (as postgres / service role).
-- NEVER expose admin promotion through application code or public signup.
--
-- Instructions:
-- 1. Have the target admin sign up normally via /signup or create the user in Supabase Auth.
-- 2. Replace 'admin@example.com' below with that user's exact email address.
-- 3. Execute this script in the Supabase SQL Editor.

do $$
declare
  target_email text := 'admin@example.com';
  target_user_id uuid;
  target_full_name text;
  target_contact text;
  target_barangay text;
begin
  select
    id,
    coalesce(nullif(trim(raw_user_meta_data ->> 'full_name'), ''), 'BloodLink Administrator'),
    coalesce(nullif(trim(raw_user_meta_data ->> 'contact_number'), ''), '09000000000'),
    coalesce(nullif(trim(raw_user_meta_data ->> 'barangay'), ''), 'Tankulan')
  into target_user_id, target_full_name, target_contact, target_barangay
  from auth.users
  where lower(email) = lower(target_email)
  limit 1;

  if target_user_id is null then
    raise exception 'No auth.users account found for email: %', target_email;
  end if;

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
  values (
    target_user_id,
    target_email,
    target_full_name,
    target_contact,
    target_barangay,
    'Unknown',
    'admin',
    'approved',
    'active'
  )
  on conflict (id) do update
    set role = 'admin',
        verification_status = 'approved',
        full_name = coalesce(nullif(trim(public.profiles.full_name), ''), excluded.full_name),
        updated_at = now();

  raise notice 'Promoted user % (%) to admin.', target_email, target_user_id;
end $$;
