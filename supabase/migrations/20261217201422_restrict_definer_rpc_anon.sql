-- Remove anonymous API access from privileged SECURITY DEFINER functions.
-- Signed-in users retain only the functions required by the app; service_role remains supported.

revoke all on function public.admin_set_account_status(uuid,text) from public, anon;
grant execute on function public.admin_set_account_status(uuid,text) to authenticated, service_role;

revoke all on function public.create_study_group(text,text) from public, anon;
grant execute on function public.create_study_group(text,text) to authenticated, service_role;

revoke all on function public.get_study_group_member_names(uuid) from public, anon;
grant execute on function public.get_study_group_member_names(uuid) to authenticated, service_role;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

revoke all on function public.is_khotti_active_user() from public, anon;
grant execute on function public.is_khotti_active_user() to authenticated, service_role;

revoke all on function public.is_khotti_admin() from public, anon;
grant execute on function public.is_khotti_admin() to authenticated, service_role;

revoke all on function public.is_study_group_member(uuid) from public, anon;
grant execute on function public.is_study_group_member(uuid) to authenticated, service_role;

revoke all on function public.join_study_group(text) from public, anon;
grant execute on function public.join_study_group(text) to authenticated, service_role;

revoke all on function public.start_study_group_session(uuid,text,text,integer) from public, anon;
grant execute on function public.start_study_group_session(uuid,text,text,integer) to authenticated, service_role;

-- This function is an event-trigger handler, not an application RPC.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
