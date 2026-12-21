-- RLS Verification Test Suite
-- Run inside Supabase SQL Editor or psql against a staging/dev database.
-- Everything executes inside a single transaction and rolls back cleanly at the end.

begin;

do $$
declare
  donor_a_id uuid := '11111111-1111-4111-8111-111111111111';
  donor_b_id uuid := '22222222-2222-4222-8222-222222222222';
  admin_id   uuid := '33333333-3333-4333-8333-333333333333';
  non_donor_id uuid := '77777777-7777-4777-8777-777777777777';
  row_count  integer;
  blocked    boolean;
begin
  -- Seed auth.users (triggers handle_new_user -> creates donor / non_donor profiles)
  insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, aud, role, created_at, updated_at)
  values
    (donor_a_id, 'donor_a@test.local', 'hash', now(), '{}'::jsonb, '{"role":"admin","full_name":"Donor A"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (donor_b_id, 'donor_b@test.local', 'hash', now(), '{}'::jsonb, '{"full_name":"Donor B"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (admin_id,   'admin@test.local',   'hash', now(), '{}'::jsonb, '{"full_name":"Admin User"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (non_donor_id, 'nondonor@test.local', 'hash', now(), '{}'::jsonb, '{"signup_role":"non_donor","full_name":"Non Donor User"}'::jsonb, 'authenticated', 'authenticated', now(), now());

  -- Verify trigger ignored client-supplied role='admin' in raw_user_meta_data
  select count(*) into row_count from public.profiles where id = donor_a_id and role = 'donor';
  if row_count <> 1 then
    raise exception 'TEST FAILED: handle_new_user did not force role = donor';
  end if;

  -- Verify trigger accepted whitelisted signup_role='non_donor'
  select count(*) into row_count from public.profiles where id = non_donor_id and role = 'non_donor';
  if row_count <> 1 then
    raise exception 'TEST FAILED: handle_new_user did not assign role = non_donor';
  end if;

  -- Promote admin user via privileged session (auth.uid() is null)
  update public.profiles set role = 'admin', verification_status = 'approved' where id = admin_id;

  -- Record consent for donors & non-donor so blood_request insert trigger allows requests
  insert into public.consent_records (user_id, policy_version)
  values (donor_a_id, '2026-01'), (donor_b_id, '2026-01'), (non_donor_id, '2026-01');

  -- Seed a blood request for Donor B as privileged user
  insert into public.blood_requests (requester_id, requester_name, requester_email, patient_name, blood_type, units_needed, urgency, barangay, hospital)
  values (donor_b_id, 'Donor B', 'donor_b@test.local', 'Patient B', 'O+', 1, 'normal', 'Tankulan', 'Phillips Memorial Hospital');

  -- =========================================================================
  -- Act as Donor A (note: JWT user_metadata claims role='admin' to prove RLS ignores it!)
  -- =========================================================================
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object(
    'sub', donor_a_id::text,
    'role', 'authenticated',
    'user_metadata', json_build_object('role', 'admin')
  )::text, true);

  -- 1. Donor A cannot read Donor B's profile
  select count(*) into row_count from public.profiles where id = donor_b_id;
  if row_count <> 0 then
    raise exception 'TEST FAILED: Donor A could read Donor B profile';
  end if;

  -- 2. Donor A cannot escalate own role
  blocked := false;
  begin
    update public.profiles set role = 'admin' where id = donor_a_id;
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A was able to update own role';
  end if;

  -- 3. Donor A cannot update own verification_status
  blocked := false;
  begin
    update public.profiles set verification_status = 'approved' where id = donor_a_id;
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A was able to update verification_status';
  end if;

  -- 3b. Donor A cannot update verification_grace_until directly
  blocked := false;
  begin
    update public.profiles set verification_grace_until = now() + interval '365 days' where id = donor_a_id;
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A was able to extend verification_grace_until';
  end if;

  -- 4. Donor A cannot read Donor B's blood requests
  select count(*) into row_count from public.blood_requests where requester_id = donor_b_id;
  if row_count <> 0 then
    raise exception 'TEST FAILED: Donor A could read Donor B blood_requests';
  end if;

  -- 5. Donor A cannot insert a blood_request for Donor B
  blocked := false;
  begin
    insert into public.blood_requests (requester_id, requester_name, requester_email, patient_name, blood_type, units_needed, urgency, barangay, hospital)
    values (donor_b_id, 'Spoof', 'donor_a@test.local', 'Patient X', 'A+', 1, 'normal', 'Alae', 'Phillips Memorial Hospital');
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A inserted blood_request for Donor B';
  end if;

  -- 6. Non-admin cannot write blood_inventory or sms_logs
  blocked := false;
  begin
    insert into public.blood_inventory (blood_type, units_available) values ('O+', 5);
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A wrote to blood_inventory';
  end if;

  blocked := false;
  begin
    insert into public.sms_logs (admin_id, recipient_donor_id, sms_type, status, provider, delivery_status)
    values (donor_a_id, donor_b_id, 'custom', 'sent', 'unisms', 'sent');
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A inserted into sms_logs';
  end if;

  select count(*) into row_count from public.sms_logs;
  if row_count <> 0 then
    raise exception 'TEST FAILED: Donor A was able to read sms_logs';
  end if;

  -- 7. Abuse limit: Donor A can submit 3 pending requests, 4th is blocked
  insert into public.blood_requests (requester_id, requester_name, requester_email, patient_name, blood_type, units_needed, urgency, barangay, hospital)
  values
    (donor_a_id, 'Donor A', 'donor_a@test.local', 'P1', 'O+', 1, 'normal', 'Tankulan', 'Phillips Memorial Hospital'),
    (donor_a_id, 'Donor A', 'donor_a@test.local', 'P2', 'O+', 1, 'normal', 'Tankulan', 'Phillips Memorial Hospital'),
    (donor_a_id, 'Donor A', 'donor_a@test.local', 'P3', 'O+', 1, 'normal', 'Tankulan', 'Phillips Memorial Hospital');

  blocked := false;
  begin
    insert into public.blood_requests (requester_id, requester_name, requester_email, patient_name, blood_type, units_needed, urgency, barangay, hospital)
    values (donor_a_id, 'Donor A', 'donor_a@test.local', 'P4', 'O+', 1, 'normal', 'Tankulan', 'Phillips Memorial Hospital');
  exception when raise_exception then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A exceeded 3 open pending blood requests';
  end if;

  -- =========================================================================
  -- Act as Non-Donor: cannot read others' profiles/requests, cannot switch role,
  -- can insert & read only their own blood requests
  -- =========================================================================
  perform set_config('request.jwt.claims', json_build_object(
    'sub', non_donor_id::text,
    'role', 'authenticated'
  )::text, true);

  select count(*) into row_count from public.profiles where id = donor_b_id;
  if row_count <> 0 then
    raise exception 'TEST FAILED: Non-donor could read Donor B profile';
  end if;

  blocked := false;
  begin
    update public.profiles set role = 'donor' where id = non_donor_id;
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Non-donor was able to change own role';
  end if;

  select count(*) into row_count from public.blood_requests where requester_id = donor_b_id;
  if row_count <> 0 then
    raise exception 'TEST FAILED: Non-donor could read Donor B blood_requests';
  end if;

  blocked := false;
  begin
    insert into public.blood_requests (requester_id, requester_name, requester_email, patient_name, blood_type, units_needed, urgency, barangay, hospital)
    values (donor_b_id, 'Spoof', 'nondonor@test.local', 'Patient Y', 'O+', 1, 'normal', 'Tankulan', 'Phillips Memorial Hospital');
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Non-donor inserted blood_request for Donor B';
  end if;

  insert into public.blood_requests (requester_id, requester_name, requester_email, patient_name, blood_type, units_needed, urgency, barangay, hospital)
  values (non_donor_id, 'Non Donor User', 'nondonor@test.local', 'Patient ND', 'O+', 1, 'normal', 'Tankulan', 'Phillips Memorial Hospital');

  select count(*) into row_count from public.blood_requests where requester_id = non_donor_id;
  if row_count <> 1 then
    raise exception 'TEST FAILED: Non-donor could not read own blood_request';
  end if;

  -- =========================================================================
  -- Act as Admin
  -- =========================================================================
  perform set_config('request.jwt.claims', json_build_object(
    'sub', admin_id::text,
    'role', 'authenticated'
  )::text, true);

  select count(*) into row_count from public.profiles where id in (donor_a_id, donor_b_id);
  if row_count <> 2 then
    raise exception 'TEST FAILED: Admin could not read donor profiles';
  end if;

  update public.profiles set verification_status = 'approved' where id = donor_a_id;

  insert into public.admin_audit_log (admin_id, action, target_type, target_id, old_status, new_status)
  values (admin_id, 'update_donor_status', 'profile', donor_a_id, 'pending', 'approved');

  raise notice 'ALL RLS TESTS PASSED';
end $$;

rollback;
