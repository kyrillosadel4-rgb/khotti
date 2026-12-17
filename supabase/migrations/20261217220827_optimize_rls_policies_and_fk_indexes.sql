-- Cache request identity in RLS policies and index uncovered foreign keys.
-- Preserve the existing ownership/admin conditions and signup insert semantics.

drop policy if exists admin_self on public.admins;
create policy admin_self on public.admins
for select to authenticated
using ((select auth.uid()) = id);

drop policy if exists "users read own khotti entitlement" on public.khotti_entitlements;
create policy "users read own khotti entitlement" on public.khotti_entitlements
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_khotti_admin()));

drop policy if exists "users read own payment requests or admins read all" on public.khotti_payment_requests;
create policy "users read own payment requests or admins read all" on public.khotti_payment_requests
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_khotti_admin()));

drop policy if exists p_new on public.profiles;
create policy p_new on public.profiles
for insert to public
with check (
  id = (select auth.uid())
  and status = 'pending'
  and ((select auth.jwt()) ->> 'email') = (phone || '@khotti.app')
  and photo = ((select auth.uid())::text || '.jpg')
);

drop policy if exists p_read on public.profiles;
create policy p_read on public.profiles
for select to public
using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists p_admin on public.profiles;
drop policy if exists "users update own khotti profile" on public.profiles;
create policy "users and admins update permitted profile columns" on public.profiles
for update to authenticated
using (id = (select auth.uid()) or (select public.is_admin()))
with check (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "members can read group membership" on public.study_group_members;
create policy "members can read group membership" on public.study_group_members
for select to authenticated
using (
  (select public.is_khotti_active_user())
  and (
    (select public.is_study_group_member(group_id))
    or user_id = (select auth.uid())
    or (select public.is_khotti_admin())
  )
);

drop policy if exists "members can read group messages" on public.study_group_messages;
create policy "members can read group messages" on public.study_group_messages
for select to authenticated
using (
  (select public.is_khotti_active_user())
  and (select public.is_study_group_member(group_id))
);

drop policy if exists "members can send group messages" on public.study_group_messages;
create policy "members can send group messages" on public.study_group_messages
for insert to authenticated
with check (
  (select public.is_khotti_active_user())
  and user_id = (select auth.uid())
  and (select public.is_study_group_member(group_id))
);

drop policy if exists "members read group study sessions" on public.study_group_sessions;
create policy "members read group study sessions" on public.study_group_sessions
for select to authenticated
using (
  (select public.is_khotti_active_user())
  and (select public.is_study_group_member(group_id))
);

drop policy if exists "members can read their groups" on public.study_groups;
create policy "members can read their groups" on public.study_groups
for select to authenticated
using (
  (select public.is_khotti_active_user())
  and (
    (select public.is_study_group_member(id))
    or created_by = (select auth.uid())
    or (select public.is_khotti_admin())
  )
);

drop policy if exists "users insert own weekly reports" on public.weekly_study_reports;
create policy "users insert own weekly reports" on public.weekly_study_reports
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.weekly_report_opt_in = true
  )
);

drop policy if exists "users read own weekly reports" on public.weekly_study_reports;
create policy "users read own weekly reports" on public.weekly_study_reports
for select to authenticated
using (user_id = (select auth.uid()) or (select public.is_khotti_admin()));

drop policy if exists "users update own weekly reports" on public.weekly_study_reports;
create policy "users update own weekly reports" on public.weekly_study_reports
for update to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.weekly_report_opt_in = true
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.weekly_report_opt_in = true
  )
);

create index if not exists khotti_payment_requests_reviewed_by_idx
  on public.khotti_payment_requests(reviewed_by);
create index if not exists khotti_payment_settings_updated_by_idx
  on public.khotti_payment_settings(updated_by);
create index if not exists study_group_members_user_id_idx
  on public.study_group_members(user_id);
create index if not exists study_group_messages_user_id_idx
  on public.study_group_messages(user_id);
create index if not exists study_group_sessions_created_by_idx
  on public.study_group_sessions(created_by);
create index if not exists study_groups_created_by_idx
  on public.study_groups(created_by);
