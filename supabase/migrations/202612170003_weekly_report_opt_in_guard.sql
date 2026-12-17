-- Enforce weekly AI report consent at the database boundary, not only in the UI.
-- Users may read their existing reports, but can insert/update reports only while opted in.

drop policy if exists "users insert own weekly reports" on public.weekly_study_reports;
create policy "users insert own weekly reports"
on public.weekly_study_reports
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.weekly_report_opt_in = true
  )
);

drop policy if exists "users update own weekly reports" on public.weekly_study_reports;
create policy "users update own weekly reports"
on public.weekly_study_reports
for update to authenticated
using (
  user_id = auth.uid()
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.weekly_report_opt_in = true
  )
)
with check (
  user_id = auth.uid()
  and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.weekly_report_opt_in = true
  )
);
