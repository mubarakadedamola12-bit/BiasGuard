# BiasGuard

BiasGuard is a React + Vite application using Supabase for authentication and database storage.

## Requirements

- Node.js 20 or newer
- A Supabase project

## Supabase setup

1. In your Supabase project, open **SQL Editor**.
2. Verify that the existing project has the tables, columns, triggers, functions, and RLS policies required by the app. A read-only checklist is in `supabase/diagnostics.sql`. This ZIP does not include a full schema recreation script because applying a guessed schema over an existing production database could damage existing data or security policies.
3. In **Project Settings → API**, copy the project URL and the publishable key.
4. Create `.env.local` in the project root:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
# Alternatively, older projects may use VITE_SUPABASE_ANON_KEY
```

Do not put a Supabase secret/service-role key in a `VITE_` variable or in frontend code.

## Install and run

```bash
npm install
npm run dev
```

## Authentication and first admin

The app uses Supabase email/password authentication. Create an account from the sign-in screen. New accounts must receive a matching `public.profiles` row through your existing trusted signup trigger or backend workflow; the app now blocks access if that profile is missing.

To make the first account an administrator, run this in the Supabase SQL Editor after signing up, replacing the email:

```sql
update public.profiles
set role = 'admin'
where email = 'your-email@example.com';
```

Only perform this role update from the Supabase SQL Editor as the project owner. The browser app cannot promote its own account.

## Optional server-side integrations

The AI assistant and email digest now call Supabase Edge Functions named `biasguard-ai` and `send-email`. Those functions are server-side integrations and are not included in this frontend migration. Until they are deployed, those two features will show a configuration message. Keep any AI-provider or email-provider secret keys inside Edge Function secrets, never in `.env.local` or browser code.

## Data migration

This frontend contains no Base44 SDK dependency or Base44 imports. Existing records from a previous platform are not copied automatically. The app's CSV/JSON candidate import writes to `public.candidates` and relies on your database's trusted organization-assignment trigger plus RLS policies.


## Organization isolation and security

The browser uses only the Supabase publishable/anon key. It does not contain a service-role key. All table access must be constrained by Row Level Security (RLS) in Supabase; frontend filters are not a security boundary.

BiasGuard's intended multi-organization model requires:
- `profiles.active_organization_id` to reference an organization the signed-in user belongs to.
- Organization-scoped RLS policies on `candidates`, `bias_alerts`, `bias_reports`, and `alert_thresholds`.
- Membership checks for organization and membership records.
- Trusted server-side functions for privileged membership/invitation operations.
- Platform analytics to return aggregate data only, without individual candidate records.

The frontend cannot verify or repair the live Supabase policies automatically. Run the read-only checks in `supabase/diagnostics.sql`, then review every returned policy and function with the project owner before making database changes. Do not run an unreviewed schema reset against a project containing real data.

## Important feature configuration

The AI assistant and email digest require the `biasguard-ai` and `send-email` Edge Functions. Their provider credentials must be stored as Edge Function secrets. Do not expose provider secrets or the Supabase service-role key to the browser.

Candidate imports currently support CSV and JSON. Export Excel workbooks to CSV before importing.
