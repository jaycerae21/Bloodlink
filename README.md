# BloodLink (Blood Donor System)

> Initial codebase overview and onboarding reference. Update sections as the project evolves.

---

## 1. Purpose

**Blood Donor System** is a community blood donation and request coordination web application for **Manolo Fortich, Bukidnon** (covering its 22 barangays and 3 local hospitals).

It serves two user groups:
- **Donors**: Register an account, complete privacy consent (RA 10173 — Philippine Data Privacy Act of 2012) and health/donation-history onboarding, manage blood type and availability, submit blood requests for patients, and view local donation venues on a map.
- **Admins**: Monitor blood request and donor metrics, review and update blood request statuses (`pending`, `approved`, `rejected`, `fulfilled`), manage donor verification and availability statuses, inspect donor coverage per barangay on an interactive map, and send SMS notifications via Twilio.

---

## 2. Tech Stack

- **Language**: TypeScript `5` (`strict: true` in `tsconfig.json`)
- **Framework**: Next.js `16.3.3` (App Router, Server Components, Server Actions) + React `19.2.8`
- **Styling**: Tailwind CSS `v4` (`@tailwindcss/postcss`, `app/globals.css`)
- **Database & Auth**: Supabase (`@supabase/supabase-js` `^2.112.4`, `@supabase/ssr` `^0.12.5`) — PostgreSQL with Row Level Security (RLS) and cookie-based SSR sessions (`utils/supabase/server.ts`)
- **Maps**: Leaflet `^1.9.4` + `react-leaflet` `^5.0.0` with OpenStreetMap tiles
- **SMS**: Twilio Messages REST API via server-side `fetch` (`app/auth/actions.ts`)
- **Linting**: ESLint `9` + `eslint-config-next` `16.3.3` (`eslint.config.mjs`)
- **Hosting / Deploy**: No deployment manifest (e.g., `vercel.json`) is in the repo; standard Next.js Node/Vercel deployment (`npm run build` / `npm run start`).

---

## 3. Structure

- `app/page.tsx` — Public landing page with links to `/signup` and `/login`.
- `app/layout.tsx`, `app/globals.css` — Root layout (Geist fonts) and global Tailwind + Leaflet CSS imports.
- `app/auth/actions.ts` — Server Actions for auth, onboarding, donor updates, blood requests, admin reviews, and Twilio SMS.
- `app/login/page.tsx`, `app/signup/page.tsx`, `app/onboarding/page.tsx` — Donor login, registration, and RA 10173 consent + health onboarding forms.
- `app/signup/checke-mail/page.tsx` — Static email-confirmation notice page (currently unused; `signup` redirects to `/login`).
- `app/dashboard/page.tsx`, `app/dashboard/DonorDashboard.tsx` — Donor dashboard server page and tabbed client UI (`Overview`, `Profile`, `Availability`, `Request blood`, `Map of Manolo`).
- `app/dashboard/DashboardGate.tsx` — Unused `localStorage`-based onboarding gate component.
- `app/admin/layout.tsx`, `app/admin/login/page.tsx`, `app/admin/page.tsx` — Admin role guard layout, admin login page, and admin metrics overview.
- `app/admin/AdminDashboard.tsx` — Empty file (0 bytes, unused).
- `app/admin/requests/page.tsx`, `app/admin/requests/history/page.tsx` — Admin blood request review queue (filterable by status) and decision history summary/table.
- `app/admin/donors/page.tsx` — Admin donor directory with verification/donor status controls and quick links to SMS.
- `app/admin/sms/page.tsx`, `app/admin/sms/SmsComposer.tsx` — Admin SMS composer for consented donors with saved phone numbers.
- `app/admin/map/page.tsx`, `app/admin/AdminMap.tsx` — Admin barangay coverage map and per-barangay active donor breakdown.
- `app/barangays.ts`, `app/hospitals.ts`, `app/request-urgency.ts` — Domain constants (22 barangays, 3 hospitals, urgency options/labels).
- `utils/supabase/server.ts` — Server-side Supabase client helper using Next.js `cookies()`.
- `supabase/blood_requests.sql`, `supabase/profile_donor_health.sql` — SQL schema, indexes, and RLS policies.
- `public/` — Default `create-next-app` SVG assets.

---

## 4. How It Runs

### Prerequisites
1. Node.js and npm.
2. A Supabase project with the base `public.profiles` table, then run:
   - `supabase/blood_requests.sql`
   - `supabase/profile_donor_health.sql` (adds donor history/health columns to `profiles` and executes `notify pgrst, 'reload schema'`).
3. `.env.local` configured with Supabase and (optionally) Twilio credentials (see Section 6).

### Commands
```bash
# Install dependencies
npm install

# Run development server (http://localhost:3000)
npm run dev

# Build for production
npm run build

# Start production server
npm run start

# Run ESLint
npm run lint
```

- **Tests**: No test suite, test runner, or test scripts currently exist.

---

## 5. Key Flows

