-- Harden Khotti cloud snapshots, weekly report consent, and feedback throttling.
-- Safe to apply repeatedly; existing user data is preserved.

alter table public.khotti_user_app_state
  add column if not exists revision bigint not null default 1;

alter table public.khotti_user_app_state
  drop constraint if exists khotti_user_app_state_revision_positive;
alter table public.khotti_user_app_state
  add constraint khotti_user_app_state_revision_positive check (revision > 0);

revoke insert, update, delete on public.khotti_user_app_state from authenticated, anon, public;
grant select on public.khotti_user_app_state to authenticated;

create or replace function public.save_khotti_user_app_state(p_payload jsonb, p_expected_revision bigint)
returns table(saved boolean,current_revision bigint,current_payload jsonb,server_updated_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_revision bigint;
  v_payload jsonb;
  v_updated_at timestamptz;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then raise exception 'Payload must be a JSON object' using errcode = '22023'; end if;
  if octet_length(p_payload::text) > 2000000 then raise exception 'Payload is too large' using errcode = '22001'; end if;

  if p_expected_revision is null then
    insert into public.khotti_user_app_state(user_id,payload,client_saved_at,updated_at,revision)
    values(v_uid,p_payload,now(),now(),1)
    on conflict(user_id) do nothing
    returning revision,payload,updated_at into v_revision,v_payload,v_updated_at;
    if found then return query select true,v_revision,v_payload,v_updated_at; return; end if;
  else
    update public.khotti_user_app_state as s
       set payload=p_payload,client_saved_at=now(),revision=s.revision+1
     where s.user_id=v_uid and s.revision=p_expected_revision
    returning s.revision,s.payload,s.updated_at into v_revision,v_payload,v_updated_at;
    if found then return query select true,v_revision,v_payload,v_updated_at; return; end if;
  end if;

  select s.revision,s.payload,s.updated_at into v_revision,v_payload,v_updated_at
    from public.khotti_user_app_state as s where s.user_id=v_uid;
  return query select false,v_revision,v_payload,v_updated_at;
end;
$$;
revoke all on function public.save_khotti_user_app_state(jsonb,bigint) from public,anon;
grant execute on function public.save_khotti_user_app_state(jsonb,bigint) to authenticated;

revoke update on table public.profiles from authenticated;
grant update(name,bio) on table public.profiles to authenticated;

create or replace function public.update_own_khotti_profile(p_name text,p_bio text,p_weekly_report_opt_in boolean)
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
         weekly_report_last_sent_at=case when not p_weekly_report_opt_in then null when not v_old_opt_in then now() else p.weekly_report_last_sent_at end
   where p.id=v_uid
  returning p.name,p.bio,p.weekly_report_opt_in,p.weekly_report_last_sent_at;
end;
$$;

create or replace function public.mark_khotti_weekly_report_sent()
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  update public.profiles as p set weekly_report_last_sent_at=now()
   where p.id=v_uid and p.weekly_report_opt_in=true
     and p.weekly_report_last_sent_at<=now()-interval '7 days';
  return found;
end;
$$;
revoke all on function public.update_own_khotti_profile(text,text,boolean) from public,anon;
revoke all on function public.mark_khotti_weekly_report_sent() from public,anon;
grant execute on function public.update_own_khotti_profile(text,text,boolean) to authenticated;
grant execute on function public.mark_khotti_weekly_report_sent() to authenticated;

create table if not exists public.khotti_feedback_rate_limits(
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null default now(),
  submission_count integer not null default 0 check(submission_count>=0)
);
alter table public.khotti_feedback_rate_limits enable row level security;
revoke all on public.khotti_feedback_rate_limits from public,anon,authenticated;

create or replace function public.consume_khotti_feedback_quota()
returns table(allowed boolean,retry_after_seconds integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_window timestamptz;
  v_count integer;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  insert into public.khotti_feedback_rate_limits(user_id,window_started_at,submission_count)
  values(v_uid,now(),0) on conflict(user_id) do nothing;
  update public.khotti_feedback_rate_limits as r
     set window_started_at=case when r.window_started_at<=now()-interval '10 minutes' then now() else r.window_started_at end,
         submission_count=case when r.window_started_at<=now()-interval '10 minutes' then 1 else r.submission_count+1 end
   where r.user_id=v_uid
  returning r.window_started_at,r.submission_count into v_window,v_count;
  if v_count>3 then
    return query select false,greatest(1,ceil(extract(epoch from(v_window+interval '10 minutes'-now())))::integer);
  else
    return query select true,0;
  end if;
end;
$$;
revoke all on function public.consume_khotti_feedback_quota() from public,anon;
grant execute on function public.consume_khotti_feedback_quota() to authenticated;
