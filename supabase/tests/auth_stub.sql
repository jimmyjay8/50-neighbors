-- Local check of the RLS rules against plain Postgres 16 (not needed for Supabase).
-- Run: psql -f supabase/tests/rls_check.sql after loading stub + migration.
-- ---- stub for Supabase auth (plain Postgres only) ----
create schema auth;
create table auth.users (id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
do $$ begin create role anon; exception when duplicate_object then null; end $$;