1. **Donor Signup, Login & Onboarding**
   - `app/signup/page.tsx` submits to `signup()` (`app/auth/actions.ts`), creating a Supabase Auth user with `user_metadata.role = 'donor'` and redirecting to `/login`.
   - `login()` (`app/auth/actions.ts`) routes admins (`user_metadata.role === 'admin'`) to `/admin`, donors without `user_metadata.consent === true` to `/onboarding` (`app/onboarding/page.tsx`), and consented donors to `/dashboard`.
   - `completeOnboarding()` validates RA 10173 consent, donation count, and medical condition disclosure, updates `auth.users` metadata, and upserts `public.profiles`.
2. **Donor Availability & Blood Request Submission**
   - `app/dashboard/page.tsx` loads the donor's `profiles` row and renders `app/dashboard/DonorDashboard.tsx`.
   - Donors can update `blood_type` and `availability` (`updateDonorAvailability()`), submit a blood request validated against `app/hospitals.ts` and `app/request-urgency.ts` (`submitBloodRequest()`), and view a Leaflet map of MHO & Barangay Tankulan Covered Court.
3. **Admin Request Review & Auto-SMS**
   - `app/admin/layout.tsx` restricts `/admin/*` to users with `user_metadata.role === 'admin'`.
   - `app/admin/requests/page.tsx` lists requests by status; updating status invokes `updateBloodRequestStatus()` (`app/auth/actions.ts`), which updates `blood_requests`, optionally sends a Twilio SMS to the requester's `profiles.contact_number` when status changes to `approved`, `rejected`, or `fulfilled`, and redirects to `app/admin/requests/history/page.tsx`.
4. **Admin Donor Directory & Custom SMS**
   - `app/admin/donors/page.tsx` manages `verification_status` (`pending`, `approved`, `rejected`) and `donor_status` (`active`, `inactive`, `unavailable`, `deferred`) via `updateDonorStatus()`.
   - `app/admin/sms/page.tsx` + `app/admin/sms/SmsComposer.tsx` send custom SMS to consented donors via `sendDonorSms()`. Philippine numbers starting with `09`, `9`, or `639` are normalized to `+63...`.
5. **Admin Barangay Coverage Map**
   - `app/admin/map/page.tsx` queries donor profiles and passes them to `app/admin/AdminMap.tsx`, which renders CircleMarkers across 22 hardcoded Manolo Fortich barangay coordinates and lists active donors for the selected barangay.

---

## 6. Data and Integrations

### Database Tables (`supabase/blood_requests.sql`, `supabase/profile_donor_health.sql`)
- `public.profiles` *(base creation SQL is not in the repo; altered by the SQL scripts)*: Stores donor/admin profile fields (`id`, `email`, `full_name`, `contact_number`, `barangay`, `blood_type`, `availability`, `role`, `consent`, `verification_status`, `donor_status`, `previous_donation_count`, `medical_condition_status`, `medical_condition_details`, `created_at`).
- `public.blood_requests`: Blood requests (`requester_id`, `requester_name`, `requester_email`, `patient_name`, `blood_type`, `units_needed`, `urgency`, `barangay`, `hospital`, `reason`, `status`, timestamps). RLS allows authenticated donors to insert/read their own and admins to read/update all.
- `public.blood_inventory` & `public.blood_assignments`: Defined with RLS policies in `supabase/blood_requests.sql`, currently **unused** in `app/`.

