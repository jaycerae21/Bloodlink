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
4. *(Optional Verification — Dev/Staging)* `supabase/tests/rls.sql`
   - Runs inside a `BEGIN; ... ROLLBACK;` transaction to verify RLS isolation, privilege-escalation blocks, and abuse caps.

> Note: The legacy files `supabase/blood_requests.sql` and `supabase/profile_donor_health.sql` are superseded by `supabase/migrations/0001`–`0003`. Do not re-run `supabase/blood_requests.sql` after applying the new migrations, as it contains the older `user_metadata` policies.

## 2. Promoting an Admin Account

Public signup (`/signup`) always creates `role = 'donor'`. There is **no** in-app admin registration or role switcher.

1. Have the administrator create a standard account at `/signup` (or invite/create them in **Supabase Dashboard → Authentication → Users**).
2. Open [supabase/admin_promote.sql](file:///C:/bloodlink/Bloodlink/supabase/admin_promote.sql).
3. Replace `'admin@example.com'` with the administrator's exact email address.
4. Run the script in the **Supabase SQL Editor**.
5. The administrator can now sign in at `/admin/login` (not linked publicly).

## 3. Enabling Admin TOTP MFA (Optional Opt-In)

1. Sign in as an admin and visit `/admin/mfa` (or click **MFA security** in the admin sidebar).
2. Click **Enroll TOTP authenticator**, scan the QR code with an authenticator app, and verify the 6-digit code.
3. Once all administrators are enrolled, set `ADMIN_MFA_REQUIRED=true` in `.env.local` / production environment variables and redeploy. All `/admin/*` routes and admin server actions will then require an `aal2` session.
