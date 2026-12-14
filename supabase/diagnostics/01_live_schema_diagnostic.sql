-- 01_live_schema_diagnostic.sql
-- READ-ONLY diagnostic script. Run in Supabase SQL Editor on your LIVE database
-- and review/paste the output to verify it matches migrations 0001..0008.
-- Makes ZERO modifications.

-- 1. Columns, types, nullability, and defaults for profiles, consent_records, donor_cards
select
  table_schema,
  table_name,
  ordinal_position,
  column_name,
  data_type,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('profiles', 'consent_records', 'donor_cards')
order by table_name, ordinal_position;

-- 2. CHECK, UNIQUE, PRIMARY KEY, and FOREIGN KEY constraints
select
  rel.relname as table_name,
  con.conname as constraint_name,
  con.contype as constraint_type,
  pg_get_constraintdef(con.oid) as definition
from pg_constraint con
join pg_class rel on rel.oid = con.conrelid
join pg_namespace nsp on nsp.oid = rel.relnamespace
where nsp.nspname = 'public'
  and rel.relname in ('profiles', 'consent_records', 'donor_cards', 'blood_requests')
order by rel.relname, con.contype, con.conname;

-- 3. Triggers on auth.users, profiles, consent_records, donor_cards
select
  event_object_schema as table_schema,
  event_object_table as table_name,
  trigger_name,
  action_timing,
  event_manipulation,
  action_statement
from information_schema.triggers
where (event_object_schema = 'public' and event_object_table in ('profiles', 'consent_records', 'donor_cards', 'blood_requests'))
   or (event_object_schema = 'auth' and event_object_table = 'users')
order by event_object_schema, event_object_table, trigger_name;

-- 4. Active RLS status per table
select
  schemaname,
  tablename,
  rowsecurity as rls_enabled
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'consent_records', 'donor_cards', 'blood_requests', 'sms_logs', 'admin_audit_log', 'data_requests')
order by tablename;

-- 5. RLS policies from pg_policies (including storage.objects for donor-cards)
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where (schemaname = 'public' and tablename in ('profiles', 'consent_records', 'donor_cards', 'blood_requests'))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

-- 6. Table-level and column-level grants for authenticated/anon roles
select
  table_schema,
  table_name,
  grantee,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('profiles', 'consent_records', 'donor_cards')
  and grantee in ('authenticated', 'anon', 'public')
order by table_name, grantee, privilege_type;

select
  table_schema,
  table_name,
  column_name,
  grantee,
  privilege_type
from information_schema.column_privileges
where table_schema = 'public'
  and table_name in ('profiles', 'consent_records', 'donor_cards')
  and grantee in ('authenticated', 'anon')
order by table_name, column_name, grantee;

-- 7. Storage bucket check for 'donor-cards'
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'donor-cards';

-- 8. Key security & onboarding function definitions
select
  p.proname as function_name,
  p.prosecdef as security_definer,
  p.proconfig as config,
  pg_get_functiondef(p.oid) as definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'is_admin',
    'handle_new_user',
    'prevent_profile_privilege_escalation',
    'sync_profile_consent_from_record',
    'guard_donor_card_mutation',
    'review_donor_card'
  )
order by p.proname;
