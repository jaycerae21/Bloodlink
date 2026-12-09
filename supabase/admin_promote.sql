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
begin
  select id into target_user_id
  from auth.users
  where lower(email) = lower(target_email)
  limit 1;

  if target_user_id is null then
    raise exception 'No auth.users account found for email: %', target_email;
  end if;

  insert into public.profiles (id, email, role, verification_status, donor_status)
  values (target_user_id, target_email, 'admin', 'approved', 'active')
  on conflict (id) do update
    set role = 'admin',
        verification_status = 'approved',
        updated_at = now();

  raise notice 'Promoted user % (%) to admin.', target_email, target_user_id;
end $$;
