# Security & Operations Manual Checklist

These controls live in external dashboards or organizational governance and cannot be automated from the repository. Complete them before production launch.

## 1. Supabase Dashboard (Authentication & Database)

- [ ] **Enable Email Confirmation**: Under *Authentication → Providers → Email*, require email confirmation before issuing sessions (`/signup` will automatically direct users to `/signup/check-email`).
- [ ] **Password Policy & Leaked Password Protection**: Under *Authentication → Providers → Email* / *Security*, set a strong minimum password length (e.g., 8–12+ characters) and enable **HaveIBeenPwned / Leaked Password Protection**.
- [ ] **Auth Rate Limits**: Configure strict rate limits under *Authentication → Rate Limits* for signups, sign-ins, token refreshes, and password resets.
- [ ] **Restrict Redirect URLs**: Under *Authentication → URL Configuration*, set *Site URL* to your exact production domain and allowlist only your production/staging callback URLs (remove wildcards and `localhost` from production).
- [ ] **Disable Unused Providers**: Disable any OAuth, phone, or anonymous sign-in providers that BloodLink does not actively use.
- [ ] **Enable CAPTCHA**: Enable Cloudflare Turnstile or hCaptcha under *Authentication → Security → Bot and Abuse Protection* for signup and login forms.
- [ ] **Database Backups**: Enable automated daily backups (and Point-in-Time Recovery if on Pro) under *Database → Backups*.
- [ ] **Service Role Key Hygiene**: Never place `SUPABASE_SERVICE_ROLE_KEY` in `.env` variables prefixed with `NEXT_PUBLIC_` or import it in client components.

## 2. Twilio SMS Controls

- [ ] **Spending Limit & Alerts**: Configure daily/monthly usage triggers and hard spending caps in the Twilio Console to prevent billing spikes.
- [ ] **Philippine Sender Registration**: Register your sender number / alphanumeric Sender ID in compliance with NTC / Philippine telco regulations before sending production SMS.
- [ ] **Two-Way STOP Handling**: Configure Twilio Advanced Opt-Out (or a webhook) to sync `STOP` replies with `profiles.sms_opt_out = true`, complementing BloodLink's in-app SMS opt-out toggle.
- [ ] **Audit Review**: Periodically review `public.sms_logs` and `public.admin_audit_log` for unusual volume or unauthorized attempts.

## 3. Legal & RA 10173 (Data Privacy Act of 2012)

- [ ] **Appoint a Data Protection Officer (DPO)**: Designate an official DPO and update the contact details on `/privacy` and the landing page footer.
- [ ] **Finalize Privacy Notice & Terms**: Have your DPO and legal counsel replace the `[PLACEHOLDER]` text in `app/privacy/page.tsx` and `app/terms/page.tsx`, plus confirm eligibility copy ("to be confirmed by the blood bank") in `app/page.tsx`.
- [ ] **Data Retention & Deletion Policy**: Define retention periods for donor profiles, `blood_requests`, `sms_logs`, and `admin_audit_log`, and establish an SLA for processing `data_requests` (`export` and `deletion`).
- [ ] **Breach Response Procedure**: Document a 72-hour breach assessment and National Privacy Commission (NPC) / affected-subject notification workflow.
