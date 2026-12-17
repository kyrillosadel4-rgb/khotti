-- Defense in depth: anonymous API role should not hold direct table or sequence privileges.
-- Authenticated access continues to be governed by the existing per-table RLS policies.
revoke all privileges on all tables in schema public from anon;
revoke all privileges on all sequences in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;