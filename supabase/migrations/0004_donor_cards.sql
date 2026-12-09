-- 0004_donor_cards.sql
-- Adds public.donor_cards (one active card per donor with replacement history),
-- private storage bucket 'donor-cards', storage & table RLS, read-only status view,
-- and extends admin_audit_log target_type for donor_card review events.

create table if not exists public.donor_cards (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  card_number text,
  issued_date date,
  expires_on date,
  rejection_reason text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  superseded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists donor_cards_one_active_per_donor_idx
  on public.donor_cards (donor_id)
  where superseded_at is null;

create index if not exists donor_cards_active_status_idx
  on public.donor_cards (status, created_at desc)
  where superseded_at is null;

-- Allow donor_card events in admin_audit_log
do $$
begin
  if exists (
    select 1
    from pg_constraint
    where conname = 'admin_audit_log_target_type_check'
      and conrelid = 'public.admin_audit_log'::regclass
  ) then
    alter table public.admin_audit_log
      drop constraint admin_audit_log_target_type_check;
  end if;

  alter table public.admin_audit_log
    add constraint admin_audit_log_target_type_check
    check (target_type in ('blood_request', 'profile', 'data_request', 'donor_card'));
end $$;

-- Guard donor_cards inserts/updates and keep active-row history on replacement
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
      new.rejection_reason := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
      new.superseded_at := null;
    end if;

    if new.storage_path not like (new.donor_id::text || '/%') then
      raise exception 'Invalid donor card storage path' using errcode = '22023';
    end if;

    -- Mark previous active card(s) as superseded while keeping history
    update public.donor_cards
    set superseded_at = now(),
        updated_at = now()
    where donor_id = new.donor_id
      and superseded_at is null
      and id <> new.id;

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

drop trigger if exists trg_guard_donor_card_mutation on public.donor_cards;
create trigger trg_guard_donor_card_mutation
  before insert or update on public.donor_cards
  for each row execute function public.guard_donor_card_mutation();

-- Read-only status summary view for request review queue (no storage_path or image exposed)
create or replace view public.donor_card_status_summary
  with (security_invoker = true) as
  select
    donor_id,
    status,
    issued_date,
    expires_on,
    updated_at
  from public.donor_cards
  where superseded_at is null;

-- RLS on public.donor_cards (default deny)
alter table public.donor_cards enable row level security;

drop policy if exists "Donors and admins can view donor cards" on public.donor_cards;
create policy "Donors and admins can view donor cards"
on public.donor_cards
for select
to authenticated
using (auth.uid() = donor_id or public.is_admin());

drop policy if exists "Donors can insert own pending donor card" on public.donor_cards;
create policy "Donors can insert own pending donor card"
on public.donor_cards
for insert
to authenticated
with check (
  auth.uid() = donor_id
  and status = 'pending'
  and rejection_reason is null
  and reviewed_by is null
  and reviewed_at is null
  and superseded_at is null
  and storage_path like (auth.uid()::text || '/%')
);

drop policy if exists "Admins can update donor cards" on public.donor_cards;
create policy "Admins can update donor cards"
on public.donor_cards
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Donors and admins can delete donor cards" on public.donor_cards;
create policy "Donors and admins can delete donor cards"
on public.donor_cards
for delete
to authenticated
using (auth.uid() = donor_id or public.is_admin());

-- Private Storage bucket 'donor-cards' (public = false)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'donor-cards',
  'donor-cards',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Storage RLS policies for donor-cards (folder convention: {donor_id}/{uuid}.{ext})
drop policy if exists "Donors upload own donor card folder" on storage.objects;
create policy "Donors upload own donor card folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'donor-cards'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Donors read own folder or admins read all donor cards" on storage.objects;
create policy "Donors read own folder or admins read all donor cards"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'donor-cards'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
  )
);

drop policy if exists "Donors delete own folder or admins delete donor cards" on storage.objects;
create policy "Donors delete own folder or admins delete donor cards"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'donor-cards'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
  )
);

notify pgrst, 'reload schema';
