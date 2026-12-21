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

## 2. SMS Gateway & Carrier Controls

- [ ] **Configure Chosen Gateway (`SMS_PROVIDER`)**:
  - **UniSMS (Philippine REST API — Primary)**: Create an account at `https://unismsapi.com` for `[PLACEHOLDER: LGU / Blood Bank organization]`, generate a Secret Key (`sk_...`) under API Keys, top up SMS credits (or configure postpaid cap), optionally register a custom Sender ID (required for Smart, TNT, and Sun; the default testing ID `Unisoft` supports Globe & DITO only), and set `UNISMS_API_KEY` (and optional `UNISMS_SENDER_NAME`, `UNISMS_WEBHOOK_SECRET`).
  - **Semaphore (Hosted PH Fallback)**: Register `[PLACEHOLDER: LGU / Blood Bank organization]` on Semaphore, load credits, submit NTC Sender ID approval (allow ~5 business days), and set `SEMAPHORE_API_KEY` + `SEMAPHORE_SENDER_NAME`.
  - **Twilio (Legacy Optional)**: Upgrade out of Trial mode, enable Philippine (`+63`) Geo-Permissions, and register a Philippine Alphanumeric Sender ID in Twilio Console before enabling `SMS_PROVIDER=twilio`.
- [ ] **Webhook & Opt-Out Security**: Keep `SUPABASE_SERVICE_ROLE_KEY` server-only (needed only if enabling `/api/webhooks/sms/[provider]`) and verify `UNISMS_WEBHOOK_SECRET` is configured so delivery receipts (`webhook-secret-key` or signed `webhook-signature`) are authenticated.
- [ ] **Audit Review**: Periodically review `public.sms_logs` and `public.admin_audit_log` for unusual volume, repeated `insufficient_credit` / `unauthorized` errors, or unauthorized attempts.

## 3. Legal & RA 10173 (Data Privacy Act of 2012)

- [ ] **Appoint a Data Protection Officer (DPO)**: Designate an official DPO and update the contact details on `/privacy` and the landing page footer.
- [ ] **Finalize Privacy Notice & Terms**: Have your DPO and legal counsel replace the `[PLACEHOLDER]` text in `app/privacy/page.tsx` (including non-donor valid IDs and the optional map location notice), `app/dashboard/DonorCardSection.tsx` (valid ID and donor card upload privacy notices), `components/ui/LocationLookupBox.tsx` (pre-click location explanation), and `app/terms/page.tsx`, plus confirm eligibility copy ("to be confirmed by the blood bank") in `app/page.tsx`.
- [ ] **Data Retention & Deletion Policy**: Define retention periods for donor profiles, `blood_requests`, `sms_logs`, and `admin_audit_log`, and establish an SLA for processing `data_requests` (`export` and `deletion`).
- [ ] **Breach Response Procedure**: Document a 72-hour breach assessment and National Privacy Commission (NPC) / affected-subject notification workflow.
