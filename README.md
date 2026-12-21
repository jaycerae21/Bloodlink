# BloodLink: Community Blood Donor Verification and Request Coordination System for Manolo Fortich, Bukidnon

> **Branch:** `feature/donor-verification-flow`  
> **Document scope:** Technical system documentation reflecting the source code, SQL migrations, security configuration, and automated tests currently implemented on this branch.

---

### Capstone / Thesis Metadata (`[PLACEHOLDER]` — Complete Before Submission)

| Field | Value |
| :--- | :--- |
| **Institution / College** | `[PLACEHOLDER: Name of School / Department]` |
| **Proponents / Authors** | `[PLACEHOLDER: Student Name 1, Student Name 2, Student Name 3]` |
| **Capstone / Thesis Adviser** | `[PLACEHOLDER: Adviser Name & Title]` |
| **Academic Term / Date** | `[PLACEHOLDER: Month Year / Semester]` |
| **UI Screenshots & Evaluation** | `[PLACEHOLDER: Insert system screenshots and SUS / user evaluation metrics here]` |

---

## 1. Abstract & Background

**BloodLink** is a web-based blood donor registration, card verification, and hospital blood request coordination platform designed for **Manolo Fortich, Bukidnon**, covering its **22 barangays**, **3 partner hospitals/clinics**, and **3 local blood donation venues**.

In community-level blood coordination, coordinators often rely on fragmented chat threads or paper logs to verify whether a requester or respondent is an active registered donor, identify compatible donors per barangay, and track blood request outcomes. Meanwhile, donor personal health disclosures and identification photos involve sensitive personal information that must not be exposed publicly.

BloodLink addresses this gap through:
1. **Registration-time donor card verification** (`Step 2` of onboarding) backed by private storage, server-side image sanitization (magic-byte inspection and EXIF/GPS stripping), and transactional administrator approval.
2. **Unified verification & expiry tracking** (`unverified`, `pending`, `approved`, `expiring_soon`, `expired`, `rejected`) driving donor request eligibility, SMS outreach targeting, and barangay coverage maps.
3. **Structured request & decision tracking** linking donors to administrators with server-enforced submission caps and automated SMS notifications via UniSMS (subject to consent and opt-out controls).

> **Operational Boundary:** This platform coordinates donors and blood requests. It is **not** an emergency dispatch service or a medical screening facility. In an emergency, users are directed to go to the nearest hospital or call `911`.

---

## 2. Objectives, Scope, and Delimitations

### General Objective
To design and implement a secure, mobile-responsive blood donor verification and request coordination system for Manolo Fortich, Bukidnon with role-based access control and PostgreSQL Row Level Security.

### Specific Objectives Implemented in Code
- Standardize donor registration with explicit **RA 10173** privacy consent (`Step 1`) followed by one-time **donor card upload** (`Step 2`).
- Enforce a single atomic verification workflow between `donor_cards` and `profiles.verification_status` with optional card expiry dates and a default **12-month re-verification period**.
- Restrict blood request submission to eligible donors (defaulting to approved, non-expired donors via `REQUIRE_VERIFIED_DONOR_CARD=true`), backed by database submission limits.
- Provide administrators with a centralized review queue, multi-facet donor search (names, initials, normalized blood types, barangays), filtered analytics/CSV reporting, verified-only SMS outreach, and an interactive Leaflet barangay coverage map.

### Scope and Delimitations
- **Geographic & Facility Scope:** Hardcoded domain constants cover the **22 barangays** of Manolo Fortich (`app/barangays.ts`), **3 local hospitals** (`app/hospitals.ts`), and **3 donation venues** (`app/donation-sites.ts`).
- **Verification Scope:** Admins inspect uploaded donor card photos visually via short-lived signed URLs; no automated OCR or government ID API verification is built.
- **Medical Eligibility Delimitation:** Self-reported blood types and medical condition disclosures are used strictly for donor coordination; final medical screening and blood typing remain the responsibility of hospital/blood bank staff.
- **Inventory & Dispatch:** `blood_inventory` and `blood_assignments` tables with admin-only RLS policies exist at the database layer (`0002`), while dedicated inventory/cross-matching UI CRUD screens are not yet built (see Section 15).
- **Legal Notices:** Text in `/privacy`, `/terms`, landing eligibility criteria, and upload privacy notices reflects RA 10173 and Philippine DOH / Red Cross baseline standards and should be reviewed by your appointed Data Protection Officer (DPO) and legal counsel prior to official municipal deployment.

---

## 3. Features by Role

### 3.1 Donor Features
- **Split-Screen Authentication (`/login`, `/signup`, `/signup?type=non-donor`, `/signup/non-donor`)**: Responsive 2-half split-screen auth UI (`AuthShell`) with a clean 2-tab top switcher (`Log in` / `Sign up`), an in-form `Donor` vs `Non-Donor` role selector inside `Sign up`, email/password validation (`zod`), password visibility toggle, and server-side role-based post-login routing.
- **Two-Step Onboarding (`/onboarding`)**:
  - **Step 1 of 2 (Profile, Health & Mandatory RA 10173 Consent):** Collects full name, PH mobile number (`09XXXXXXXXX`), barangay, self-reported blood type (with `N/A` option stored as `'Unknown'` when unknown), availability, previous donation count, medical condition disclosure (`yes` / `no` / `prefer_not_to_say` + optional note), and **required** policy-versioned RA 10173 consent (`CONSENT_POLICY_VERSION = '2026-01'`), enforced on both client (`required`, `aria-required`, inline `"Please accept the terms/RA to continue"` alert) and server (`completeOnboarding`), preserving typed values on failure and offering a visible `Log out` action across both steps.
  - **Step 2 of 2 (Verify Donor Card):** Drag-and-drop / mobile camera image capture, client-side resize/compression (`<= 1600px`), optional card number, issue date, and expiry date, returning users with incomplete Step 2 straight back to Step 2 on next login without redoing Step 1.
- **Verification-Aware Donor Dashboard (`/dashboard`)**:
  - **Overview (`?tab=overview`):** Status cards, donor verification banners (`pending`, `rejected` with reason, `expired`, `expiring_soon` within 30 days, and existing-donor grace period deadline reminders), open request count, and local venue preview.
  - **Profile & Verification (`?tab=profile`):** Displays private donor card thumbnail via short-lived (`180s`) signed URL, `Expires on` / `Re-verify by` date, **Replace / Renew card** (preserves history and resets status to `pending`), **Remove card** with confirmation dialog, read-only health/profile summary, **SMS opt-out toggle**, and **RA 10173 data export / account deletion request log**.
  - **Availability (`?tab=availability`):** Donor-only route and Server Action (`updateDonorAvailability`) updating availability schedule and self-reported blood type.
  - **Submit Blood Request (`?tab=request`):** Gated by `getDonorVerification()` + `REQUIRE_VERIFIED_DONOR_CARD` (server and UI); collects requester name, patient name, blood type, integer units (`1–10`), urgency (`normal` / `urgent`), hospital, and optional reason.
  - **My Requests (`?tab=requests`):** Read-only status list (`pending`, `approved`, `rejected`, `fulfilled`).
  - **Map of Manolo (`?tab=map`):** Interactive Leaflet map synced with the 3 Manolo Fortich donation sites (`MHO`, `Barangay Tankulan Covered Court`, `Northern Bukidnon State College`) and Google Maps directions links, plus optional browser-only `"Use my location"` / `"Use my barangay instead"` distance ranking (`LocationLookupBox`).

### 3.2 Non-Donor Features (`role = 'non_donor'`)
- **Registration & Onboarding (`/signup?type=non-donor`, `/signup/non-donor`, `/onboarding`):**
  - Registers with name, contact number, barangay, email, and password (`signup_role = 'non_donor'`, whitelisted strictly in `handle_new_user()`).
  - **Step 1 of 2:** Confirms contact details and mandatory RA 10173 consent (excludes donor-only blood type, availability, donation-history, and medical-condition questions).
  - **Step 2 of 2 (Valid ID Verification):** Uploads **any valid ID** (no specific ID type required; optional ID number, issue date, expiry date) into the same private `donor-cards` bucket (`document_type = 'valid_id'`), with EXIF stripping, magic-byte checks, and RA 10173 privacy notice.
- **Requester Dashboard (`/dashboard`, `NonDonorDashboard`):**
  - **Overview:** Verification banner (`pending`, `rejected`, `expired`, `expiring_soon`), Verification Status card, Request Blood shortcut, My Requests counter, Where to Request map preview, and Profile summary (no donor-only availability, blood type, or donation history cards).
  - **Profile (`?tab=profile`):** Valid ID preview (signed URL), replace/remove controls, account summary, request-status SMS opt-out toggle, and RA 10173 data export/deletion requests.
  - **Request Blood (`?tab=request`) & My Requests (`?tab=requests`):** Gated by `evaluateRequestEligibility(..., 'valid ID')` and `REQUIRE_VERIFIED_DONOR_CARD` on both UI and `submitBloodRequest()`; enforces the same `<= 3` open / `<= 5` daily limits and RLS isolation (`requester_id = auth.uid()`).
  - **Where to Request Map (`?tab=map`, `RequestLocationsMapPanel`):** Interactive Leaflet + OpenStreetMap view of Manolo Fortich request locations (`app/request-locations.ts`), distinct from donor collection venues, featuring `Get directions` links (no API key), `"Request blood here"` pre-filling the request form hospital, and shared browser-only `"Use my location"` / `"Use my barangay instead"` ranking (excluding facilities with `TODO` unverified pins from distance ranking).

