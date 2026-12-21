-- 0010_non_donor_and_bulk_sms.sql
-- Additive, idempotent migration introducing the 'non_donor' role, valid ID document_type
-- support on public.donor_cards, updated RLS/triggers/RPCs, and 'sms_bulk' audit target_type.
--
-- Run order: Execute after 0001..0009 in Supabase SQL Editor.
-- Backfill: No live data backfill is needed; existing rows keep role = 'donor' / 'admin'
--           and existing donor_cards rows default to document_type = 'donor_card'.
-- Rollback note (only safe if no 'non_donor' profiles, 'valid_id' cards, or 'sms_bulk' audit rows exist):
--   1. Delete or convert any 'non_donor' / 'valid_id' / 'sms_bulk' rows first if reverting.
--   2. Restore profiles_role_check to ('donor', 'admin'), admin_audit_log_target_type_check to
--      ('blood_request', 'profile', 'data_request', 'donor_card'), and re-run 0005 & 0008 functions/policies.

begin;

-- 1. Extend public.profiles role CHECK constraint to allow 'non_donor'
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.profiles'::regclass
      and c.contype = 'c'
      and (
        c.conname = 'profiles_role_check'
        or pg_get_constraintdef(c.oid) ilike '%role%'
      )
  loop
    execute format('alter table public.profiles drop constraint %I', constraint_name);
  end loop;

  alter table public.profiles
    add constraint profiles_role_check
    check (role in ('donor', 'non_donor', 'admin'));
end $$;

-- 2. Update handle_new_user() trigger with strict metadata role whitelist ('donor' | 'non_donor')
--    Never allows 'admin' or arbitrary values from client-supplied metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_requested_role text;
  v_assigned_role text;
begin
  v_requested_role := lower(
    trim(
      coalesce(
        new.raw_user_meta_data ->> 'signup_role',
        new.raw_user_meta_data ->> 'role',
        ''
      )
    )
  );

  if v_requested_role = 'non_donor' then
    v_assigned_role := 'non_donor';
  else
    v_assigned_role := 'donor';
  end if;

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
    v_assigned_role,
    false,
    'unverified',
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

-- 3. Update profiles INSERT policy so fallback profile insert supports 'donor' and 'non_donor'
drop policy if exists "Users can insert own donor profile" on public.profiles;
drop policy if exists "Users can insert own member profile" on public.profiles;
create policy "Users can insert own member profile"
on public.profiles
for insert
to authenticated
with check (
  auth.uid() = id
  and role in ('donor', 'non_donor')
  and verification_status in ('unverified', 'pending')
  and donor_status = 'active'
  and consent = false
);

-- 4. Extend public.donor_cards with document_type ('donor_card' | 'valid_id')
alter table public.donor_cards
  add column if not exists document_type text not null default 'donor_card';

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.donor_cards'::regclass
      and c.contype = 'c'
      and (
        c.conname = 'donor_cards_document_type_check'
        or pg_get_constraintdef(c.oid) ilike '%document_type%'
      )
  loop
    execute format('alter table public.donor_cards drop constraint %I', constraint_name);
  end loop;

  alter table public.donor_cards
    add constraint donor_cards_document_type_check
    check (document_type in ('donor_card', 'valid_id'));
end $$;

create or replace view public.donor_card_status_summary
  with (security_invoker = true) as
  select
    donor_id,
    status,
    issued_date,
    expires_on,
    updated_at,
    verified_until,
    document_type
  from public.donor_cards
  where superseded_at is null;

-- 5. Generalize donor_cards triggers & review_donor_card() RPC for both 'donor' and 'non_donor'
create or replace function public.guard_donor_card_mutation()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_owner_role text;
begin
  if tg_op = 'INSERT' then
    select role into v_owner_role
    from public.profiles
    where id = new.donor_id;

    if v_owner_role is null or v_owner_role = 'admin' then
      raise exception 'Only donor or non-donor accounts can upload verification documents' using errcode = '42501';
    end if;

    if auth.uid() is not null and not public.is_admin() then
      if new.donor_id <> auth.uid() then
        raise exception 'Cannot upload a verification document for another user' using errcode = '42501';
      end if;
      new.status := 'pending';
      new.verified_until := null;
      new.rejection_reason := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
      new.superseded_at := null;
      new.document_type := case when v_owner_role = 'non_donor' then 'valid_id' else 'donor_card' end;
    else
      if new.document_type is null then
        new.document_type := case when v_owner_role = 'non_donor' then 'valid_id' else 'donor_card' end;
      end if;
    end if;

    if new.storage_path not like (new.donor_id::text || '/%') then
      raise exception 'Invalid verification document storage path' using errcode = '22023';
    end if;

    -- Mark previous active document(s) as superseded while keeping history.
    update public.donor_cards
    set superseded_at = now(),
        updated_at = now()
    where donor_id = new.donor_id
      and superseded_at is null
      and id <> new.id;

    -- Uploading/replacing an active document moves verification back to pending.
    if new.superseded_at is null and new.status = 'pending' then
      perform set_config('bloodlink.internal_sync', 'on', true);
      update public.profiles
      set verification_status = 'pending',
          verification_grace_until = null,
          updated_at = now()
      where id = new.donor_id
        and role in ('donor', 'non_donor');
      perform set_config('bloodlink.internal_sync', 'off', true);
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'Only administrators can review or update verification records' using errcode = '42501';
    end if;

    new.updated_at := now();
    return new;
  end if;

  return new;
