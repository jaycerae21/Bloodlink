-- 0003_sms_audit_and_abuse_limits.sql
-- Adds sms_logs, admin_audit_log, and DB-enforced blood_requests abuse limits.

create table if not exists public.sms_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id) on delete restrict,
  recipient_donor_id uuid not null references public.profiles(id) on delete cascade,
  sms_type text not null check (sms_type in ('custom', 'request_status')),
  status text not null check (status in ('sent', 'failed', 'skipped_opt_out', 'skipped_no_consent', 'rate_limited')),
  created_at timestamptz not null default now()
);

create index if not exists sms_logs_admin_created_idx
  on public.sms_logs (admin_id, created_at desc);

create index if not exists sms_logs_donor_created_idx
  on public.sms_logs (recipient_donor_id, created_at desc);

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id) on delete restrict,
  action text not null,
  target_type text not null check (target_type in ('blood_request', 'profile', 'data_request')),
  target_id uuid not null,
  old_status text,
  new_status text,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx
  on public.admin_audit_log (created_at desc);

create index if not exists admin_audit_log_target_idx
  on public.admin_audit_log (target_type, target_id);

alter table public.sms_logs enable row level security;
alter table public.admin_audit_log enable row level security;

drop policy if exists "Admins can view sms logs" on public.sms_logs;
create policy "Admins can view sms logs"
on public.sms_logs
for select
to authenticated
using (public.is_admin());

drop policy if exists "Admins can insert sms logs" on public.sms_logs;
create policy "Admins can insert sms logs"
on public.sms_logs
for insert
to authenticated
with check (public.is_admin() and admin_id = auth.uid());

drop policy if exists "Admins can view audit logs" on public.admin_audit_log;
create policy "Admins can view audit logs"
on public.admin_audit_log
for select
to authenticated
using (public.is_admin());

drop policy if exists "Admins can insert audit logs" on public.admin_audit_log;
create policy "Admins can insert audit logs"
on public.admin_audit_log
for insert
to authenticated
with check (public.is_admin() and admin_id = auth.uid());

-- Enforce blood_requests unit bounds and per-donor open/daily submission limits in the database.
create or replace function public.enforce_blood_request_limits()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  open_pending_count integer;
  daily_count integer;
begin
  if new.units_needed is null or new.units_needed < 1 or new.units_needed > 10 then
    raise exception 'Units needed must be between 1 and 10' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.consent_records where user_id = new.requester_id
  ) then
    raise exception 'Privacy consent is required before submitting a blood request' using errcode = '42501';
  end if;

  select count(*) into open_pending_count
  from public.blood_requests
  where requester_id = new.requester_id
    and status = 'pending';

  if open_pending_count >= 3 then
    raise exception 'Maximum of 3 open pending blood requests allowed per donor' using errcode = 'P0001';
  end if;

  select count(*) into daily_count
  from public.blood_requests
  where requester_id = new.requester_id
    and created_at >= now() - interval '24 hours';

  if daily_count >= 5 then
    raise exception 'Daily blood request limit (5 per 24 hours) reached' using errcode = 'P0001';
  end if;

  -- Force initial status to pending regardless of client payload
  new.status := 'pending';
  return new;
end;
$$;

drop trigger if exists trg_enforce_blood_request_limits on public.blood_requests;
create trigger trg_enforce_blood_request_limits
  before insert on public.blood_requests
  for each row execute function public.enforce_blood_request_limits();

notify pgrst, 'reload schema';