### 3.3 Administrator Features
- **Operations Overview (`/admin`):** Live bento metrics for total requests, pending requests, urgent pending requests, verified donors (strictly `role = 'donor'`), active verified donors, blood-type queue snapshot, and coverage/SMS shortcuts.
- **Signed-Up Directory & Verification Queue (`/admin/donors`, `/admin/donors/[id]`):**
  - Sidebar badge displaying live pending review count (including both donor cards and non-donor valid IDs).
  - Combinable **Account type** (`All types`, `Donors`, `Non-donors`), **Verification**, and **Donor status** filters alongside debounced server-side search (`SearchInput`), `Type` badges (`Donor` / `Non-donor`), and relabeled `Valid ID` review drawers (`DonorCardReviewDrawer`) for non-donors.
  - Single-member detail view (`/admin/donors/[id]`) isolating donor `medical_condition_details` and hiding donor-only health/SMS controls for `non_donor` accounts.
- **Blood Request Queue (`/admin/requests`):** Status filters (`all`, `pending`, `approved`, `rejected`, `fulfilled`), requester type badges (`Donor` / `Non-donor`), requester verification badges (flagging lapsed/expired accounts), separated Blood Type and Units columns, and inline status updates with automatic requester SMS alerts.
- **Reports & Analytics (`/admin/reports`, `/admin/reports/export`):** Date-range presets (`7d`, `30d`, `90d`, `year`, `custom`) + blood type, barangay, hospital, urgency, and status filters; SVG/CSS breakdowns including **Requests by requester type** (counts only); decision turnaround metrics; strictly `role = 'donor'` verification & blood-type snapshots; formula-safe UTF-8 BOM CSV export; and print stylesheet.
- **Bulk Verified Donor SMS Composer (`/admin/sms`):** Restricted strictly to `role = 'donor'` (never `non_donor`); includes header **"Select all"** checkbox (with indeterminate state) for the current page, explicit **"Select all N matching donors"** cross-page filter option (resolved server-side by donor ID / filter, never raw phone numbers), combinable **Blood type** (8 types + `N/A`), **Barangay** (all 22), and search filters with selection re-evaluation notices, disabled ineligible rows showing exact exclusion reasons (`No consent`, `Opted out`, `Not verified`, `Expired`, `No number`), confirmation prompt (`"Send to N donor(s)?"`), bounded-concurrency batching, max `10` recipients per send, `800`-char message cap, `30` SMS/hour per-admin rate limit, per-recipient `sms_logs`, `sms_bulk` `admin_audit_log`, and sent/failed/skipped result summary.
- **Barangay Coverage Map (`/admin/map`):** Interactive 22-barangay Leaflet map scaling markers strictly by **active verified** `role = 'donor'` counts.
- **Opt-In TOTP MFA (`/admin/mfa`):** Time-based One-Time Password enrollment and verification (`aal2` enforcement when `ADMIN_MFA_REQUIRED=true`).

---

## 4. Tech Stack

Exact versions below match `package.json`:

| Layer | Technology | Version | Purpose | Reason for Selection |
| :--- | :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router, Turbopack) | `^16.5.1` | Full-stack SSR, routing, Server Actions, Route Handlers | Enables server-side auth/RLS gates and colocated mutations without a separate backend API |
| **UI Library** | React / React DOM | `19.2.8` | Component rendering, `useFormStatus`, `useTransition`, portals | First-class async form pending states aligned with Next.js Server Actions |
| **Language** | TypeScript (`strict: true`) | `^5` | Static type safety across client, server, and helpers | Catches schema/prop mismatches and enforces strict server/client boundaries at build time |
| **Styling** | Tailwind CSS + `@tailwindcss/postcss` | `^4` | Swiss/Bento CSS variable tokens (`@theme inline`) and responsive layout | Zero-runtime CSS utilities mapped cleanly to central brand palette tokens |
| **Typography** | Self-hosted **Outfit**, **Inter**, **JetBrains Mono** (`next/font/local`) | `SIL OFL 1.1` | Local subsetted `.woff2` font tokens (`--font-display`, `--font-sans`, `--font-mono`) | Zero external font requests, matched Arial size-adjust fallbacks, clear numerals & blood types |
| **Utilities** | `clsx` / `tailwind-merge` | `^2.1.1` / `^3.7.3` | Conditional class merging via `lib/cn.ts` | Prevents Tailwind class conflicts in reusable `/components/ui` primitives |
| **Database & Auth** | `@supabase/supabase-js` + `@supabase/ssr` | `^2.112.4` / `^0.12.5` | PostgreSQL, Cookie SSR Auth, MFA, Private Storage, RLS | Centralizes authorization in Postgres policies while keeping HTTP-only SSR auth cookies |
| **Validation** | `zod` | `^4.6.7` | Schema validation for auth, requests, card review, SMS, and CSV filters | Eliminates malformed inputs before reaching Supabase or the SMS gateway |
| **Image Processing** | `sharp` | `^0.35.6` | Server-side image decoding, 1600px resize, WebP/PNG re-encoding, EXIF strip | Removes GPS/device EXIF metadata and blocks malformed or non-image uploads |
| **Maps** | `leaflet` + `react-leaflet` | `^1.9.4` / `^5.0.0` | OpenStreetMap venue and barangay coverage maps (SSR-disabled dynamic import) | Lightweight open-source mapping with zero proprietary map tile API keys |
| **Icons & Motion** | `lucide-react` / `@lottiefiles/dotlottie-react` | `^1.89.0` / `^0.22.3` | UI iconography and self-hosted WASM transparent click/nav loader | Crisp stroke icons plus non-blocking, self-hosted Lottie feedback |
| **Guardrails** | `server-only` | `^0.0.1` | Compile-time guard on `lib/auth.ts`, `lib/sms/index.ts`, `lib/donor-cards-server.ts` | Prevents accidental client-bundle imports of server helpers or service secrets |
| **Testing & Lint** | `vitest` / `@playwright/test` + `@axe-core/playwright` / `eslint` (`eslint-config-next`) | `^3.2.7` / `^1.66.0` / `^9` (`^16.5.1`) | Unit tests, E2E role-boundary/a11y browser suite, and static linting | Deterministic logic verification plus real Chromium accessibility and layout checks |

---

## 5. System Architecture

```mermaid
flowchart LR
    Browser["Client Browser (320px - 2560px+)<br/>React 19 Components + Client Compression"]
    Proxy["proxy.ts (Next.js 16 Middleware)<br/>Cookie Session Refresh & Coarse Route Gate"]
    App["Next.js 16 App Router Server Layer<br/>Server Components, Server Actions, Route Handlers"]
    Guards["lib/auth.ts & lib/donor-cards.ts<br/>requireUser / requireConsentedUser / requireConsentedDonor / requireAdmin"]
    PG[("Supabase PostgreSQL + RLS<br/>profiles, donor_cards, blood_requests, consent_records,<br/>sms_logs, admin_audit_log, review_donor_card()")]
    Bucket[("Supabase Private Storage<br/>bucket: donor-cards (public = false)")]
    SmsGw["UniSMS REST API<br/>(lib/sms/providers/unisms.ts)"]
    OSM["OpenStreetMap Tile Servers<br/>(Client Leaflet Dynamic Import)"]

    Browser -->|HTTPS + Cookie Auth| Proxy
    Proxy --> App
    App --> Guards
    Guards -->|Authenticated SSR Client + getUser()| PG
    App -->|Signed URL / sharp-sanitized WebP/PNG| Bucket
    App -->|Admin-only Server SMS| SmsGw
    Browser -->|Signed URL Image Load (120s-180s TTL)| Bucket
    Browser -->|Tiles (CSP allowed)| OSM
```

### Request Traversal Across Layers
1. **Transport & Proxy (`proxy.ts`)**: Every non-static request runs through `proxy.ts`, refreshing Supabase cookies using `supabase.auth.getUser()` (never relying on unverified `getSession()`), redirecting unauthenticated requests away from `/dashboard`, `/onboarding`, and `/admin/*`, forwarding signed-in auth-page visitors and routing admins away from `/onboarding` and `/dashboard` via `resolveAccountContext()`.
2. **Server Authorization (`lib/auth.ts`)**: Server Components, Server Actions (`app/auth/actions.ts`), and Route Handlers (`/dashboard/donor-card`, `/admin/donors/card-preview`, `/admin/reports/export`) invoke `getSessionContext()`, `requireConsentedUser()`, `requireConsentedDonor()`, or `requireAdmin()` before any database read or mutation, reading `public.profiles.role` strictly (failing closed when undetermined).
3. **Domain & Validation Layer (`lib/`)**: Inputs pass strict `zod` schemas (`lib/validation.ts`), verification states are derived consistently by `getDonorVerification()`, and image uploads are checked via magic bytes (`detectImageFormatFromBytes`) and stripped of EXIF metadata by `sharp` (`sanitizeDonorCardImage`).
4. **PostgreSQL & Storage (`supabase/migrations/`)**: RLS policies enforce per-owner or `public.is_admin()` access on every table and storage folder. Sensitive mutations (`review_donor_card`, `guard_donor_card_mutation`, `enforce_blood_request_limits`) execute server-side in PostgreSQL triggers and `SECURITY DEFINER` RPCs.

