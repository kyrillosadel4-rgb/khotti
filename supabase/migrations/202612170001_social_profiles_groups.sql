-- Khotti social profiles, study circles, and weekly report preferences.
-- Apply in Supabase SQL Editor before enabling the social UI.
alter table public.profiles
  add column if not exists account_code text,
  add column if not exists bio text not null default '',
  add column if not exists weekly_report_opt_in boolean not null default false,
  add column if not exists weekly_report_last_sent_at timestamptz,
  add column if not exists trial_started_at timestamptz,
  add column if not exists trial_expires_at timestamptz;

update public.profiles
set account_code = 'KHT-' || upper(substr(replace(id::text, '-', ''), 1, 8))
where account_code is null;

create unique index if not exists profiles_account_code_uidx on public.profiles(account_code);

create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 48),
  description text not null default '' check (char_length(description) <= 240),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.study_group_members (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key(group_id,user_id)
);

create table if not exists public.study_group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1200),
  created_at timestamptz not null default now()
);
create index if not exists study_group_messages_group_created_idx on public.study_group_messages(group_id,created_at desc);

create table if not exists public.weekly_study_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  completed_tasks integer not null default 0,
  study_minutes integer not null default 0,
  ai_message text not null default '',
  created_at timestamptz not null default now(),
  unique(user_id,week_start)
);

create or replace function public.is_khotti_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.admins a where a.id=auth.uid()); $$;

create or replace function public.is_study_group_member(target_group uuid)
returns boolean language sql stable security definer set search_path=public
as $ select exists(select 1 from public.study_group_members m where m.group_id=target_group and m.user_id=auth.uid()); $;

create or replace function public.is_khotti_active_user()
returns boolean language sql stable security definer set search_path=public
as $ select public.is_khotti_admin() or exists(select 1 from public.profiles p where p.id=auth.uid() and p.status='approved'); $;

alter table public.study_groups enable row level security;
alter table public.study_group_members enable row level security;
alter table public.study_group_messages enable row level security;
alter table public.weekly_study_reports enable row level security;

drop policy if exists "members can read their groups" on public.study_groups;
create policy "members can read their groups" on public.study_groups for select to authenticated
using (public.is_khotti_active_user() and (public.is_study_group_member(id) or created_by=auth.uid() or public.is_khotti_admin()));

drop policy if exists "members can read group membership" on public.study_group_members;
create policy "members can read group membership" on public.study_group_members for select to authenticated
using (public.is_khotti_active_user() and (public.is_study_group_member(group_id) or user_id=auth.uid() or public.is_khotti_admin()));

drop policy if exists "members can read group messages" on public.study_group_messages;
create policy "members can read group messages" on public.study_group_messages for select to authenticated
using (public.is_khotti_active_user() and public.is_study_group_member(group_id));

drop policy if exists "members can send group messages" on public.study_group_messages;
create policy "members can send group messages" on public.study_group_messages for insert to authenticated
with check (public.is_khotti_active_user() and user_id=auth.uid() and public.is_study_group_member(group_id));

drop policy if exists "users read own weekly reports" on public.weekly_study_reports;
create policy "users read own weekly reports" on public.weekly_study_reports for select to authenticated
using (user_id=auth.uid() or public.is_khotti_admin());

create or replace function public.create_study_group(group_name text, group_description text default '')
returns table(group_id uuid, invite_code text)
language plpgsql security definer set search_path=public
as $$
declare new_group public.study_groups;
begin
  if auth.uid() is null or not public.is_khotti_active_user() then raise exception 'الحساب غير مفعّل'; end if;
  if char_length(trim(coalesce(group_name,''))) not between 2 and 48 then raise exception 'اسم الشلة لازم يكون من حرفين إلى 48 حرفًا'; end if;
  insert into public.study_groups(name,description,created_by)
  values(trim(group_name),left(trim(coalesce(group_description,'')),240),auth.uid())
  returning * into new_group;
  insert into public.study_group_members(group_id,user_id,role) values(new_group.id,auth.uid(),'owner');
  return query select new_group.id,new_group.invite_code;
end; $$;

