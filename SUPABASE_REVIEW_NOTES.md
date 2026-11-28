# BiasGuard Supabase review notes

## What was changed in this frontend package

- The browser client accepts the Supabase publishable key (preferred) or legacy anon key.
- The browser code contains no service-role key and no Base44 SDK imports or dependency.
- Missing `profiles` rows no longer silently produce a synthetic authenticated profile.
- Cached React Query data is cleared when the signed-in user or active organization changes.
- Profile updates from the account page are limited to department, job title, and phone.
- Database reads/writes continue to use the signed-in Supabase client; organization isolation must be enforced by RLS.

## What has not been changed

This ZIP does not contain a connection to your hosted Supabase project, a database password, or the Supabase service-role key. Therefore it has not changed your live database, policies, functions, triggers, or stored records.

The exact current schema also cannot safely be inferred from frontend code alone. Do not apply a guessed schema reset or replace existing RLS policies just to make a migration run.

## Verify the live project

1. Open the Supabase SQL Editor as the project owner.
2. Run `supabase/diagnostics.sql`. It is read-only.
3. Confirm all seven expected tables are present and RLS is enabled on every tenant-scoped table.
4. Review the returned policies. Candidate, alert, report, and threshold policies must constrain access to the caller's active organization and membership.
5. Confirm the organization-assignment trigger and profile-creation workflow exist.
6. Confirm privileged organization membership operations use trusted server-side functions; never expose a service-role key in Vite environment variables.
7. Test with two separate organization accounts and verify that neither can read or modify the other's records. Also verify that platform administrators cannot read individual candidate records.

A passing SQL inspection is not a substitute for testing with separate authenticated accounts. Do not describe tenant isolation as verified until those tests pass.