---

## 6. Project Structure

```text
Bloodlink/
├── app/
│   ├── error.tsx & global-error.tsx     # Branded runtime error boundaries (no leaked stack traces)
│   ├── fonts/                           # Self-hosted subsetted WOFF2s (Outfit, Inter, JetBrains Mono)
│   ├── globals.css                      # Tailwind v4 tokens, Swiss typography scale, Leaflet popup & print CSS
│   ├── layout.tsx                       # Root metadata, icons, next/font/local (--font-display-face, --font-sans-face, --font-mono-face)
│   ├── manifest.ts                      # Web app manifest referencing 192px/512px icons
│   ├── page.tsx                         # Public landing page (redirects authenticated sessions)
│   ├── barangays.ts                     # Authoritative list & coordinates of 22 Manolo Fortich barangays
│   ├── hospitals.ts                     # 3 partner hospitals in Manolo Fortich
│   ├── donation-sites.ts                # Typed constant for MHO, Tankulan Court, and NBSC venues
│   ├── request-locations.ts             # Typed constant for hospitals/clinics where non-donors request blood
│   ├── request-urgency.ts               # Urgency enum & labels ('normal' -> Routine, 'urgent' -> Urgent)
│   ├── api/webhooks/sms/[provider]/route.ts # HMAC/secret verified delivery & STOP webhook handler
│   ├── auth/actions.ts                  # All Server Actions (auth, onboarding, requests, cards/IDs, bulk SMS, review)
│   ├── login/ & signup/ & signup/non-donor/ & onboarding/ # 3-mode split-screen auth, check-email notice, 2-step onboarding
│   ├── privacy/ & terms/                # RA 10173 privacy notice & terms of use (placeholder copy)
│   ├── dashboard/
│   │   ├── layout.tsx & page.tsx        # Consented-member gate + role-branched AppShell + Donor/Non-Donor views
│   │   ├── DonorDashboard.tsx           # 6-tab donor workspace with request gating & verification banners
│   │   ├── NonDonorDashboard.tsx        # 5-tab non-donor workspace (no donor-only cards) + request locations map
│   │   ├── DonorCardSection.tsx         # Onboarding Step 2 & Profile verification upload/removal (donor card or valid ID)
│   │   ├── DonorMapPanel.tsx            # Donor donation venues map + shared browser-only location controls
│   │   ├── DonorLeafletMap.tsx          # Client-only Leaflet venue map with donor marker & bounds sync
│   │   ├── RequestLocationsMapPanel.tsx # Non-donor request locations map + shared browser-only location controls
│   │   ├── RequestLocationsLeafletMap.tsx # Client-only Leaflet request-locations map + "Request blood here" shortcut
│   │   └── donor-card/route.ts          # Multipart POST handler validating & storing sanitized card/ID images
│   └── admin/
│       ├── login/page.tsx               # Publicly unlinked admin login route (outside protected group)
│       └── (protected)/                 # Authenticated AAL2-capable admin layout & sidebar group
│           ├── layout.tsx & page.tsx    # Admin guard + pending badge count + Bento overview
│           ├── mfa/page.tsx             # TOTP enrollment / AAL2 verification
│           ├── donors/
│           │   ├── page.tsx             # Unified verification queue, multi-facet search, expiry column
│           │   ├── DonorActionsCell.tsx # Donor status popover + review drawer trigger + SMS link
│           │   ├── DonorCardReviewDrawer.tsx # Signed-URL image review + editable card #/expiry + Next Pending
│           │   ├── card-preview/route.ts # Admin-only JSON endpoint generating 120s signed URLs
│           │   └── [id]/page.tsx        # Explicit single-donor view (isolated health disclosure view)
│           ├── requests/
│           │   ├── page.tsx             # Queue showing requester verification badges & lapsed flags
│           │   └── history/page.tsx     # Redirects legacy bookmarks cleanly to /admin/reports
│           ├── reports/
│           │   ├── page.tsx             # Filtered analytics, SVG charts, verification counts, decision log
│           │   ├── PrintReportButton.tsx # Print / Save as PDF trigger
│           │   └── export/route.ts      # Formula-escaped UTF-8 BOM CSV export route
│           ├── sms/                     # Verified & consented SMS composer & audit log
│           └── map/                     # Admin 22-barangay verified active donor coverage map
├── components/ui/                       # Shared design system primitives (AppShell, AuthShell, Sidebar, Loader, Card, DataTable, FileDropzone, ImagePreview, StatusBadge, Skeleton, etc.)
├── hooks/useDelayedPending.ts           # 135ms delay / 400ms minimum hold timer hook
├── lib/
│   ├── sms/                             # Provider-agnostic SMS layer (types, segments, UniSMS/Semaphore/Twilio/Fake adapters, retry & webhook persistence)
│   ├── geo.ts                           # Client-safe haversine distance, venue ranking & Google Maps link helpers
│   └── ...                              # Auth, roles, donor-cards, reports, donor-search, date, phone, status, legacy twilio wrapper, validation, constants
├── utils/supabase/                      # SSR & browser Supabase client factories
├── supabase/
│   ├── migrations/0001..0009_*.sql      # Idempotent PostgreSQL schema, triggers, RPCs, RLS, indexes, storage, SMS & onboarding hardening
│   ├── diagnostics/                     # Read-only schema diagnostic, donor backfill, and admin inspect/restore SQL scripts
│   ├── admin_promote.sql                # Owner-run SQL script to promote an admin account
│   └── tests/                           # Transactional SQL RLS & storage verification scripts
├── docs/                                # ADMIN_SETUP.md, SECURITY.md, and FONTS.md documentation
├── public/                              # Cropped logos, manifest icons, Loader WASM & loader.lottie
├── tests/
│   ├── *.test.ts                        # Vitest unit test suites
│   └── e2e/                             # Playwright + axe-core end-to-end & mock-Supabase harness
├── playwright.config.ts                 # Chromium E2E test configuration (ports 3460 & 54399)
├── proxy.ts                             # Next.js 16 SSR cookie refresh & route gating
└── next.config.ts                       # CSP, HSTS, X-Frame-Options, Permissions-Policy headers
```

---

## 7. Database Schema, Functions, and RLS Summary

