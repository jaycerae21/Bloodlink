This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Donor profile health fields

For an existing Supabase database, run `supabase/profile_donor_health.sql` in the Supabase SQL Editor after the `profiles` table exists. This adds the donor history and health columns and reloads the API schema cache. If the onboarding form still reports a missing column, wait briefly for the cache refresh and try again.

## SMS via Twilio

Admins can send a custom SMS from the donor directory or the **Send SMS** page. Status changes to `approved`, `rejected`, or `fulfilled` can also send an SMS to the requester. Both use Twilio. Add these server-only environment variables before running the app:

```env
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_FROM_NUMBER=your_twilio_number
```

Put these values in `.env.local` for local development and in the deployment platform's environment settings for production. Never expose or commit the auth token. The Twilio account and sender must be enabled for the destination country; SMS charges may apply. Philippine numbers beginning with `09` are converted to the `+63` format automatically.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