create or replace function public.join_study_group(code text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare target public.study_groups;
begin
  if auth.uid() is null or not public.is_khotti_active_user() then raise exception 'الحساب غير مفعّل'; end if;
  select * into target from public.study_groups g where g.invite_code=upper(trim(code));
  if target.id is null then raise exception 'كود الشلة غير صحيح'; end if;
  insert into public.study_group_members(group_id,user_id,role) values(target.id,auth.uid(),'member')
  on conflict(group_id,user_id) do nothing;
  return target.id;
end; $$;

create or replace function public.admin_set_account_status(target_user uuid, new_status text)
returns boolean language plpgsql security definer set search_path=public
as $$
begin
  if not public.is_khotti_admin() then raise exception 'غير مصرح'; end if;
  if new_status not in ('approved','rejected','suspended') then raise exception 'حالة غير صالحة'; end if;
  update public.profiles set status=new_status where id=target_user;
  return found;
end; $$;

grant execute on function public.create_study_group(text,text) to authenticated;
grant execute on function public.join_study_group(text) to authenticated;
grant execute on function public.admin_set_account_status(uuid,text) to authenticated;

-- Ensure future profiles receive a permanent human-readable account code.
create or replace function public.set_khotti_account_code()
returns trigger language plpgsql set search_path=public
as $$
begin
  if new.account_code is null or trim(new.account_code)='' then
    new.account_code := 'KHT-' || upper(substr(replace(new.id::text, '-', ''), 1, 8));
  end if;
  return new;
end; $$;
drop trigger if exists profiles_set_khotti_account_code on public.profiles;
create trigger profiles_set_khotti_account_code before insert or update of id on public.profiles
for each row execute function public.set_khotti_account_code();

-- Users can edit only safe profile fields. Account status and account code remain server/admin controlled.
revoke update on table public.profiles from authenticated;
grant update(name,bio,weekly_report_opt_in,weekly_report_last_sent_at) on table public.profiles to authenticated;
drop policy if exists "users update own khotti profile" on public.profiles;
create policy "users update own khotti profile" on public.profiles
for update to authenticated using (id=auth.uid()) with check (id=auth.uid());

-- Weekly reports are private to their owner. The AI report is saved only after opt-in.
drop policy if exists "users insert own weekly reports" on public.weekly_study_reports;
create policy "users insert own weekly reports" on public.weekly_study_reports
for insert to authenticated with check (user_id=auth.uid());
drop policy if exists "users update own weekly reports" on public.weekly_study_reports;
create policy "users update own weekly reports" on public.weekly_study_reports
for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());

-- Explicit API grants for the authenticated social experience.
grant select on public.study_groups, public.study_group_members to authenticated;
grant select,insert on public.study_group_messages to authenticated;
grant select,insert,update on public.weekly_study_reports to authenticated;

-- Shared live study rooms inside each private group.
create table if not exists public.study_group_sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  subject text not null default 'مذاكرة عامة' check (char_length(subject) between 2 and 80),
  goal text not null default '' check (char_length(goal) <= 180),
  duration_minutes integer not null default 25 check (duration_minutes between 5 and 180),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists study_group_sessions_group_created_idx on public.study_group_sessions(group_id,created_at desc);
alter table public.study_group_sessions enable row level security;
drop policy if exists "members read group study sessions" on public.study_group_sessions;
create policy "members read group study sessions" on public.study_group_sessions for select to authenticated
using (public.is_khotti_active_user() and public.is_study_group_member(group_id));
grant select on public.study_group_sessions to authenticated;

create or replace function public.start_study_group_session(target_group uuid, study_subject text, study_goal text, duration integer)
returns public.study_group_sessions
language plpgsql security definer set search_path=public
as $$
declare new_session public.study_group_sessions;
begin
  if auth.uid() is null or not public.is_khotti_active_user() or not public.is_study_group_member(target_group) then raise exception 'غير مصرح'; end if;
  if duration not between 5 and 180 then raise exception 'مدة الجلسة من 5 إلى 180 دقيقة'; end if;
  insert into public.study_group_sessions(group_id,created_by,subject,goal,duration_minutes,ends_at)
  values(target_group,auth.uid(),left(trim(coalesce(study_subject,'مذاكرة عامة')),80),left(trim(coalesce(study_goal,'')),180),duration,now()+make_interval(mins=>duration))
  returning * into new_session;
  return new_session;
end; $$;
grant execute on function public.start_study_group_session(uuid,text,text,integer) to authenticated;

-- Return only display names to members of the requested group; never expose phone numbers.
create or replace function public.get_study_group_member_names(target_group uuid)
returns table(user_id uuid, display_name text)
language plpgsql stable security definer set search_path=public
as $$
begin
  if auth.uid() is null or not public.is_khotti_active_user() or not public.is_study_group_member(target_group) then raise exception 'غير مصرح'; end if;
  return query
    select p.id, coalesce(nullif(p.name,''),'طالب')
    from public.study_group_members gm
    join public.profiles p on p.id=gm.user_id
    where gm.group_id=target_group;
end; $$;
grant execute on function public.get_study_group_member_names(uuid) to authenticated;
