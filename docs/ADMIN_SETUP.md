# Admin & Database Setup Guide

This document explains how to initialize the Supabase database schema, enforce role security, and provision administrator accounts safely.

## 1. Database Migration Order

Run the SQL files in the **Supabase Dashboard → SQL Editor** in this exact order (each migration is idempotent and safe to re-run):

1. `supabase/migrations/0001_profiles_and_roles.sql`
   - Creates/updates `public.profiles` with `role` (`'donor' | 'admin'`, default `'donor'`).
   - Adds `public.is_admin()` (`SECURITY DEFINER` reading `profiles.role`, never `user_metadata`).
   - Adds `handle_new_user()` trigger on `auth.users` insert (forces `role = 'donor'` regardless of client metadata).
   - Adds `prevent_profile_privilege_escalation()` trigger blocking authenticated non-admins from updating `role`, `verification_status`, `donor_status`, or `consent`.
2. `supabase/migrations/0002_rls_and_core_tables.sql`
   - Creates `consent_records` and `data_requests`, plus ensures `blood_requests`, `blood_inventory`, and `blood_assignments` exist.
   - Enables Row Level Security (default deny) on all public tables and replaces all `user_metadata` policies with `public.is_admin()`.
3. `supabase/migrations/0003_sms_audit_and_abuse_limits.sql`
   - Creates `sms_logs` (metadata only, no message bodies or phone numbers) and `admin_audit_log`.
   - Adds `enforce_blood_request_limits()` trigger capping open pending requests at 3 and 24-hour submissions at 5 per donor.
4. `supabase/migrations/0004_donor_cards.sql`
   - Creates `public.donor_cards`, `donor_card_status_summary`, private `donor-cards` storage bucket (`public = false`, 5 MB), and table/storage RLS policies.
5. `supabase/migrations/0005_donor_verification_workflow.sql`
   - Adds `verification_grace_until` (30-day window for existing approved cardless donors), `'unverified'` state, `donor_cards.verified_until`, automatic profile sync triggers, and transactional `public.review_donor_card()` RPC.
6. `supabase/migrations/0006_query_indexes.sql`
   - Adds composite B-tree and trigram-ready indexes on `profiles`, `blood_requests`, `donor_cards`, and audit tables for directory searches, reports, and pending queues.
7. `supabase/migrations/0007_sms_provider_abstraction.sql`
   - Extends `public.sms_logs` additively with `provider`, `provider_message_id`, `delivery_status`, `error_category`, `attempt_count`, and `delivered_at` (still storing zero message bodies or full phone numbers).
8. `supabase/migrations/0008_onboarding_profile_reliability.sql`
   - Idempotently ensures all `public.profiles` columns, safe defaults, canonical `CHECK` constraints, `authenticated` table grants, `handle_new_user()` trigger, and `sync_profile_consent_from_record()` trigger match `0001`–`0005` without weakening RLS.
9. `supabase/migrations/0009_unisms_provider.sql`
   - Additively updates `public.sms_logs` `sms_logs_provider_check` constraint to permit `'unisms'` alongside historical `'textbee'`, `'semaphore'`, `'twilio'`, and `'fake'` log rows.
10. `supabase/migrations/0010_non_donor_and_bulk_sms.sql`
   - Extends `public.profiles.role` to allow `'non_donor'` (`'donor' | 'non_donor' | 'admin'`), updates `handle_new_user()` to whitelist only `'donor'` and `'non_donor'` from signup metadata (never `'admin'`), adds `document_type` (`'donor_card' | 'valid_id'`) to `public.donor_cards`, generalizes `guard_donor_card_mutation()`, `sync_profile_on_donor_card_delete()`, and `review_donor_card()` for both `'donor'` and `'non_donor'`, tightens `blood_requests` insert RLS to `'donor'` and `'non_donor'`, and permits `'sms_bulk'` in `admin_audit_log.target_type`.
11. *(Optional Diagnostics & Repair — SQL Editor)*
   - `supabase/diagnostics/01_live_schema_diagnostic.sql` — Read-only inspection of live columns, constraints, triggers, RLS policies, grants, storage bucket, and security functions.
   - `supabase/diagnostics/02_backfill_missing_profiles.sql` — Read-only affected-account count + idempotent donor-only backfill (never alters existing roles or auto-creates admins).
   - `supabase/diagnostics/03_admin_inspect_and_restore.sql` — Inspect and restore an admin account by user ID (`public.profiles.role` and `raw_user_meta_data`) with `RETURNING`.
   - `supabase/diagnostics/04_non_donor_schema_diagnostic.sql` — Read-only inspection of role/document_type/audit constraints, RLS policies, and role counts before/after `0010`.
12. *(Optional Verification — Dev/Staging)* `supabase/tests/rls.sql` and `supabase/tests/donor_cards_rls.sql`
   - Runs inside a `BEGIN; ... ROLLBACK;` transaction to verify RLS isolation, privilege-escalation blocks (including `non_donor` boundaries and `verification_grace_until`), storage folder policies, and abuse caps.

> Note: The legacy files `supabase/blood_requests.sql` and `supabase/profile_donor_health.sql` are superseded by `supabase/migrations/0001`–`0010`. Do not re-run `supabase/blood_requests.sql` after applying the new migrations, as it contains the older `user_metadata` policies.

## 2. Promoting an Admin Account

Public signup (`/signup`, `/signup?type=non-donor`, `/signup/non-donor`) can only create `role = 'donor'` or `role = 'non_donor'`. There is **no** in-app admin registration or role switcher.

1. Have the administrator create a standard account at `/signup` (or invite/create them in **Supabase Dashboard → Authentication → Users**).
2. Open [supabase/admin_promote.sql](file:///C:/bloodlink/Bloodlink/supabase/admin_promote.sql).
3. Replace `'admin@example.com'` with the administrator's exact email address.
4. Run the script in the **Supabase SQL Editor**.
5. If the administrator was already logged in before promotion, have them log out and sign back in at `/admin/login` (or `/login`) so their session refreshes cleanly.

## 3. Enabling Admin TOTP MFA (Optional Opt-In)

1. Sign in as an admin and visit `/admin/mfa` (or click **MFA security** in the admin sidebar).
2. Click **Enroll TOTP authenticator**, scan the QR code with an authenticator app, and verify the 6-digit code.
3. Once all administrators are enrolled, set `ADMIN_MFA_REQUIRED=true` in `.env.local` / production environment variables and redeploy. All `/admin/*` routes and admin server actions will then require an `aal2` session.
