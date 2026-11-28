-- BiasGuard Supabase diagnostic checks
-- READ ONLY: these queries inspect the current schema and do not change data,
-- tables, functions, triggers, grants, or Row Level Security policies.

-- 1) Confirm required application tables exist and RLS is enabled.
select
  n.nspname as schema_name,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in (
    'profiles',
    'organizations',
    'organization_memberships',
    'candidates',
    'bias_alerts',
    'bias_reports',
    'alert_thresholds'
  )
order by c.relname;

-- 2) Review policies on the application tables.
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
where schemaname = 'public'
  and tablename in (
    'profiles',
    'organizations',
    'organization_memberships',
    'candidates',
    'bias_alerts',
    'bias_reports',
    'alert_thresholds'
  )
order by tablename, policyname;

-- 3) Confirm expected security/organization functions exist.
select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'current_organization_id',
    'is_organization_member',
    'is_organization_admin',
    'current_user_role',
    'create_organization',
    'set_active_organization',
    'get_platform_analytics'
  )
order by p.proname;

-- 4) Review triggers that may create profiles or assign organization IDs.
select
  event_object_table as table_name,
  trigger_name,
  event_manipulation,
  action_timing,
  action_statement
from information_schema.triggers
where trigger_schema = 'public'
  and event_object_table in (
    'profiles',
    'organizations',
    'organization_memberships',
    'candidates',
    'bias_alerts',
    'bias_reports',
    'alert_thresholds'
  )
order by event_object_table, trigger_name;
