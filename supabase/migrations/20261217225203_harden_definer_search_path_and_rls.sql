-- Harden all exposed SECURITY DEFINER RPCs against search_path hijacking.
-- Their bodies use schema-qualified table/function references; is_admin is
-- explicitly schema-qualified below before clearing its search_path.
alter function public.admin_set_account_status(uuid,text) set search_path = '';
alter function public.consume_khotti_ai_quota() set search_path = '';
alter function public.consume_khotti_feedback_quota() set search_path = '';
alter function public.create_study_group(text,text) set search_path = '';
alter function public.get_study_group_member_names(uuid) set search_path = '';

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from public.admins as a where a.id = auth.uid()
  );
$function$;
alter function public.is_admin() set search_path = '';

alter function public.is_khotti_active_user() set search_path = '';
alter function public.is_khotti_admin() set search_path = '';
alter function public.is_study_group_member(uuid) set search_path = '';
alter function public.join_study_group(text) set search_path = '';
alter function public.khotti_review_payment_request(uuid,boolean,text) set search_path = '';
alter function public.khotti_set_payment_settings(text,numeric,numeric) set search_path = '';
alter function public.khotti_submit_payment_request(text,text,text) set search_path = '';
alter function public.mark_khotti_weekly_report_sent() set search_path = '';
alter function public.save_khotti_user_app_state(jsonb,bigint) set search_path = '';
alter function public.start_khotti_trial() set search_path = '';
alter function public.start_study_group_session(uuid,text,text,integer) set search_path = '';
alter function public.update_own_khotti_profile(text,text,boolean) set search_path = '';

-- Explicitly make the intended client-callable surface authenticated-only.
revoke all on function public.admin_set_account_status(uuid,text) from public,anon;
revoke all on function public.consume_khotti_ai_quota() from public,anon;
revoke all on function public.consume_khotti_feedback_quota() from public,anon;
revoke all on function public.create_study_group(text,text) from public,anon;
revoke all on function public.get_study_group_member_names(uuid) from public,anon;
revoke all on function public.is_admin() from public,anon;
revoke all on function public.is_khotti_active_user() from public,anon;
revoke all on function public.is_khotti_admin() from public,anon;
revoke all on function public.is_study_group_member(uuid) from public,anon;
revoke all on function public.join_study_group(text) from public,anon;
revoke all on function public.khotti_review_payment_request(uuid,boolean,text) from public,anon;
revoke all on function public.khotti_set_payment_settings(text,numeric,numeric) from public,anon;
revoke all on function public.khotti_submit_payment_request(text,text,text) from public,anon;
revoke all on function public.mark_khotti_weekly_report_sent() from public,anon;
revoke all on function public.save_khotti_user_app_state(jsonb,bigint) from public,anon;
revoke all on function public.start_khotti_trial() from public,anon;
revoke all on function public.start_study_group_session(uuid,text,text,integer) from public,anon;
revoke all on function public.update_own_khotti_profile(text,text,boolean) from public,anon;

grant execute on function public.admin_set_account_status(uuid,text) to authenticated;
grant execute on function public.consume_khotti_ai_quota() to authenticated;
grant execute on function public.consume_khotti_feedback_quota() to authenticated;
grant execute on function public.create_study_group(text,text) to authenticated;
grant execute on function public.get_study_group_member_names(uuid) to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_khotti_active_user() to authenticated;
grant execute on function public.is_khotti_admin() to authenticated;
grant execute on function public.is_study_group_member(uuid) to authenticated;
grant execute on function public.join_study_group(text) to authenticated;
grant execute on function public.khotti_review_payment_request(uuid,boolean,text) to authenticated;
grant execute on function public.khotti_set_payment_settings(text,numeric,numeric) to authenticated;
grant execute on function public.khotti_submit_payment_request(text,text,text) to authenticated;
grant execute on function public.mark_khotti_weekly_report_sent() to authenticated;
grant execute on function public.save_khotti_user_app_state(jsonb,bigint) to authenticated;
grant execute on function public.start_khotti_trial() to authenticated;
grant execute on function public.start_study_group_session(uuid,text,text,integer) to authenticated;
grant execute on function public.update_own_khotti_profile(text,text,boolean) to authenticated;

-- Keep profile reads/inserts authenticated-only and restrict direct profile edits
-- to the caller's own row. Admin account state changes remain behind admin RPCs.
alter policy "p_new" on public.profiles to authenticated;
alter policy "p_read" on public.profiles to authenticated;
drop policy if exists "users and admins update permitted profile columns" on public.profiles;
create policy "users update own profile permitted columns"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Cloud state is now read-only through the table API; all writes go through
-- the revision-checked, owner-scoped SECURITY DEFINER RPC.
drop policy if exists "users update own khotti app state" on public.khotti_user_app_state;
drop policy if exists "users insert own khotti app state" on public.khotti_user_app_state;
