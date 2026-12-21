-- 04_non_donor_schema_diagnostic.sql
-- READ-ONLY diagnostic script for verifying your LIVE database before/after 0010_non_donor_and_bulk_sms.sql.
-- Makes ZERO modifications.

-- 1. CHECK constraints on profiles, donor_cards, blood_requests, sms_logs, admin_audit_log
select
  rel.relname as table_name,
  con.conname as constraint_name,
  pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class rel on rel.oid = con.conrelid
join pg_namespace nsp on nsp.oid = rel.relnamespace
where nsp.nspname = 'public'
  and rel.relname in ('profiles', 'donor_cards', 'blood_requests', 'sms_logs', 'admin_audit_log')
  and con.contype = 'c'
order by rel.relname, con.conname;

-- 2. Columns on donor_cards (verifying document_type) and donor_card_status_summary view
select
  table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('donor_cards', 'donor_card_status_summary')
order by table_name, ordinal_position;

-- 3. RLS policies on profiles, donor_cards, blood_requests, consent_records, data_requests, storage.objects
select
  schemaname,
  tablename,
  policyname,
  cmd,
  qual,
  with_check
from pg_policies
where (schemaname = 'public' and tablename in ('profiles', 'donor_cards', 'blood_requests', 'consent_records', 'data_requests', 'sms_logs', 'admin_audit_log'))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

-- 4. Role distribution counts (counts only; no personal data)
select role, count(*) as account_count
from public.profiles
group by role
order by role;
