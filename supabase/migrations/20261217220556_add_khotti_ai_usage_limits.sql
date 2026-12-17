-- Per-account server-side limits for Gemini-backed Khotti AI requests.
create table if not exists public.khotti_ai_usage (
  user_id uuid primary key references auth.users(id) on delete cascade,
  minute_window timestamptz not null,
  minute_count integer not null default 0 check (minute_count >= 0),
  day_window date not null,
  day_count integer not null default 0 check (day_count >= 0),
  updated_at timestamptz not null default now()
);

alter table public.khotti_ai_usage enable row level security;
revoke all on public.khotti_ai_usage from public, anon, authenticated;

create or replace function public.consume_khotti_ai_quota()
returns table (
  allowed boolean,
  retry_after_seconds integer,
  remaining_today integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := clock_timestamp();
  v_minute timestamptz;
  v_day date;
  v_minute_limit integer := 8;
  v_day_limit integer := 120;
  v_is_admin boolean := false;
  v_row public.khotti_ai_usage%rowtype;
  v_retry integer := 0;
begin
  if v_uid is null then
    raise exception 'يجب تسجيل الدخول أولًا';
  end if;

  v_minute := date_trunc('minute', v_now);
  v_day := (v_now at time zone 'UTC')::date;

  select exists(
    select 1 from public.admins a where a.id = v_uid
  ) into v_is_admin;

  if v_is_admin then
    v_minute_limit := 30;
    v_day_limit := 1000;
  end if;

  insert into public.khotti_ai_usage(user_id, minute_window, minute_count, day_window, day_count)
  values (v_uid, v_minute, 0, v_day, 0)
  on conflict (user_id) do nothing;

  select * into v_row
  from public.khotti_ai_usage
  where user_id = v_uid
  for update;

  if v_row.minute_window < v_minute then
    v_row.minute_window := v_minute;
    v_row.minute_count := 0;
  end if;
  if v_row.day_window < v_day then
    v_row.day_window := v_day;
    v_row.day_count := 0;
  end if;

  if v_row.day_count >= v_day_limit or v_row.minute_count >= v_minute_limit then
    if v_row.day_count >= v_day_limit then
      v_retry := greatest(1, ceil(extract(epoch from (((v_day + 1)::timestamp at time zone 'UTC') - v_now)))::integer);
    else
      v_retry := greatest(1, ceil(extract(epoch from ((v_minute + interval '1 minute') - v_now)))::integer);
    end if;

    update public.khotti_ai_usage
    set minute_window = v_row.minute_window,
        minute_count = v_row.minute_count,
        day_window = v_row.day_window,
        day_count = v_row.day_count,
        updated_at = v_now
    where user_id = v_uid;

    return query select false, v_retry, greatest(0, v_day_limit - v_row.day_count);
    return;
  end if;

  update public.khotti_ai_usage
  set minute_window = v_row.minute_window,
      minute_count = v_row.minute_count + 1,
      day_window = v_row.day_window,
      day_count = v_row.day_count + 1,
      updated_at = v_now
  where user_id = v_uid;

  return query select true, 0, greatest(0, v_day_limit - v_row.day_count - 1);
end;
$$;

revoke all on function public.consume_khotti_ai_quota() from public, anon;
grant execute on function public.consume_khotti_ai_quota() to authenticated;