### External Services
- **Supabase Auth & Database** (`utils/supabase/server.ts`)
- **Twilio REST API** (`https://api.twilio.com/2010-04-01/Accounts/{SID}/Messages.json`) — requires Twilio account & sender enabled for the destination country (PH `09` numbers auto-convert to `+63`).
- **OpenStreetMap Tile Server** (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`) via Leaflet.

### Environment Variables (`.env.local`)
```env
# Required for Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Server-only, required for Twilio SMS features
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_FROM_NUMBER=your_twilio_number
```

---

## 7. Quality Snapshot

- **Test Coverage**: None (no unit, integration, or E2E tests).
- **Build/Lint Status**: Dependencies (`node_modules`) are not installed in the workspace yet, so `lint` / `tsc` / `build` have not been verified locally.
- **Security Concerns**:
  - **Admin role stored in `user_metadata`**: Both Next.js guards (`app/admin/layout.tsx`, `app/auth/actions.ts`) and Supabase RLS policies (`supabase/blood_requests.sql`) check `user_metadata.role === 'admin'`. In Supabase, authenticated users can update their own `user_metadata` via the public anon key, creating a privilege-escalation risk unless role is stored in `app_metadata` or a protected `profiles` column.
  - **`/dashboard` lacks consent & admin/role checks**: `app/dashboard/page.tsx` only checks that a user is logged in and hardcodes `consent: true` in props (`line 73`), allowing unconsented users who navigate directly to `/dashboard` to bypass `/onboarding`.
  - **No rate limiting or audit log on SMS**: `sendDonorSms()` and `updateBloodRequestStatus()` have no throttling or message logging.
- **Bugs & Code Smells**:
  - **Leaflet SSR hazard**: `app/dashboard/DonorDashboard.tsx` and `app/admin/AdminMap.tsx` import `react-leaflet` directly at top level without `next/dynamic(..., { ssr: false })`, which risks SSR `window is not defined` failures during rendering/build.
  - **Urgency label bug**: `app/request-urgency.ts` defines `{ value: 'urgent', label: 'Urgent' }`, but `getRequestUrgencyLabel()` checks `urgency === 'critical'` instead of `'urgent'`.
  - **Stray JSX text**: `app/dashboard/page.tsx` line 60 contains a stray `w` character outside JSX tags.
  - **Hardcoded placeholder UI**: `DonorDashboard.tsx` displays hardcoded `"Weekends"`, `"3 active"` nearby requests, `"Donor status: active"`, non-persisted day-of-week checkboxes, and `'Poblacion'` fallback (`app/dashboard/page.tsx`, not in `app/barangays.ts`).
  - **Dead/unused code**: `app/admin/AdminDashboard.tsx` (empty), `app/dashboard/DashboardGate.tsx` (unused), `app/signup/checke-mail/page.tsx` (unused/typo), unused `blood_inventory`/`blood_assignments` tables, and duplicated Twilio `fetch` logic in `app/auth/actions.ts`.
  - **Default boilerplate metadata**: `app/layout.tsx` still uses `"Create Next App"` title and description.
- **Missing Docs**: No `.env.example`, no base `profiles` table SQL/RLS definition, and no instructions for creating/promoting admin users.
- **TODO/FIXME Comments**: None found.

---

## 8. Unknowns to Clarify

1. **Base `profiles` table SQL & triggers**: What are the exact schema, constraints, triggers (e.g., on `auth.users` signup), and RLS policies for `public.profiles` in Supabase?
2. **Email confirmation setting**: Is Supabase email confirmation enabled or disabled? (`signup()` redirects straight to `/login`, while `app/signup/checke-mail/page.tsx` exists unused.)
3. **Admin provisioning**: How are admin accounts currently created/promoted (`user_metadata` vs `app_metadata` vs SQL)?
4. **Inventory & assignment scope**: Are `blood_inventory` and `blood_assignments` in `supabase/blood_requests.sql` upcoming features or abandoned?
5. **Urgency & donor request tracking**: Should urgency values be `normal`/`urgent` or include `critical`? Should donors be able to view the status of their own submitted blood requests?
6. **Hosting & Twilio status**: Is Vercel the confirmed production target, and is the Twilio account production-ready for Philippine SMS delivery?

---

## Top 10 Improvement Opportunities (Ranked by Impact)

1. **Harden admin authorization (Security)** — Move admin role verification from user-editable `user_metadata` to `app_metadata` or a protected `profiles.role` column, and update RLS policies in `supabase/blood_requests.sql`, `app/admin/layout.tsx`, and `app/auth/actions.ts`.
2. **Complete reproducible database & env setup** — Commit the base `public.profiles` table SQL/RLS script in `supabase/` and add a `.env.example` file with admin-setup instructions.
3. **Load Leaflet maps client-only** — Dynamically import map components in `app/dashboard/DonorDashboard.tsx` and `app/admin/AdminMap.tsx` with `next/dynamic(..., { ssr: false })` to prevent SSR crashes.
4. **Enforce onboarding & consent gates cleanly** — Check actual consent/profile status in `app/dashboard/page.tsx`, pre-populate `app/onboarding/page.tsx` with signup metadata, and remove unused `app/dashboard/DashboardGate.tsx`.
5. **Replace hardcoded donor dashboard placeholders with live data** — Query real `donor_status`, `availability`, and the donor's own submitted `blood_requests` for `DonorDashboard.tsx`, and wire or remove the day-of-week checkboxes.
6. **Fix UI & domain logic bugs** — Fix `getRequestUrgencyLabel()` in `app/request-urgency.ts` (`'urgent'` vs `'critical'`), remove the stray `w` in `app/dashboard/page.tsx`, align the `'Poblacion'` fallback with `app/barangays.ts`, and update `app/layout.tsx` metadata.
7. **Consolidate Twilio SMS helper & add audit logging/rate limiting** — Extract a shared SMS helper in `app/auth/actions.ts`, log sent SMS attempts in Supabase, and guard against repeated/accidental sends.
8. **Build or clean up `blood_inventory` & `blood_assignments`** — Either implement admin stock/donor-matching UI around those tables or remove dead schema definitions.
9. **Add automated tests & CI checks** — Add unit/integration tests for server actions, phone normalization, and core flows, plus CI checks for `lint`, `tsc --noEmit`, and `next build`.
10. **Clean up dead code and navigation** — Remove empty `app/admin/AdminDashboard.tsx`, unused `app/signup/checke-mail/page.tsx`, and unused default SVGs in `public/`; switch `<a>` tags in `app/admin/layout.tsx` to Next.js `<Link>`.
