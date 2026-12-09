-- 0005_donor_verification_workflow.sql
-- Makes registration-time donor card verification and profiles.verification_status
-- a single atomic workflow, adds verified_until (12-month re-verification default),
-- adds a configurable existing-donor grace window (default 30 days), and provides a
-- transactional SECURITY DEFINER review_donor_card() RPC checked via public.is_admin().

-- 1. Extend public.profiles for 'unverified' status and existing-donor grace deadline.
alter table public.profiles
  add column if not exists verification_grace_until timestamptz;

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.profiles'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%verification_status%'
  loop
    execute format('alter table public.profiles drop constraint %I', constraint_name);
  end loop;

  alter table public.profiles
    add constraint profiles_verification_status_check
    check (verification_status in ('unverified', 'pending', 'approved', 'rejected'));
end $$;

-- Backfill existing approved donors who do not yet have an active donor card with a
-- 30-day grace deadline from deployment. To customize this grace window, replace
-- '30 days' below before executing this migration.
do $$
declare
  existing_donor_grace_interval constant interval := interval '30 days';
begin
  update public.profiles p
  set verification_grace_until = coalesce(p.verification_grace_until, now() + existing_donor_grace_interval),
      updated_at = now()
  where p.role = 'donor'
    and p.verification_status = 'approved'
    and not exists (
      select 1
      from public.donor_cards dc
      where dc.donor_id = p.id
        and dc.superseded_at is null
    );
end $$;

-- New signups start as 'unverified' until they complete onboarding and upload a card.
alter table public.profiles
  alter column verification_status set default 'unverified';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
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
    'donor',
    false,
    'unverified',
    'active'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop policy if exists "Users can insert own donor profile" on public.profiles;
create policy "Users can insert own donor profile"
on public.profiles
for insert
to authenticated
with check (
  auth.uid() = id
  and role = 'donor'
  and verification_status in ('unverified', 'pending')
  and donor_status = 'active'
  and consent = false
);

-- Allow SECURITY DEFINER nested triggers (pg_trigger_depth() >= 2 with internal flag)
-- to synchronize consent / verification_status while blocking direct donor edits.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  is_nested_internal_sync boolean :=
    pg_trigger_depth() >= 2
    and current_setting('bloodlink.internal_sync', true) = 'on';
begin
  if auth.uid() is not null and not public.is_admin() and not is_nested_internal_sync then
    if new.role is distinct from old.role then
      raise exception 'Insufficient privilege to change profile role' using errcode = '42501';
    end if;
    if new.verification_status is distinct from old.verification_status then
      raise exception 'Insufficient privilege to change verification_status' using errcode = '42501';
    end if;
    if new.verification_grace_until is distinct from old.verification_grace_until then
      raise exception 'Insufficient privilege to change verification_grace_until' using errcode = '42501';
    end if;
    if new.donor_status is distinct from old.donor_status then
      raise exception 'Insufficient privilege to change donor_status' using errcode = '42501';
    end if;
    if new.consent is distinct from old.consent then
      raise exception 'Insufficient privilege to modify consent directly' using errcode = '42501';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.sync_profile_consent_from_record()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  perform set_config('bloodlink.internal_sync', 'on', true);
  update public.profiles
  set consent = true,
      updated_at = now()
  where id = new.user_id;
  perform set_config('bloodlink.internal_sync', 'off', true);
  return new;
end;
$$;

-- 2. Extend public.donor_cards with verified_until (re-verification date computed at approval).
alter table public.donor_cards
  add column if not exists verified_until date;

create or replace view public.donor_card_status_summary
  with (security_invoker = true) as
  select
    donor_id,
    status,
    issued_date,
    expires_on,
    updated_at,
    verified_until
  from public.donor_cards
  where superseded_at is null;

-- Keep donor_cards and profiles.verification_status synchronized on upload & removal.
create or replace function public.guard_donor_card_mutation()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not public.is_admin() then
      if new.donor_id <> auth.uid() then
        raise exception 'Cannot upload a donor card for another donor' using errcode = '42501';
      end if;
      new.status := 'pending';
      new.verified_until := null;
      new.rejection_reason := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
      new.superseded_at := null;
    end if;

    if new.storage_path not like (new.donor_id::text || '/%') then
      raise exception 'Invalid donor card storage path' using errcode = '22023';
    end if;

    -- Mark previous active card(s) as superseded while keeping history.
    update public.donor_cards
    set superseded_at = now(),
        updated_at = now()
    where donor_id = new.donor_id
      and superseded_at is null
      and id <> new.id;

    -- Uploading/replacing an active card moves verification back to pending.
    if new.superseded_at is null and new.status = 'pending' then
      perform set_config('bloodlink.internal_sync', 'on', true);
      update public.profiles
      set verification_status = 'pending',
          verification_grace_until = null,
          updated_at = now()
      where id = new.donor_id
        and role = 'donor';
      perform set_config('bloodlink.internal_sync', 'off', true);
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'Only administrators can review or update donor card records' using errcode = '42501';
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
      and role = 'donor';
    perform set_config('bloodlink.internal_sync', 'off', true);
  end if;

  return old;
end;
$$;

drop trigger if exists trg_sync_profile_on_donor_card_delete on public.donor_cards;
create trigger trg_sync_profile_on_donor_card_delete
  after delete on public.donor_cards
  for each row execute function public.sync_profile_on_donor_card_delete();

-- 3. Transactional admin review RPC: updates donor_cards, profiles.verification_status,
--    and admin_audit_log atomically after verifying public.is_admin().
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
    raise exception 'Only administrators can review donor cards' using errcode = '42501';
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
    raise exception 'Active donor card not found' using errcode = 'P0002';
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
    and role = 'donor';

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
    case when p_decision = 'approved' then 'approve_donor_card' else 'reject_donor_card' end,
    'donor_card',
    p_card_id,
    v_existing.status,
    p_decision
  );

  return jsonb_build_object(
    'card_id', p_card_id,
    'donor_id', p_donor_id,
    'status', p_decision,
    'verified_until', v_verified_until,
    'expires_on', v_effective_expires
  );
end;
$$;

revoke all on function public.review_donor_card(uuid, uuid, text, text, text, date, boolean) from public;
grant execute on function public.review_donor_card(uuid, uuid, text, text, text, date, boolean) to authenticated;

-- 4. Allow 'skipped_unverified' in sms_logs status constraint for verified-only SMS outreach.
do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.sms_logs'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%skipped_no_consent%'
  loop
    execute format('alter table public.sms_logs drop constraint %I', constraint_name);
  end loop;

  alter table public.sms_logs
    add constraint sms_logs_status_check
    check (status in ('sent', 'failed', 'skipped_opt_out', 'skipped_no_consent', 'skipped_unverified', 'rate_limited'));
end $$;

notify pgrst, 'reload schema';