### 7.1 Entity Relationship Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 id"
    PROFILES ||--o{ DONOR_CARDS : "has history (max 1 active)"
    AUTH_USERS ||--o{ BLOOD_REQUESTS : "submits (requester_id)"
    AUTH_USERS ||--o{ CONSENT_RECORDS : "accepts version"
    AUTH_USERS ||--o{ DATA_REQUESTS : "logs export/deletion"
    PROFILES ||--o{ BLOOD_ASSIGNMENTS : "assigned donor"
    BLOOD_REQUESTS ||--o{ BLOOD_ASSIGNMENTS : "fulfills"
    BLOOD_INVENTORY {
        uuid id PK
        text blood_type UK
        int units_available
        int minimum_stock
    }
    AUTH_USERS ||--o{ SMS_LOGS : "admin sends"
    PROFILES ||--o{ SMS_LOGS : "recipient_donor_id"
    AUTH_USERS ||--o{ ADMIN_AUDIT_LOG : "admin acts"
```

### 7.2 Data Dictionary

| Table | Key Columns | Constraints / Notes |
| :--- | :--- | :--- |
| `public.profiles` | `id` (uuid PK -> `auth.users`), `email`, `full_name`, `contact_number`, `barangay`, `blood_type`, `availability`, `role` (`'donor' \| 'non_donor' \| 'admin'`), `consent` (bool), `sms_opt_out` (bool), `verification_status` (`'unverified' \| 'pending' \| 'approved' \| 'rejected'`), `verification_grace_until` (timestamptz), `donor_status` (`'active' \| 'inactive' \| 'unavailable' \| 'deferred'`), `previous_donation_count` (int >= 0), `medical_condition_status`, `medical_condition_details` | Authoritative role store; `handle_new_user()` whitelists `signup_role` strictly to `'donor'` or `'non_donor'` (default `'donor'`, never `'admin'`); `prevent_profile_privilege_escalation()` blocks user updates to `role`, `verification_status`, `verification_grace_until`, `donor_status`, and `consent`. |
| `public.donor_cards` | `id` (uuid PK), `donor_id` (uuid -> `profiles`), `document_type` (`'donor_card' \| 'valid_id'`), `storage_path` (unique text), `status` (`'pending' \| 'approved' \| 'rejected'`), `card_number` (text nullable), `issued_date` (date nullable), `expires_on` (date nullable), `verified_until` (date nullable), `rejection_reason` (text nullable), `reviewed_by` (uuid -> `auth.users`), `reviewed_at` (timestamptz), `superseded_at` (timestamptz) | Partial unique index guarantees at most 1 row with `superseded_at IS NULL` per `donor_id`. `guard_donor_card_mutation()` forces `document_type` based on `profiles.role`. Replacement retains prior rows with `superseded_at = now()`. |
| `public.donor_card_status_summary` | `donor_id`, `status`, `issued_date`, `expires_on`, `updated_at`, `verified_until`, `document_type` | `security_invoker = true` read-only view of active cards/IDs excluding `storage_path`, `card_number`, and `rejection_reason`. |
| `public.consent_records` | `id` (uuid PK), `user_id` (uuid -> `auth.users`), `policy_version` (text), `accepted_at` (timestamptz) | Unique `(user_id, policy_version)`. Insert trigger sets `profiles.consent = true`. |
| `public.blood_requests` | `id` (uuid PK), `requester_id` (uuid -> `auth.users`), `requester_name`, `requester_email`, `patient_name`, `blood_type`, `units_needed` (int `1..10`), `urgency` (`'normal' \| 'urgent' \| 'critical'`), `barangay`, `hospital`, `reason`, `status` (`'pending' \| 'approved' \| 'rejected' \| 'fulfilled'`), `created_at`, `updated_at` | `enforce_blood_request_limits()` trigger validates consent, enforces `1..10` units, caps at `3` open pending and `5` daily submissions, and forces `status = 'pending'` on insert. |
| `public.blood_inventory` | `id`, `blood_type` (unique), `units_available`, `minimum_stock`, timestamps | Admin-only table provisioned by migration `0002`. |
| `public.blood_assignments` | `id`, `request_id` (-> `blood_requests`), `donor_id` (-> `profiles`), `donor_name`, `donor_barangay`, `blood_type`, `units_needed`, `status` (`'assigned' \| 'completed' \| 'cancelled'`) | Admin-managed assignments; donors can `SELECT` their own rows. |
| `public.data_requests` | `id`, `user_id` (-> `auth.users`), `request_type` (`'export' \| 'deletion'`), `reason`, `status` (`'pending' \| 'completed' \| 'rejected'`), `created_at` | Tracks RA 10173 data subject requests. |
| `public.sms_logs` | `id`, `admin_id`, `recipient_donor_id`, `sms_type` (`'custom' \| 'request_status'`), `status` (`'sent' \| 'failed' \| 'skipped_opt_out' \| 'skipped_no_consent' \| 'skipped_unverified' \| 'rate_limited'`), `provider`, `provider_message_id`, `delivery_status` (`'queued' \| 'sent' \| 'delivered' \| 'failed' \| 'unconfirmed'`), `error_category`, `attempt_count`, `delivered_at`, `created_at` | Audit metadata only — message bodies and full phone numbers are **never** persisted. |
| `public.admin_audit_log` | `id`, `admin_id`, `action`, `target_type` (`'blood_request' \| 'profile' \| 'data_request' \| 'donor_card' \| 'sms_bulk'`), `target_id`, `old_status`, `new_status`, `created_at` | Records request, donor status, card/ID verification, and bulk SMS batch decisions. |

### 7.3 Row Level Security & Storage Summary
- **Default Deny:** `ENABLE ROW LEVEL SECURITY` is applied to every `public.*` table (`0002`, `0003`, `0004`).
- **Admin Predicate (`public.is_admin()`):** `SECURITY DEFINER STABLE` function with fixed `search_path = public, auth` querying `public.profiles` for `id = auth.uid() AND role = 'admin'` — client `user_metadata` is never trusted.
- **Storage Bucket (`donor-cards`):** Created with `public = false`, `file_size_limit = 5242880` (5 MB), allowed MIME types `image/jpeg`, `image/png`, `image/webp`, and path structure `{donor_id}/{uuid}.{ext}`. Policies allow donors to `INSERT`/`SELECT`/`DELETE` solely inside folder `(storage.foldername(name))[1] = auth.uid()::text`, and allow admins to `SELECT`/`DELETE` any object via `public.is_admin()`.
- **Transactional Review RPC (`public.review_donor_card`):** Checks `public.is_admin()`, validates decision and rejection reason (`>= 3` chars), computes `verified_until` (`coalesce(p_expires_on, current_manila_date + interval '12 months')`), updates `donor_cards`, synchronizes `profiles.verification_status` (clearing `verification_grace_until`), and inserts into `admin_audit_log` in a single atomic transaction.

---

## 8. Roles and Permissions Matrix

| Capabilities / Routes | Anonymous | Donor / Non-Donor (No Consent / Step 1) | Donor / Non-Donor (Step 2 / Document Deleted) | Donor / Non-Donor (Pending / Rejected / Expired) | Donor (Verified) | Non-Donor (Verified Valid ID) | Admin |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Public Landing `/`, `/privacy`, `/terms` | Yes | Redirects | Redirects | Redirects | Redirects | Redirects | Redirects `/admin` |
| `/onboarding` Step 1 (Profile & Required RA 10173 Consent) | Redirects `/login` | Yes | Skips to Step 2 | Redirects `/dashboard` | Redirects `/dashboard` | Redirects `/dashboard` | Redirects `/admin` |
| `/onboarding?step=2` & `POST /dashboard/donor-card` | Redirects `/login` | Blocked (Step 1 first) | Yes (Card / Valid ID) | Allowed (Replace in Profile) | Allowed (Replace in Profile) | Allowed (Replace in Profile) | Redirects `/admin` |
| `/dashboard` (`Overview`, `Profile`, `My requests`, `Map`) | Redirects `/login` | Redirects `/onboarding` | Redirects `/onboarding?step=2` | Yes (Limited mode + banner) | Yes (Donation Venues Map) | Yes (Request Locations Map) | Redirects `/admin` |
| `/dashboard?tab=availability` & `updateDonorAvailability()` | Denied | Denied | Denied | Donor only | Yes | Denied (Donor-only) | Denied |
| `submitBloodRequest()` (UI & Server Action) | Denied | Denied | Denied | Blocked unless `REQUIRE_VERIFIED_DONOR_CARD=false` & non-expired pending | Allowed (`<= 3` open, `<= 5/day`) | Allowed (`<= 3` open, `<= 5/day`) | Denied |
| `deleteDonorCard()` (deletes active row + storage file) | Denied | Denied | No-op | Resets to `unverified` -> Step 2 | Resets to `unverified` -> Step 2 | Resets to `unverified` -> Step 2 | Denied |
| Admin SMS Outreach (`/admin/sms`, `sendDonorSms()`) | Denied | Denied | Denied | Excluded (ineligible) | Eligible (consented, not opted out) | Excluded (donor-only) | Admin sends |
| `/admin`, `/admin/donors`, `/admin/requests`, `/admin/reports`, `/admin/sms`, `/admin/map`, `/admin/mfa` | Redirects `/admin/login` | Denied | Denied | Denied | Denied | Denied | Yes (`aal2` if MFA enabled) |
| `reviewDonorCard()` & `/admin/donors/card-preview` | Denied | Denied | Denied | Denied | Denied | Denied | Yes |

---

## 9. Core Flow Diagrams

### 9.1 Login Routing, 2-Step Onboarding & Card Verification Flow

```mermaid
sequenceDiagram
    actor D as Donor
    participant App as Next.js App / Actions
    participant Guard as getDonorVerification()
    participant DB as Supabase Postgres + Storage
    actor A as Administrator

    D->>App: Sign in via /login
    App->>DB: Check profiles.role, consent_records, active donor_cards
    alt Role == admin
        App-->>D: Redirect /admin (or /admin/mfa)
    else No consent_records for CONSENT_POLICY_VERSION
        App-->>D: Redirect /onboarding (Step 1 of 2)
        D->>App: Submit profile + RA 10173 consent
        App->>DB: Save profile + consent_records -> Redirect /onboarding?step=2
    else Consent present, no active card & no active grace
        App-->>D: Redirect /onboarding?step=2 (Step 2 of 2)
        D->>App: Upload compressed card photo -> POST /dashboard/donor-card
        App->>App: Validate magic bytes, strip EXIF & resize via sharp
        App->>DB: Store in private bucket + insert donor_cards (trigger sets profile = 'pending')
        App-->>D: Redirect /dashboard (Limited Mode: Pending banner)
    else Verified or card on file
        App-->>D: Redirect /dashboard
    end

    A->>App: Open /admin/donors -> Pending Queue (oldest first)
    App->>DB: Generate 120s signed URL after requireAdmin() check
    A->>App: Confirm optional card #/expiry -> Approve or Reject (with reason)
    App->>DB: review_donor_card() RPC (updates donor_cards + profiles.verification_status + admin_audit_log)
```

### 9.2 Card Expiry, Existing-Donor Grace Window & Blood Request Gating

```mermaid
flowchart TD
    Start([getDonorVerification: profile, activeCard]) --> HasCard{Active non-superseded<br/>card exists?}
    HasCard -->|Yes| CardStat{Card status?}
    CardStat -->|rejected| S_REJ[Status: rejected<br/>Requests Blocked]
    CardStat -->|pending| S_PEN{REQUIRE_VERIFIED_DONOR_CARD?}
    S_PEN -->|true default| BlockPen[Status: pending<br/>Requests Blocked]
    S_PEN -->|false| AllowPen[Status: pending<br/>Allowed if non-expired]
    CardStat -->|approved| ExpCheck{effectiveExpiry = expires_on ?? verified_until<br/>is past Manila today?}
    ExpCheck -->|Yes| S_EXP[Status: expired<br/>Requests Blocked]
    ExpCheck -->|<= 30 days left| S_SOON[Status: expiring_soon<br/>Allowed + Renew Banner]
    ExpCheck -->|> 30 days or unset| S_APP[Status: approved<br/>Full Access]

    HasCard -->|No| Grace{profile.verification_status == approved<br/>AND grace_until >= now?}
    Grace -->|Yes| S_GRACE[Status: approved with Grace<br/>Allowed + Upload Deadline Banner]
    Grace -->|No| S_UNV[Status: unverified / rejected<br/>Requests Blocked]
```

### 9.3 Admin Request Review, SMS Outreach, and Reporting Flow

```mermaid
flowchart LR
    Req[Blood Request Submission<br/>Units 1..10, Verified Check, 3 Open / 5 Daily Caps] --> Q["/admin/requests<br/>Displays Requester Verification & Lapsed Flag"]
    Q -->|Update Status: approved/rejected/fulfilled| Audit["admin_audit_log + Optional Status SMS"]
    Q -->|Filtered by Date/Blood/Hospital/Barangay| Rep["/admin/reports<br/>Analytics, Verification Counts Only, BOM CSV Export"]
    Verified["Verified & Consented Donors<br/>(isVerified = approved | expiring_soon)"] --> Map["/admin/map<br/>22-Barangay Verified Active Counts"]
    Verified --> SMS["/admin/sms & sendDonorSms()<br/>Not Opted Out, Max 10 Recipients, 30/hr Limit, Metadata sms_logs"]
```

### 9.4 Provider-Agnostic SMS Layer & Webhook Flow

```mermaid
flowchart LR
    Action["Admin Action: sendDonorSms() or<br/>updateBloodRequestStatus()"] --> Lib["lib/sms/index.ts<br/>Rate limit (30/hr) · Eligibility · PH Phone Norm<br/>GSM-7/UCS-2 Segments · Retry w/ Idempotency"]
    Lib -->|SMS_PROVIDER=unisms| UNI["UniSMS REST API<br/>POST /api/sms (Basic Auth sk_...)"]
    Lib -->|SMS_PROVIDER=semaphore| SEM["Semaphore v4 REST API<br/>Hosted PH Gateway"]
    Lib -->|SMS_PROVIDER=twilio| TW["Twilio Legacy REST API"]
    Lib -->|SMS_PROVIDER=fake| FK["Fake In-Memory Adapter<br/>Local Dev & Automated Tests"]
    UNI -->|Signed / Secret Webhook| WH["POST /api/webhooks/sms/unisms<br/>Updates delivery_status in sms_logs"]
    UNI -.->|On-demand GET /api/sms/:reference_id| Lookup["refreshSmsDeliveryStatus()<br/>Reconciles queued/unconfirmed logs"]
    Lib -->|Metadata only| Logs[("public.sms_logs<br/>No message body or full phone")]
    WH --> Logs
    Lookup --> Logs
```

### 9.5 How Every Feature Works (End-to-End Walkthrough)

1. **Authentication, Session Refresh & Role Routing (`proxy.ts`, `lib/auth.ts`, `lib/session.ts`):**
   - Every request passes through `proxy.ts`, which calls `supabase.auth.getUser()` to validate the session cookie and redirect unauthenticated users away from `/dashboard`, `/onboarding`, and `/admin/*`.
   - Public registration (`/signup`, `/signup?type=non-donor`, `/signup/non-donor`) whitelists `signup_role` strictly to `'donor'` or `'non_donor'` via `handle_new_user()` (`0010`), ignoring `'admin'` or arbitrary values. Admins sign in through `/admin/login` and are verified against `public.profiles.role` (and `aal2` TOTP MFA at `/admin/mfa` when `ADMIN_MFA_REQUIRED=true`), bypassing onboarding and verification gates completely.
2. **2-Step Onboarding & Document Verification (`/onboarding`, `/dashboard/donor-card`, `/admin/donors`):**
   - **Step 1:** `completeOnboarding()` requires explicit RA 10173 consent (`consent === 'on'`) on both client and server before writing `profiles` or `consent_records` (`CONSENT_POLICY_VERSION = '2026-01'`). Donors provide blood type, availability, donation count, and optional health disclosure; non-donors confirm only name, contact number, barangay, and consent.
   - **Step 2:** Donors upload a blood donor card (`document_type = 'donor_card'`) and non-donors upload any valid ID (`document_type = 'valid_id'`) to `POST /dashboard/donor-card`, which validates binary magic bytes, strips EXIF/GPS metadata and resizes via `sharp`, stores the file in the private `donor-cards` bucket, and inserts an active `donor_cards` row (setting `profiles.verification_status = 'pending'`).
   - **Admin Review:** Admins open `/admin/donors` (filterable by Account Type, Verification, and Donor Status; pending queue sorted oldest-first), preview the document via a short-lived `120s` signed URL (`/admin/donors/card-preview`), and approve or reject via the transactional `review_donor_card()` RPC, which atomically updates `donor_cards`, `profiles.verification_status`, and `admin_audit_log`.
3. **Blood Request Submission & Automated Status SMS (`/dashboard?tab=request`, `/admin/requests`):**
   - `submitBloodRequest()` allows `'donor'` and `'non_donor'` (blocking `'admin'`), checks `getDonorVerification()` against `REQUIRE_VERIFIED_DONOR_CARD` (`true` by default, requiring an approved, non-expired donor card or valid ID, or active donor grace window) and enforces `<= 3` open pending requests and `<= 5` requests per 24 hours in both app code and the `enforce_blood_request_limits()` SQL trigger.
   - When an admin changes a request's status to `approved`, `rejected`, or `fulfilled` in `/admin/requests`, `updateBloodRequestStatus()` updates `blood_requests`, writes `admin_audit_log`, and calls `dispatchRequestStatusSms()` with idempotency key `req_<requestId>_<newStatus>`. If the SMS fails or the requester lacks consent/opted out, the status update still succeeds and shows a non-blocking warning toast.
4. **Verified Donor Bulk SMS Outreach, Health Check & Delivery Tracking (`/admin/sms`, `lib/sms/`):**
   - **Eligibility & Filters:** `/admin/sms` and `dispatchAdminDonorSms()` restrict sending strictly to `role = 'donor'` profiles (excluding `non_donor`) with `consent = true`, a matching `consent_records` row, `sms_opt_out = false`, a valid normalized Philippine mobile number (`09...` / `9...` / `639...` → `+639XXXXXXXXX`), and `getDonorVerification(...).isVerified === true`. Ineligible donors are shown disabled with their exclusion reason. Admins can combine Blood Type (`8` types + `N/A`), Barangay (`22`), and search filters, select current-page recipients via the header `"Select all"` checkbox (with indeterminate state), or choose `"Select all N matching donors"` resolved on the server by donor ID/filters (never raw phone numbers).
   - **Caps, Confirmation & Batching:** Enforces max `10` recipients per send, `800`-char message input cap (with live `assessUniSmsMessage()` warnings), `30` sent SMS/hour per admin, appends `SMS_OPT_OUT_FOOTER`, requires a `"Send to N donor(s)?"` confirmation step, dispatches in bounded-concurrency batches (`3` at a time) so partial failures do not abort the rest, logs one `sms_logs` row per recipient plus one `sms_bulk` `admin_audit_log` entry, and displays a sent/failed/skipped summary.
   - **Dispatch & Retries:** `sendSmsWithRetry()` validates `UNISMS_API_KEY`, sends `POST https://unismsapi.com/api/sms` with HTTP Basic Auth (`sk_...`), JSON `{ recipient, content, sender_id?, metadata? }`, and a `10s` timeout, retrying only transient `429` / `5xx` / network errors (`[350ms, 900ms]` backoff) and never logging API keys, message bodies, or full phone numbers.
   - **Health Check (`GET /api/account`):** Clicking **Check connection** on `/admin/sms` triggers `runSmsHealthCheck()`, verifying `UNISMS_API_KEY` and reporting prepaid `sms_credits` or postpaid cap status without sending any SMS.
   - **Delivery Status Reconciliation:** Without `UNISMS_WEBHOOK_SECRET`, successful sends are recorded as `unconfirmed` (`Sent (unconfirmed)` badge), and admins can click **Refresh status** on a UniSMS log entry to call `refreshSmsDeliveryStatus()` (`GET /api/sms/:reference_id`). When `UNISMS_WEBHOOK_SECRET` + `SUPABASE_SERVICE_ROLE_KEY` are configured, UniSMS `POST /api/webhooks/sms/unisms` updates `sms_logs.delivery_status` automatically after verifying `webhook-secret-key` or `webhook-signature`.
5. **Barangay Coverage Map & Reports (`/admin/map`, `/admin/reports`, `/admin/reports/export`):**
   - `/admin/map` aggregates **active verified** donors across Manolo Fortich's 22 barangays; `/admin/reports` and `/admin/reports/export` provide filtered analytics and formula-escaped UTF-8 BOM CSV exports without exposing donor card files, `storage_path`, or medical disclosure notes.
6. **Donor Privacy & Opt-Out Controls (`/dashboard?tab=profile`):**
   - Donors can toggle `sms_opt_out` at any time via `updateSmsPreference()` and submit RA 10173 `export` or `deletion` requests to `public.data_requests`.

---

## 10. Security and Privacy Controls

- **Database-Authoritative Roles:** `profiles.role` defaults to `'donor'` in SQL (`0001`, `0005`), public signup ignores metadata role claims, and only the offline owner SQL script (`supabase/admin_promote.sql`) creates administrators.
- **No Unverified Server Sessions:** Both `proxy.ts` and `lib/auth.ts` call `supabase.auth.getUser()` rather than reading unverified cookies (`getSession()`).
- **Atomic Verification Sync & Anti-Escalation:** Non-admin updates to `role`, `verification_status`, `verification_grace_until`, `donor_status`, and `consent` are rejected at the trigger level (`prevent_profile_privilege_escalation()`), while donor card uploads/removals and admin decisions (`review_donor_card()`) synchronize `donor_cards` and `profiles.verification_status` atomically.
- **Private Image Pipeline:** Client resizing (`1600px`) is paired with strict server-side verification (`detectImageFormatFromBytes` for JPEG/PNG/WebP), `sharp` re-encoding to strip EXIF/GPS/IPTC/XMP tags, server-generated UUID object paths (`{donor_id}/{uuid}.{ext}`), `Cache-Control: no-store`, and `120s–180s` signed URLs never exposing `storage_path` to client props or reports.
- **Abuse, SMS & Input Controls:** Every action validates via `zod`; blood requests are capped at `3` open pending and `5` per 24 hours in both actions and SQL triggers; SMS is limited to verified, consented, non-opted-out donors with `30`/hour per-admin limits and metadata-only `sms_logs`. Reports CSV exports escape spreadsheet formulas (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **HTTP Security Headers (`next.config.ts`):** Configures `Content-Security-Policy` (`self`, `'wasm-unsafe-eval'` for self-hosted dotLottie WASM, Supabase HTTPS/WSS, OpenStreetMap tile domains; inline SVG donor markers avoid extra image requests), `Strict-Transport-Security`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` (`camera=(), microphone=(), geolocation=(self)` — permitting same-origin browser geolocation only when triggered by a donor click, while keeping coordinates strictly in browser memory).
- **Relation to RA 10173:** Implements consent versioning (`consent_records`), least-privilege directory queries (isolating `medical_condition_details` to `/admin/donors/[id]`), communication opt-out (`sms_opt_out`), and `export`/`deletion` tracking (`data_requests`). *Note: Formal RA 10173 compliance also requires organizational policies, DPO appointment, legal copy replacement, and Supabase Dashboard settings documented in `docs/SECURITY.md`.*

---

## 11. UI/UX Design System

- **Palette Tokens (`app/globals.css`):**
  - Brand Primary `#B22222` (`--primary`), Critical/Urgent `#D90000` (`--critical`, calibrated for WCAG AA text & badge contrast), Accent `#FF4500` (`--accent`, paired with `#111111` ink on badges), Success/Verified `#00CED1` with high-contrast dark ink `#062E2F` (`--success` / `--success-ink`), Secondary `#366A97` (`--secondary`, calibrated `>= 4.5:1`), Pending Amber `#FEF3C7`/`#78350F`, Off-White Canvas `#FAFAF8` (`--background`), Card Surface `#FFFFFF`, Near-Black Text `#111111`.
- **Typography & Layout:** Swiss/International typographic hierarchy using self-hosted **SIL OFL 1.1** variable WOFF2s (`app/fonts/`, loaded via `next/font/local` in `app/layout.tsx` and mapped via `@theme inline` in `app/globals.css`): **Outfit** (`--font-display`, `100–900`) for headings, large KPI/report numerals, `SectionLabel` eyebrows, and buttons; **Inter** (`--font-sans`, `100–900`, `opsz 14–32`) for body copy, form controls, tables, badges, and blood-type labels (`tabular-nums`); and **JetBrains Mono** (`--font-mono`, `100–800`) for IDs, dates, phone numbers, and code (`tabular-nums`). See [docs/FONTS.md](docs/FONTS.md) for glyph coverage and switching instructions. Built on `8px` spacing discipline, shared `0.5rem` (`8px`) corner radius, and 12-column responsive Bento grids (`320px` single-column -> tablet 2-col -> desktop 12-col).
- **Navigation Shell (`AppShell`, `Sidebar`):** Shared collapsible fixed rail (`64px` collapsed -> `240px` hover/focus overlay without layout reflow on `md+`) and off-canvas drawer + sticky topbar on `<768px` phones with `44px` minimum touch targets and persistent footer logout.
- **Loading & Accessibility:** Immediate delayed feedback via `useDelayedPending` (`135ms` delay, `400ms` min hold) triggering inline button/nav `<Loader />` and a transparent screen-centered `xl` (`clamp(72px, 10vw, 96px)`) dotLottie indicator (`CenteredScreenLoader`), paired with route-level `loading.tsx` skeletons and `prefers-reduced-motion` fallbacks.

---

## 12. Setup Guide

### Prerequisites
- Node.js `20+` (CI runs Node `22`) and `npm`
- A Supabase project (PostgreSQL + Auth + Storage)
- Optional: **UniSMS** account + credits (primary Philippine SMS API), **Semaphore** credits (hosted PH fallback), or **Twilio** (legacy adapter)

### Installation
```bash
npm install
cp .env.example .env.local
```

### Environment Variables (`.env.example`)

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | — | Supabase Project URL (`Settings -> API`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | — | Supabase public `anon` key (protected by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | No | — | Server-only key required only if enabling async SMS delivery/STOP webhooks (`/api/webhooks/sms/[provider]`) |
| `REQUIRE_VERIFIED_DONOR_CARD` | No | `true` | Blocks blood requests until approved & non-expired; set `false` to allow any uploaded pending/approved non-expired card |
| `ADMIN_MFA_REQUIRED` | No | `false` | Set `true` to enforce `aal2` TOTP verification on `/admin/*` once admins enroll at `/admin/mfa` |
| `SMS_PROVIDER` | No | `unisms` | Active SMS driver (`unisms \| semaphore \| twilio \| fake`). Switch providers cleanly via this single variable. |
| `UNISMS_API_KEY` | No | — | Secret Key (`sk_...`) from your UniSMS dashboard (API Keys) when `SMS_PROVIDER=unisms` |
| `UNISMS_SENDER_NAME` | No | — | Optional registered custom Sender ID (required for Smart/TNT/Sun; defaults to UniSMS testing ID `Unisoft` for Globe/DITO only) |
| `UNISMS_API_BASE_URL` | No | `https://unismsapi.com` | Optional UniSMS base URL override |
| `UNISMS_WEBHOOK_SECRET` | No | — | Webhook secret (`webhook-secret-key` / `webhook-signature`) for `/api/webhooks/sms/unisms` delivery status updates |
| `SEMAPHORE_API_KEY` | No | — | API key from Semaphore (`SMS_PROVIDER=semaphore`) |
| `SEMAPHORE_SENDER_NAME` | No | — | Optional NTC-approved Sender ID (up to 11 alphanumeric chars) |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | No | — | Legacy Twilio credentials when `SMS_PROVIDER=twilio` |

### Switching Providers & UniSMS Setup
- **Primary Philippine SMS API (UniSMS — 4 Steps):**
  1. Create an account at `https://unismsapi.com` for your Manolo Fortich MHO / Blood Bank organization.
  2. Open **API Keys** in the UniSMS dashboard and generate a Secret Key (`sk_...`); set `SMS_PROVIDER=unisms` and `UNISMS_API_KEY=sk_...` in `.env.local` (and Vercel).
  3. Top up prepaid SMS credits (or configure postpaid billing/monthly cap) in the UniSMS dashboard, then verify account status and balance on `/admin/sms` via **Check connection** (`GET /api/account`).
  4. *(Optional Sender ID & Webhooks)* Register a custom Sender ID and set `UNISMS_SENDER_NAME` for Smart/TNT/Sun delivery (leaving it unset uses UniSMS's default testing ID `Unisoft`, which delivers to Globe and DITO only). Optionally configure a webhook pointing to `https://<your-domain>/api/webhooks/sms/unisms` with `UNISMS_WEBHOOK_SECRET` (or use **Refresh status** on `/admin/sms` to query `GET /api/sms/:reference_id`).
- **Switch to Hosted PH Fallback (Semaphore):** Set `SMS_PROVIDER=semaphore` and `SEMAPHORE_API_KEY` (no code changes needed).
- **Local Dev / CI Safe Mode:** Set `SMS_PROVIDER=fake` to inspect payloads cleanly without network transmission.

### Database Setup — Exact SQL Run Order
Execute these scripts sequentially in **Supabase Dashboard -> SQL Editor** (do **not** run legacy `supabase/blood_requests.sql` or `supabase/profile_donor_health.sql` afterwards):

1. `supabase/migrations/0001_profiles_and_roles.sql` — Creates `public.profiles`, `public.is_admin()`, `handle_new_user()`, and escalation guard triggers.
2. `supabase/migrations/0002_rls_and_core_tables.sql` — Creates `blood_requests`, `blood_inventory`, `blood_assignments`, `consent_records`, `data_requests`, consent sync trigger, and table RLS policies.
3. `supabase/migrations/0003_sms_audit_and_abuse_limits.sql` — Creates `sms_logs`, `admin_audit_log`, and database blood request cap triggers (`3` open / `5` daily).
4. `supabase/migrations/0004_donor_cards.sql` — Creates `public.donor_cards`, `donor_card_status_summary`, private `donor-cards` bucket (`public = false`, 5 MB), and table/storage RLS.
5. `supabase/migrations/0005_donor_verification_workflow.sql` — Adds `verification_grace_until` (default `30 days` for already-approved cardless donors), `'unverified'` state, `donor_cards.verified_until`, automatic profile status sync triggers, and transactional `public.review_donor_card()` RPC.
6. `supabase/migrations/0006_query_indexes.sql` — Adds query performance indexes for directory search, request filtering, active card lookup, and audit logs.
7. `supabase/migrations/0007_sms_provider_abstraction.sql` — Additively extends `sms_logs` with `provider`, `provider_message_id`, `delivery_status`, `error_category`, `attempt_count`, and `delivered_at` *(rollback: drop the index, policy, and 6 added columns cleanly without affecting existing `sms_logs` rows)*.
8. `supabase/migrations/0008_onboarding_profile_reliability.sql` — Idempotently repairs/hardens `public.profiles` columns, defaults, grants, and onboarding/consent triggers without weakening RLS.
9. `supabase/migrations/0009_unisms_provider.sql` — Additively updates `sms_logs_provider_check` to permit `'unisms'` while preserving historical `'textbee'`, `'semaphore'`, `'twilio'`, and `'fake'` log rows *(rollback: drop and restore `sms_logs_provider_check` to `('textbee', 'semaphore', 'twilio', 'fake')` after handling any `'unisms'` rows)*.
10. `supabase/migrations/0010_non_donor_and_bulk_sms.sql` — Extends `profiles.role` to `'donor' | 'non_donor' | 'admin'`, updates `handle_new_user()` with a `'donor' | 'non_donor'` metadata whitelist, adds `donor_cards.document_type` (`'donor_card' | 'valid_id'`), generalizes card/ID triggers and `review_donor_card()` for non-donors, updates `blood_requests` insert RLS for `'donor'` and `'non_donor'`, and allows `'sms_bulk'` in `admin_audit_log.target_type` *(rollback: convert/remove `'non_donor'`, `'valid_id'`, and `'sms_bulk'` rows first, then restore `0005`/`0008` constraints and functions)*.
11. *(Optional Diagnostics & Repair)* `supabase/diagnostics/01_live_schema_diagnostic.sql`, `02_backfill_missing_profiles.sql`, `03_admin_inspect_and_restore.sql`, and `04_non_donor_schema_diagnostic.sql`.
12. *(Optional Staging Verification)* `supabase/tests/rls.sql` and `supabase/tests/donor_cards_rls.sql` (wrapped in `BEGIN; ... ROLLBACK;`).

### Storage Bucket Setup
Migration `0004_donor_cards.sql` creates `storage.buckets` (`id = 'donor-cards'`, `public = false`, `file_size_limit = 5242880`). If your Supabase permissions restrict SQL inserts into `storage.buckets`, create a private bucket named **`donor-cards`** manually via **Supabase Dashboard -> Storage -> New Bucket** (leave **Public bucket** toggled OFF, 5 MB limit) and re-run `0004` policies.

### Promoting the First Administrator
1. Register the user at `/signup` (or invite in **Supabase Auth -> Users**).
2. Edit `supabase/admin_promote.sql` (`target_email := 'admin@example.com'`) and execute it in the Supabase SQL Editor.
3. Sign in at `/admin/login`. Full instructions are in [docs/ADMIN_SETUP.md](file:///C:/bloodlink/Bloodlink/docs/ADMIN_SETUP.md).

### Running Commands
```bash
npm run dev      # Start local development server (http://localhost:3000)
npm run lint     # Run ESLint 9 checks
npx tsc --noEmit # Verify strict TypeScript types
npm test         # Execute Vitest unit test suite
npm run test:e2e # Run Chromium Playwright E2E + role-boundary + responsiveness suite
npm run test:a11y # Run Playwright + axe-core WCAG 2.0/2.1 AA subset
npm run build    # Build production Next.js bundle
npm run start    # Serve production build
```

---

## 13. Deployment Notes, Vercel Setup & Manual Checklist

BloodLink builds cleanly for standard Node.js hosting (`npm run build && npm run start`) or Vercel Next.js App Router runtimes (`sharp` native binaries require standard Node serverless/container runtime rather than Edge runtime on `/dashboard/donor-card`).

### Deploying & Verifying UniSMS on Vercel
1. **Run Database Migrations in Supabase:** Ensure `supabase/migrations/0001`–`0009` have been executed in **Supabase Dashboard → SQL Editor**, including `0009_unisms_provider.sql` so `public.sms_logs` accepts `provider = 'unisms'` alongside historical `'textbee'` rows.
2. **Configure Vercel Environment Variables:** In **Vercel → Project Settings → Environment Variables** (Production / Preview), set:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SMS_PROVIDER=unisms`
   - `UNISMS_API_KEY=sk_...` *(server-only; never prefix with `NEXT_PUBLIC_`)*
   - *(Optional)* `UNISMS_SENDER_NAME` *(set to your registered Sender ID for Smart/TNT/Sun; omit while testing with UniSMS default `Unisoft` on Globe/DITO)*
   - *(Optional)* `UNISMS_WEBHOOK_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` *(required only if enabling `POST /api/webhooks/sms/unisms`)*
   - `REQUIRE_VERIFIED_DONOR_CARD=true` and `ADMIN_MFA_REQUIRED=false` *(or `true` once admins enroll TOTP at `/admin/mfa`)*
3. **Redeploy & Check IP Allowlist Settings:** Trigger a Vercel redeploy so serverless functions pick up the new environment variables. Note that Vercel serverless functions use dynamic outbound IPs by default—leave UniSMS API-key **IP allowlisting** disabled unless your Vercel plan provides static egress IPs (otherwise UniSMS will return `403 ip_not_allowed`).
4. **Verify Connection Without Spending Credits:** Sign in at `https://<your-vercel-domain>/admin/login`, open `/admin/sms`, confirm the header shows **UniSMS PH API** and **Env configured**, and click **Check connection** (`GET /api/account`). It should report **Active & funded** (or **Active (Postpaid)**) with your live balance.
5. **Configure Delivery Status (Webhook or On-Demand Refresh):**
   - *With webhook:* In your UniSMS dashboard, point webhooks to `https://<your-vercel-domain>/api/webhooks/sms/unisms` and match `UNISMS_WEBHOOK_SECRET` in Vercel.
   - *Without webhook:* Sends show **Sent (unconfirmed)** and can be reconciled anytime by clicking **Refresh status** on a recent UniSMS log in `/admin/sms` (`GET /api/sms/:reference_id`).
6. **Controlled End-to-End Smoke Test:** Send one test SMS from `/admin/sms` to an approved, consented test donor number (use a **Globe or DITO** number if `UNISMS_SENDER_NAME` is unset and using `Unisoft`), confirm the toast reports success, and confirm `Recent SMS audit log` shows a new `unisms` row with no phone number or message body stored.

### Pre-Launch Manual Governance Checklist
Before launch, complete the manual dashboard and governance items listed in [docs/SECURITY.md](file:///C:/bloodlink/Bloodlink/docs/SECURITY.md):
- Enable email confirmation, strong password policies, leaked-password checks, Auth rate limits, CAPTCHA (Turnstile/hCaptcha), and automated backups in Supabase Dashboard.
- Register or configure your active SMS gateway (`SMS_PROVIDER=unisms` API key, credits, and optional registered Sender ID, or `semaphore` Sender ID approval) per `docs/SECURITY.md`.
- Appoint/confirm a DPO and complete legal review of `app/privacy/page.tsx`, `app/terms/page.tsx`, `components/landing/landing-content.ts`, and `app/dashboard/DonorCardSection.tsx`, plus confirm `app/donation-sites.ts` and `app/request-locations.ts` coordinates on site.

---

## 14. Testing

- **Automated Unit Tests (`npm test` via Vitest):** `7` test files under `tests/`:
  - `tests/donor-cards.test.ts` — Magic-byte validation, `sharp` EXIF stripping & resizing, `getDonorVerification()` across all 6 states + grace & 12-month re-verification windows, and `REQUIRE_VERIFIED_DONOR_CARD` eligibility toggling.
  - `tests/roles.test.ts` — Profile role resolution, consent versioning, admin MFA checks, and `resolvePostLoginDestination()` routing order.
  - `tests/donor-search.test.ts` — Initials matching, blood type normalization (`a neg`, `O+`), wildcard escaping, and Filter hygiene.
  - `tests/reports.test.ts` — Aggregations, turnaround calculation, separated blood/unit counts, and Excel-safe CSV formula escaping.
  - `tests/sms.test.ts`, `tests/validation.test.ts`, `tests/phone.test.ts`, `tests/donation-sites.test.ts` — Provider-agnostic SMS adapters (UniSMS, Semaphore, Twilio contract, Fake), GSM-7/UCS-2 segments, retries/idempotency, webhook signatures, PH phone formatting, and typed venue integrity.
- **Automated E2E, Boundary & Accessibility Suite (`npm run test:e2e` / `npm run test:a11y` via Playwright + `@axe-core/playwright`):** Runs Chromium end-to-end flows (`tests/e2e/01`–`04`) against a deterministic mock Supabase + SMS gateway server (`tests/e2e/mock-supabase-server.mjs`), covering public/auth redirects, 2-step onboarding, upload rejection of malformed/oversized/spoofed files, all 5 donor verification states, cross-role server-action bypass attempts, admin directory search/review/SMS/reports/CSV/map, 320px–2560px responsive overflow, sidebar collapse/hover/drawer states, `prefers-reduced-motion`, and WCAG 2.0/2.1 AA checks.
- **Database RLS Assertions:** `supabase/tests/rls.sql` and `supabase/tests/donor_cards_rls.sql` verify cross-user isolation, non-admin RPC blocks, and atomic upload/replace/delete status sync.
- **CI Pipeline (`.github/workflows/ci.yml`):** Executes `npm run lint`, `npx next typegen && npx tsc --noEmit`, `npm test`, `npm run test:e2e`, and `npm run build`.

---

## 15. Limitations, Future Work, Changelog & Glossary

### Audit Changelog (`feature/donor-verification-flow`)
- **Admin Login Routing Fix:** Moved protected admin routes into `app/admin/(protected)/` so `/admin/login` is publicly reachable by signed-out administrators without inheriting `requireAdmin()`.
- **Request Status & Tab UX Fixes:** Updated `updateBloodRequestStatus` to redirect cleanly to `/admin/requests?updated=1` (preserving status & SMS feedback), kept donor availability/SMS preference updates anchored on `?tab=availability` / `?tab=profile`, and replaced static `Mon..Sun` availability checkboxes with synced schedule preset buttons.
- **Data & Config Consolidation:** Synchronized landing venues from `DONATION_SITES` (adding NBSC), unified urgency labels across filters and reports, extracted image/URL/map constants into `lib/constants.ts` and `LeafletMapControls.tsx`, standardized Manila timezone formatting in `lib/date.ts`, and added `app/error.tsx` & `app/global-error.tsx`.
- **Security, Contrast & Performance:** Upgraded Next.js to `^16.5.1` (0 production audit vulnerabilities), added `metadataBase`, provisioned `0006_query_indexes.sql`, fixed `inert` handling in `AuthShell`, calibrated `--secondary` (`#366A97`), `--critical` (`#D90000`), and accent badge contrast (`#111111` on `#FF4500`) to meet WCAG 2.1 AA, and cleaned unused boilerplate assets.
- **Provider-Agnostic SMS & UniSMS Integration:** Migrated default SMS delivery in `lib/sms/` from the prior gateway adapter to **UniSMS** (`https://unismsapi.com/api`, `SMS_PROVIDER=unisms`) with HTTP Basic Auth (`sk_...`), `GET /api/account` credit/postpaid health checks, `GET /api/sms/:reference_id` on-demand status reconciliation, `POST /api/webhooks/sms/unisms` webhook verification, `0009_unisms_provider.sql`, and preserved **Semaphore**, **Twilio** (legacy), and **Fake** adapters.
- **Donor Map Location Feature (Browser-Only):** Added opt-in **"Use my location"** (Permissions API-aware, single `getCurrentPosition` on click, `10s` timeout, full error/low-accuracy handling), **"Use my barangay instead"** fallback backed by shared `BARANGAY_COORDINATES` in `app/barangays.ts`, client-side haversine ranking (`lib/geo.ts`), inline SVG `"You are here"` marker + accuracy circle in `DonorLeafletMap.tsx`, `Permissions-Policy: geolocation=(self)` in `next.config.ts`, and `[PLACEHOLDER]` location notice updates in `app/privacy/page.tsx` and `DonorMapPanel.tsx`.
- **Mandatory RA 10173 Consent, Bulk SMS Filters/Select-All, Non-Donor Role & Request-Locations Map:**
  - Enforced mandatory RA 10173 consent on Step 1 across client (`required`, `aria-required`, inline `"Please accept the terms/RA to continue"` alert) and server (`completeOnboarding` before any profile/consent write).
  - Upgraded `/admin/sms` with combinable Blood Type (`8` types + `N/A`), Barangay (`22`), and text filters, paginated `"Select all"` (indeterminate state) + cross-page `"Select all N matching donors"` resolved server-side by donor ID, disabled ineligible donor rows with exclusion counts/reasons, `"Send to N donors?"` confirmation, bounded-concurrency batching, `sms_bulk` audit log, and sent/failed/skipped result summary.
  - Added `non_donor` role (`0010_non_donor_and_bulk_sms.sql`), 3-mode `AuthShell` (`Log in`, `Sign up as donor`, `Non-Donor`, `/signup?type=non-donor`, `/signup/non-donor`), non-donor Step 1/Step 2 valid ID upload (`document_type = 'valid_id'`), `NonDonorDashboard`, admin type filter/badges & requester-type report counts (keeping non-donors excluded from donor SMS, coverage map, and donor blood-type metrics).
  - Added `app/request-locations.ts` and `RequestLocationsMapPanel` / `RequestLocationsLeafletMap` reusing `LocationLookupBox` for browser-only location/barangay distance ranking, Google Maps directions, and `"Request blood here"` shortcuts.
- **Maintaining Docs:** When routes, migrations (`supabase/migrations/`), or environment flags change, update `README.md` (Section 6, Section 12, and this Changelog) and `docs/ADMIN_SETUP.md` in the same change.

### Limitations and Future Work
- **Inventory & Assignment UI:** `blood_inventory` and `blood_assignments` tables have schemas and admin RLS policies (`0002`), but dedicated UI pages to increment/decrement blood unit stock or assign donors to requests are not yet implemented.
- **SMS Gateway Constraints:** Hosted Philippine APIs (**UniSMS** and **Semaphore**) require prepaid credit top-ups (or postpaid monthly caps) and custom Sender ID registration for full-carrier coverage (on UniSMS, the default testing Sender ID `Unisoft` delivers to Globe & DITO only and requires a registered Sender ID for Smart/TNT/Sun; UniSMS also caps messages at `670` normal chars or `335` chars when using `^ { } [ ] ~ \ |` and strips/converts emojis and non-GSM characters, while standard SMS webhooks cover `message.sent`/`message.failed`/`message.retrying` without inbound `STOP` keyword callbacks). Automated pre-expiry SMS reminders remain future work.
- **Live Supabase Staging E2E:** CI runs deterministic Chromium E2E tests against `mock-supabase-server.mjs`; running an additional smoke test against a live staging Supabase Auth/Storage project remains recommended before production cutover.

### Glossary
| Term | Definition |
| :--- | :--- |
| **App Router / SSR** | Next.js architecture rendering Server Components on the server before streaming HTML to the client. |
| **Server Action** | Next.js `'use server'` RPC endpoint invoked directly from React forms or transitions with server-side auth enforcement. |
| **RLS (Row Level Security)** | PostgreSQL authorization rules evaluated per row inside the database engine for every query. |
| **AAL2 / TOTP MFA** | Supabase Authenticator Assurance Level 2 verified using a Time-based One-Time Password authenticator app. |
| **RA 10173** | Republic Act No. 10173, the Philippine Data Privacy Act of 2012 governing personal and sensitive personal information. |
| **EXIF** | Exchangeable Image File Format metadata embedded by smartphone cameras (including GPS location, timestamps, and device model). |
| **MHO / NBSC** | Manolo Fortich Municipal Health Office and Northern Bukidnon State College — local blood donation venues mapped on the donor portal. |
| **CSP** | HTTP `Content-Security-Policy` header restricting allowed script, style, image, font, and connection origins. |

---

## 16. Appendix: Architectural Decisions & Thesis Rationale ("Paper Helper")

| Decision | Chosen Approach | Rationale for Methodology / Defense Discussion |
| :--- | :--- | :--- |
| **Verification at registration vs. per-request upload** | Verify donor card once during onboarding Step 2 and reuse across requests | Eliminates friction during urgent hospital blood requests, prevents duplicate private-storage files, and establishes trustworthy pre-vetted donor counts across SMS outreach and coverage maps. |
| **Database-backed role & single verification state** | Store `role` and `verification_status` in `public.profiles` synchronized atomically with `donor_cards` via `review_donor_card()` RPC | Prevents client-side JWT `user_metadata` tampering and eliminates drift between "account verification" and "donor card status." |
| **Client compression + Server magic-byte & `sharp` sanitization** | Downscale on mobile in browser, then re-verify binary header and strip EXIF with `sharp` server-side | Balances slow rural mobile data uploads with strict defense-in-depth against spoofed file extensions and accidental GPS/location leakage in uploaded photos. |
| **Uniform verification derivation (`getDonorVerification`)** | Compute `unverified \| pending \| approved \| expiring_soon \| expired \| rejected` at read time via Manila date (`+08:00`) | Automatically enforces explicit card expiry dates, 12-month re-verification periods, and grandfathered grace deadlines in real time without brittle external cron infrastructure. |
| **Privacy-minimizing admin views** | Omit `medical_condition_details`, `storage_path`, card numbers, and SMS message bodies from lists, reports, and CSV exports | Applies data minimization under RA 10173 by isolating sensitive disclosures and card files to explicit single-record admin review flows. |
| **Provider-agnostic SMS (`UniSMS` primary + `Semaphore` fallback)** | Route SMS through `lib/sms/` behind `SMS_PROVIDER`, defaulting to Philippine REST API (`UniSMS`) | Eliminates Twilio ~$0.20+/segment international rates and trial 5-number limits as well as phone-tethered gateway fragility, using HTTP Basic Auth against a hosted Philippine API with credit balance checks while preserving single-env switchability to Semaphore or Twilio. |
