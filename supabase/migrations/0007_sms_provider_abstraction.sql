-- 0007_sms_provider_abstraction.sql
-- Additive, idempotent migration extending public.sms_logs with provider-agnostic
-- delivery tracking columns (no message bodies or full phone numbers stored).

alter table public.sms_logs
  add column if not exists provider text,
  add column if not exists provider_message_id text,
  add column if not exists delivery_status text,
  add column if not exists error_category text,
  add column if not exists attempt_count integer not null default 0,
  add column if not exists delivered_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'sms_logs_provider_check'
      and conrelid = 'public.sms_logs'::regclass
  ) then
    alter table public.sms_logs
      add constraint sms_logs_provider_check
      check (provider is null or provider in ('textbee', 'semaphore', 'twilio', 'fake'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sms_logs_delivery_status_check'
      and conrelid = 'public.sms_logs'::regclass
  ) then
    alter table public.sms_logs
      add constraint sms_logs_delivery_status_check
      check (
        delivery_status is null
        or delivery_status in ('queued', 'sent', 'delivered', 'failed', 'unconfirmed')
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sms_logs_error_category_check'
      and conrelid = 'public.sms_logs'::regclass
  ) then
    alter table public.sms_logs
      add constraint sms_logs_error_category_check
      check (
        error_category is null
        or error_category in (
          'invalid_number',
          'insufficient_credit',
          'rate_limited',
          'provider_down',
          'device_offline',
          'unauthorized',
          'unconfigured',
          'unknown'
        )
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'sms_logs_attempt_count_check'
      and conrelid = 'public.sms_logs'::regclass
  ) then
    alter table public.sms_logs
      add constraint sms_logs_attempt_count_check
      check (attempt_count >= 0);
  end if;
end $$;

create index if not exists sms_logs_provider_msg_idx
  on public.sms_logs (provider, provider_message_id)
  where provider_message_id is not null;

-- Keep existing admin-only RLS intact and allow authenticated admins to update
-- delivery_status when reconciling manually or via admin actions.
drop policy if exists "Admins can update sms logs" on public.sms_logs;
create policy "Admins can update sms logs"
on public.sms_logs
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

notify pgrst, 'reload schema';
