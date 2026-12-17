-- Server-authoritative 7-day trial and subscription entitlement foundation.
-- Trial begins only when an approved account first enters the app.
-- Payment provider callbacks must update this table from a trusted server function only.

create table if not exists public.khotti_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_status text not null default 'none'
    check (access_status in ('none','trialing','active','past_due','canceled','expired')),
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  plan_interval text
    check (plan_interval is null or plan_interval in ('monthly','yearly')),
  payment_provider text
    check (payment_provider is null or payment_provider in ('paymob','fawry','manual')),
  provider_customer_id text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint khotti_trial_dates_valid check (
    trial_ends_at is null or trial_started_at is not null
  ),
  constraint khotti_active_period_valid check (
    access_status <> 'active'
    or current_period_end is not null
  )
);

create unique index if not exists khotti_entitlements_provider_subscription_uidx
  on public.khotti_entitlements(payment_provider, provider_subscription_id)
  where provider_subscription_id is not null;

create index if not exists khotti_entitlements_status_end_idx
  on public.khotti_entitlements(access_status, current_period_end);

alter table public.khotti_entitlements enable row level security;

drop policy if exists "users read own khotti entitlement" on public.khotti_entitlements;
create policy "users read own khotti entitlement"
  on public.khotti_entitlements
  for select to authenticated
  using (user_id = auth.uid() or public.is_khotti_admin());

revoke insert, update, delete on public.khotti_entitlements from anon, authenticated;
grant select on public.khotti_entitlements to authenticated;

create or replace function public.start_khotti_trial()
returns table (
  access_status text,
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  plan_interval text,
  current_period_end timestamptz,
  cancel_at_period_end boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  profile_status text;
  admin_user boolean := false;
begin
  if current_user_id is null then
    raise exception 'يجب تسجيل الدخول أولًا';
  end if;

  select exists(
    select 1 from public.admins a where a.id = current_user_id
  ) into admin_user;

  if not admin_user then
    select p.status into profile_status
    from public.profiles p
    where p.id = current_user_id;

    if profile_status is distinct from 'approved' then
      raise exception 'الحساب غير مفعّل بعد';
    end if;
  end if;

  if admin_user then
    return query select
      'active'::text, null::timestamptz, null::timestamptz,
      null::text, null::timestamptz, false;
    return;
  end if;

  insert into public.khotti_entitlements(user_id, access_status, trial_started_at, trial_ends_at)
  values(current_user_id, 'trialing', now(), now() + interval '7 days')
  on conflict (user_id) do nothing;

  update public.khotti_entitlements e
  set access_status = case
        when e.access_status = 'trialing' and e.trial_ends_at <= now() then 'expired'
        when e.access_status = 'active' and e.current_period_end <= now() then 'expired'
        else e.access_status
      end,
      updated_at = now()
  where e.user_id = current_user_id;

  return query
  select e.access_status, e.trial_started_at, e.trial_ends_at,
         e.plan_interval, e.current_period_end, e.cancel_at_period_end
  from public.khotti_entitlements e
  where e.user_id = current_user_id;
end;
$$;

revoke all on function public.start_khotti_trial() from public, anon;
grant execute on function public.start_khotti_trial() to authenticated;

comment on table public.khotti_entitlements is
  'Server-authoritative trial and paid subscription state. Client users cannot write entitlement records.';
comment on function public.start_khotti_trial() is
  'Starts a single 7-day trial on first approved-account entry; never restarts an existing trial.';