end;
$$;

create or replace function public.sync_profile_on_donor_card_delete()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not exists (
    select 1
    from public.donor_cards
    where donor_id = old.donor_id
      and superseded_at is null
  ) then
    perform set_config('bloodlink.internal_sync', 'on', true);
    update public.profiles
    set verification_status = 'unverified',
        verification_grace_until = null,
        updated_at = now()
    where id = old.donor_id
      and role in ('donor', 'non_donor');
    perform set_config('bloodlink.internal_sync', 'off', true);
  end if;

  return old;
end;
$$;

drop trigger if exists trg_sync_profile_on_donor_card_delete on public.donor_cards;
create trigger trg_sync_profile_on_donor_card_delete
  after delete on public.donor_cards
  for each row execute function public.sync_profile_on_donor_card_delete();

create or replace function public.review_donor_card(
  p_donor_id uuid,
  p_card_id uuid,
  p_decision text,
  p_rejection_reason text default null,
  p_card_number text default null,
  p_expires_on date default null,
  p_update_card_meta boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_admin_id uuid := auth.uid();
  v_existing public.donor_cards%rowtype;
  v_reviewed_at timestamptz := now();
  v_effective_expires date;
  v_verified_until date;
  v_reason text;
  v_card_number text;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can review verification documents' using errcode = '42501';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected' using errcode = '22023';
  end if;

  v_reason := nullif(trim(coalesce(p_rejection_reason, '')), '');
  if p_decision = 'rejected' and (v_reason is null or length(v_reason) < 3) then
    raise exception 'A rejection reason (at least 3 characters) is required' using errcode = '22023';
  end if;

  select *
  into v_existing
  from public.donor_cards
  where id = p_card_id
    and donor_id = p_donor_id
    and superseded_at is null
  for update;

  if not found then
    raise exception 'Active verification document not found' using errcode = 'P0002';
  end if;

  if p_update_card_meta then
    v_card_number := nullif(trim(coalesce(p_card_number, '')), '');
    v_effective_expires := p_expires_on;
  else
    v_card_number := v_existing.card_number;
    v_effective_expires := v_existing.expires_on;
  end if;

  if p_decision = 'approved' then
    v_verified_until := coalesce(
      v_effective_expires,
      (timezone('Asia/Manila', v_reviewed_at)::date + interval '12 months')::date
    );
    v_reason := null;
  else
    v_verified_until := null;
  end if;

  update public.donor_cards
  set status = p_decision,
      card_number = v_card_number,
      expires_on = v_effective_expires,
      verified_until = v_verified_until,
      rejection_reason = v_reason,
      reviewed_by = v_admin_id,
      reviewed_at = v_reviewed_at,
      updated_at = v_reviewed_at
  where id = p_card_id;

  update public.profiles
  set verification_status = p_decision,
      verification_grace_until = null,
      updated_at = v_reviewed_at
  where id = p_donor_id
    and role in ('donor', 'non_donor');

  insert into public.admin_audit_log (
    admin_id,
    action,
    target_type,
    target_id,
    old_status,
    new_status
  )
  values (
    v_admin_id,
    case
      when v_existing.document_type = 'valid_id' and p_decision = 'approved' then 'approve_valid_id'
      when v_existing.document_type = 'valid_id' and p_decision = 'rejected' then 'reject_valid_id'
      when p_decision = 'approved' then 'approve_donor_card'
      else 'reject_donor_card'
    end,
    'donor_card',
    p_card_id,
    v_existing.status,
    p_decision
  );

  return jsonb_build_object(
    'card_id', p_card_id,
    'donor_id', p_donor_id,
    'document_type', v_existing.document_type,
    'status', p_decision,
    'verified_until', v_verified_until,
    'expires_on', v_effective_expires
  );
end;
$$;

revoke all on function public.review_donor_card(uuid, uuid, text, text, text, date, boolean) from public;
grant execute on function public.review_donor_card(uuid, uuid, text, text, text, date, boolean) to authenticated;

-- 6. Tighten blood_requests INSERT policy to allow 'donor' and 'non_donor' (never 'admin')
drop policy if exists "Donors can submit blood requests" on public.blood_requests;
drop policy if exists "Members can submit blood requests" on public.blood_requests;
create policy "Members can submit blood requests"
on public.blood_requests
for insert
to authenticated
with check (
  auth.uid() = requester_id
  and status = 'pending'
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role in ('donor', 'non_donor')
  )
);

-- 7. Extend admin_audit_log target_type CHECK to support 'sms_bulk' batch entries
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.admin_audit_log'::regclass
      and c.contype = 'c'
      and (
        c.conname = 'admin_audit_log_target_type_check'
        or pg_get_constraintdef(c.oid) ilike '%target_type%'
      )
  loop
    execute format('alter table public.admin_audit_log drop constraint %I', constraint_name);
  end loop;

  alter table public.admin_audit_log
    add constraint admin_audit_log_target_type_check
    check (target_type in ('blood_request', 'profile', 'data_request', 'donor_card', 'sms_bulk'));
end $$;

commit;

notify pgrst, 'reload schema';
