-- Donor Card RLS & Storage Verification Suite
-- Run inside Supabase SQL Editor or psql against a staging/dev database after 0001..0004.
-- Executes inside a single rolled-back transaction.

begin;

do $$
declare
  donor_a_id uuid := '44444444-4444-4444-8444-444444444444';
  donor_b_id uuid := '55555555-5555-4555-8555-555555555555';
  admin_id   uuid := '66666666-6666-4666-8666-666666666666';
  non_donor_id uuid := '88888888-8888-4888-8888-888888888888';
  card_a_id  uuid;
  card_b_id  uuid;
  nd_card_id uuid;
  row_count  integer;
  blocked    boolean;
begin
  insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, aud, role, created_at, updated_at)
  values
    (donor_a_id, 'card_a@test.local', 'hash', now(), '{}'::jsonb, '{"full_name":"Card Donor A"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (donor_b_id, 'card_b@test.local', 'hash', now(), '{}'::jsonb, '{"full_name":"Card Donor B"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (admin_id,   'card_admin@test.local', 'hash', now(), '{}'::jsonb, '{"full_name":"Card Admin"}'::jsonb, 'authenticated', 'authenticated', now(), now()),
    (non_donor_id, 'nd_id@test.local', 'hash', now(), '{}'::jsonb, '{"signup_role":"non_donor","full_name":"Non Donor ID"}'::jsonb, 'authenticated', 'authenticated', now(), now());

  update public.profiles set role = 'admin', verification_status = 'approved' where id = admin_id;

  -- Act as Donor A: upload first card cleanly
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object(
    'sub', donor_a_id::text,
    'role', 'authenticated'
  )::text, true);

  insert into public.donor_cards (donor_id, storage_path, card_number)
  values (donor_a_id, donor_a_id::text || '/first-card.webp', 'DC-1001')
  returning id into card_a_id;

  -- Replace card: old card must be superseded and new card active
  insert into public.donor_cards (donor_id, storage_path, card_number)
  values (donor_a_id, donor_a_id::text || '/second-card.webp', 'DC-1002')
  returning id into card_a_id;

  select count(*) into row_count
  from public.donor_cards
  where donor_id = donor_a_id and superseded_at is null;
  if row_count <> 1 then
    raise exception 'TEST FAILED: Expected exactly 1 active donor card after replacement';
  end if;

  -- Donor A cannot insert a pre-approved card
  blocked := false;
  begin
    insert into public.donor_cards (donor_id, storage_path, status)
    values (donor_a_id, donor_a_id::text || '/forged.webp', 'approved');
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A could insert an approved donor card';
  end if;

  -- Donor A cannot update own status
  blocked := false;
  begin
    update public.donor_cards set status = 'approved' where id = card_a_id;
  exception when insufficient_privilege or raise_exception then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A was able to approve own donor card';
  end if;

  -- Seed Donor B card as privileged session
  perform set_config('role', 'postgres', true);
  insert into public.donor_cards (donor_id, storage_path, status)
  values (donor_b_id, donor_b_id::text || '/b-card.webp', 'approved')
  returning id into card_b_id;

  insert into storage.objects (bucket_id, name, owner, metadata)
  values ('donor-cards', donor_b_id::text || '/b-card.webp', donor_b_id, '{}'::jsonb);

  -- Switch back to Donor A: cannot see Donor B's card row, summary view row, or storage object
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object(
    'sub', donor_a_id::text,
    'role', 'authenticated'
  )::text, true);

  select count(*) into row_count from public.donor_cards where id = card_b_id;
  if row_count <> 0 then
    raise exception 'TEST FAILED: Donor A could read Donor B donor_cards row';
  end if;

  select count(*) into row_count from public.donor_card_status_summary where donor_id = donor_b_id;
  if row_count <> 0 then
    raise exception 'TEST FAILED: Donor A could read Donor B status summary';
  end if;

  select count(*) into row_count from storage.objects where bucket_id = 'donor-cards' and name = donor_b_id::text || '/b-card.webp';
  if row_count <> 0 then
    raise exception 'TEST FAILED: Donor A could select Donor B storage object';
  end if;

  blocked := false;
  begin
    insert into storage.objects (bucket_id, name, owner, metadata)
    values ('donor-cards', donor_b_id::text || '/hijack.webp', donor_a_id, '{}'::jsonb);
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Donor A uploaded into Donor B storage folder';
  end if;

  -- Switch to Admin: can read Donor A/B cards, storage objects, and review via transactional RPC
  perform set_config('request.jwt.claims', json_build_object(
    'sub', donor_a_id::text,
    'role', 'authenticated'
  )::text, true);

  blocked := false;
  begin
    perform public.review_donor_card(donor_a_id, card_a_id, 'approved', null, null, null, false);
  exception when insufficient_privilege then
    blocked := true;
  end;
  if not blocked then
    raise exception 'TEST FAILED: Non-admin donor A was able to call review_donor_card()';
  end if;

  -- Switch to Admin: call transactional review_donor_card() and verify atomic sync
  perform set_config('request.jwt.claims', json_build_object(
    'sub', admin_id::text,
    'role', 'authenticated'
  )::text, true);

  select count(*) into row_count from storage.objects where bucket_id = 'donor-cards' and name = donor_b_id::text || '/b-card.webp';
  if row_count <> 1 then
    raise exception 'TEST FAILED: Admin could not read Donor B storage object';
  end if;

  perform public.review_donor_card(donor_a_id, card_a_id, 'approved', null, 'DC-9999', null, true);

  select count(*) into row_count
  from public.profiles p
  join public.donor_cards dc on dc.donor_id = p.id
  where p.id = donor_a_id
    and p.verification_status = 'approved'
    and dc.id = card_a_id
    and dc.status = 'approved'
    and dc.card_number = 'DC-9999'
    and dc.verified_until is not null;
  if row_count <> 1 then
    raise exception 'TEST FAILED: review_donor_card() did not atomically update card and profile';
  end if;

  -- Replacing card as Donor A resets both card status and profiles.verification_status to pending
  perform set_config('request.jwt.claims', json_build_object(
    'sub', donor_a_id::text,
    'role', 'authenticated'
  )::text, true);

  insert into public.donor_cards (donor_id, storage_path, card_number)
  values (donor_a_id, donor_a_id::text || '/third-card.webp', 'DC-1003')
  returning id into card_a_id;

  select count(*) into row_count
  from public.profiles p
  join public.donor_cards dc on dc.donor_id = p.id
  where p.id = donor_a_id
    and p.verification_status = 'pending'
    and dc.id = card_a_id
    and dc.status = 'pending'
    and dc.verified_until is null;
  if row_count <> 1 then
    raise exception 'TEST FAILED: Replacing card did not reset profile verification_status to pending';
  end if;

  -- Deleting active card as Donor A resets profile verification_status back to unverified
  delete from public.donor_cards where donor_id = donor_a_id;
  select count(*) into row_count
  from public.profiles
  where id = donor_a_id and verification_status = 'unverified';
  if row_count <> 1 then
    raise exception 'TEST FAILED: Deleting card did not reset profile verification_status to unverified';
  end if;

  -- Non-donor valid ID isolation & review_donor_card() sync
  perform set_config('request.jwt.claims', json_build_object(
    'sub', non_donor_id::text,
    'role', 'authenticated'
  )::text, true);

  insert into public.donor_cards (donor_id, storage_path, card_number)
  values (non_donor_id, non_donor_id::text || '/valid-id.webp', 'ID-555')
  returning id into nd_card_id;

  select count(*) into row_count
  from public.donor_cards dc
  join public.profiles p on p.id = dc.donor_id
  where dc.id = nd_card_id
    and dc.document_type = 'valid_id'
    and p.verification_status = 'pending';
  if row_count <> 1 then
    raise exception 'TEST FAILED: Non-donor ID upload did not force document_type=valid_id and pending status';
  end if;

  select count(*) into row_count from public.donor_cards where id = card_b_id;
  if row_count <> 0 then
    raise exception 'TEST FAILED: Non-donor could read Donor B donor_cards row';
  end if;

  perform set_config('request.jwt.claims', json_build_object(
    'sub', admin_id::text,
    'role', 'authenticated'
  )::text, true);

  perform public.review_donor_card(non_donor_id, nd_card_id, 'approved', null, null, null, false);

  select count(*) into row_count
  from public.profiles p
  join public.donor_cards dc on dc.donor_id = p.id
  where p.id = non_donor_id
    and p.verification_status = 'approved'
    and dc.id = nd_card_id
    and dc.status = 'approved';
  if row_count <> 1 then
    raise exception 'TEST FAILED: review_donor_card() did not atomically approve non-donor valid ID';
  end if;

  raise notice 'ALL DONOR CARD RLS, RPC & STORAGE TESTS PASSED.';
end $$;

rollback;
