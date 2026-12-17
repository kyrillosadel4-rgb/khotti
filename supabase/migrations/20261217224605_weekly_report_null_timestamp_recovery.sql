-- Recover existing opted-in profiles with no initial report timestamp.
update public.profiles
   set weekly_report_last_sent_at = now()
 where weekly_report_opt_in = true
   and weekly_report_last_sent_at is null;

create or replace function public.update_own_khotti_profile(
  p_name text,
  p_bio text,
  p_weekly_report_opt_in boolean
)
returns table(profile_name text,profile_bio text,weekly_report_opt_in boolean,weekly_report_last_sent_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_old_opt_in boolean;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 60 then raise exception 'Display name must be between 1 and 60 characters' using errcode = '22023'; end if;
  if p_bio is null or char_length(p_bio)>240 then raise exception 'Bio must not exceed 240 characters' using errcode = '22023'; end if;
  if p_weekly_report_opt_in is null then raise exception 'Weekly report preference is required' using errcode = '22023'; end if;
  select p.weekly_report_opt_in into v_old_opt_in from public.profiles as p where p.id=v_uid for update;
  if not found then raise exception 'Profile not found' using errcode = 'P0002'; end if;
  return query
  update public.profiles as p
     set name=btrim(p_name),bio=p_bio,weekly_report_opt_in=p_weekly_report_opt_in,
         weekly_report_last_sent_at=case
           when not p_weekly_report_opt_in then null
           when not v_old_opt_in or p.weekly_report_last_sent_at is null then now()
           else p.weekly_report_last_sent_at end
   where p.id=v_uid
  returning p.name,p.bio,p.weekly_report_opt_in,p.weekly_report_last_sent_at;
end;
$$;
revoke all on function public.update_own_khotti_profile(text,text,boolean) from public,anon;
grant execute on function public.update_own_khotti_profile(text,text,boolean) to authenticated;
