-- 0009_unisms_provider.sql
-- Additive, idempotent migration extending public.sms_logs provider CHECK constraint
-- to allow 'unisms' while preserving historical 'textbee' (and 'semaphore', 'twilio', 'fake') rows.
--
-- Rollback note:
--   To revert only the constraint change (if no 'unisms' rows exist yet, or after updating them):
--     alter table public.sms_logs drop constraint if exists sms_logs_provider_check;
--     alter table public.sms_logs add constraint sms_logs_provider_check
--       check (provider is null or provider in ('textbee', 'semaphore', 'twilio', 'fake'));

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.sms_logs'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%provider%'
      and pg_get_constraintdef(c.oid) not ilike '%provider_message_id%'
  loop
    execute format('alter table public.sms_logs drop constraint %I', constraint_name);
  end loop;

  alter table public.sms_logs
    add constraint sms_logs_provider_check
    check (
      provider is null
      or provider in ('unisms', 'textbee', 'semaphore', 'twilio', 'fake')
    );
end $$;

notify pgrst, 'reload schema';
