-- Manual payment requests for Vodafone Cash and InstaPay.
-- The destination is configured by an administrator; clients cannot activate themselves.

create table if not exists public.khotti_payment_settings (
  id boolean primary key default true check (id = true),
  receiver_phone text,
  monthly_price_egp numeric(10,2),
  yearly_price_egp numeric(10,2),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

insert into public.khotti_payment_settings(id) values (true)
on conflict (id) do nothing;

-- Initial public payment destination requested for both supported transfer methods.
update public.khotti_payment_settings
set receiver_phone = '01055266435', updated_at = now()
where id = true and receiver_phone is null;

create table if not exists public.khotti_payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_method text not null check (payment_method in ('vodafone_cash','instapay')),
  plan_interval text not null check (plan_interval in ('monthly','yearly')),
  amount_egp numeric(10,2) not null check (amount_egp > 0),
  transfer_reference text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists khotti_payment_requests_user_created_idx
  on public.khotti_payment_requests(user_id, created_at desc);
create index if not exists khotti_payment_requests_status_created_idx
  on public.khotti_payment_requests(status, created_at desc);

alter table public.khotti_payment_settings enable row level security;
alter table public.khotti_payment_requests enable row level security;

drop policy if exists "authenticated read payment destination" on public.khotti_payment_settings;
create policy "authenticated read payment destination"
  on public.khotti_payment_settings for select to authenticated using (true);

drop policy if exists "users read own payment requests or admins read all" on public.khotti_payment_requests;
create policy "users read own payment requests or admins read all"
  on public.khotti_payment_requests for select to authenticated
  using (user_id = auth.uid() or public.is_khotti_admin());

revoke insert, update, delete on public.khotti_payment_settings from anon, authenticated;
revoke insert, update, delete on public.khotti_payment_requests from anon, authenticated;
grant select on public.khotti_payment_settings, public.khotti_payment_requests to authenticated;

create or replace function public.khotti_set_payment_settings(
  p_receiver_phone text,
  p_monthly_price_egp numeric,
  p_yearly_price_egp numeric
) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.is_khotti_admin() then
    raise exception 'غير مصرح';
  end if;
  if p_receiver_phone !~ '^01[0-9]{9}$' then
    raise exception 'رقم الاستلام يجب أن يكون رقم موبايل مصريًا من 11 رقمًا';
  end if;
  if p_monthly_price_egp is null or p_monthly_price_egp <= 0
     or p_yearly_price_egp is null or p_yearly_price_egp <= 0 then
    raise exception 'حدد سعرًا صحيحًا للاشتراكين';
  end if;
  insert into public.khotti_payment_settings(id, receiver_phone, monthly_price_egp, yearly_price_egp, updated_at, updated_by)
  values (true, p_receiver_phone, p_monthly_price_egp, p_yearly_price_egp, now(), auth.uid())
  on conflict (id) do update set
    receiver_phone = excluded.receiver_phone,
    monthly_price_egp = excluded.monthly_price_egp,
    yearly_price_egp = excluded.yearly_price_egp,
    updated_at = now(),
    updated_by = auth.uid();
end;
$$;

create or replace function public.khotti_submit_payment_request(
  p_payment_method text,
  p_plan_interval text,
  p_transfer_reference text default null
) returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  settings public.khotti_payment_settings%rowtype;
  price numeric(10,2);
  request_id uuid;
  profile_status text;
begin
  if uid is null then raise exception 'سجل الدخول أولًا'; end if;
  select status into profile_status from public.profiles where id = uid;
  if profile_status is distinct from 'approved' and not public.is_khotti_admin() then
    raise exception 'الحساب غير مفعّل';
  end if;
  if p_payment_method not in ('vodafone_cash','instapay') then
    raise exception 'وسيلة الدفع غير صحيحة';
  end if;
  if p_plan_interval not in ('monthly','yearly') then
    raise exception 'مدة الاشتراك غير صحيحة';
  end if;
  select * into settings from public.khotti_payment_settings where id = true;
  if settings.receiver_phone is null then raise exception 'لم يتم إعداد رقم الاستلام بعد'; end if;
  price := case when p_plan_interval = 'monthly' then settings.monthly_price_egp else settings.yearly_price_egp end;
  if price is null or price <= 0 then raise exception 'سعر الاشتراك غير متاح حاليًا'; end if;
  if exists(select 1 from public.khotti_payment_requests where user_id = uid and status = 'pending') then
    raise exception 'لديك طلب دفع قيد المراجعة بالفعل';
  end if;
  insert into public.khotti_payment_requests(user_id,payment_method,plan_interval,amount_egp,transfer_reference)
  values(uid,p_payment_method,p_plan_interval,price,nullif(left(trim(coalesce(p_transfer_reference,'')),100),'')) returning id into request_id;
  return request_id;
end;
$$;

create or replace function public.khotti_review_payment_request(
  p_request_id uuid,
  p_approve boolean,
  p_admin_note text default null
) returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  req public.khotti_payment_requests%rowtype;
  starts_at timestamptz := now();
  ends_at timestamptz;
begin
  if auth.uid() is null or not public.is_khotti_admin() then
    raise exception 'غير مصرح';
  end if;
  select * into req from public.khotti_payment_requests where id = p_request_id for update;
  if not found then raise exception 'طلب الدفع غير موجود'; end if;
  if req.status <> 'pending' then raise exception 'تمت مراجعة هذا الطلب بالفعل'; end if;

  update public.khotti_payment_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      admin_note = left(coalesce(p_admin_note,''),500),
      reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_request_id;

  if p_approve then
    ends_at := starts_at + case when req.plan_interval = 'monthly' then interval '1 month' else interval '1 year' end;
    insert into public.khotti_entitlements(
      user_id, access_status, plan_interval, payment_provider,
      current_period_start, current_period_end, cancel_at_period_end, updated_at
    ) values (
      req.user_id, 'active', req.plan_interval, 'manual',
      starts_at, ends_at, false, now()
    )
    on conflict (user_id) do update set
      access_status = 'active',
      plan_interval = excluded.plan_interval,
      payment_provider = 'manual',
      current_period_start = excluded.current_period_start,
      current_period_end = excluded.current_period_end,
      cancel_at_period_end = false,
      updated_at = now();
  end if;
end;
$$;

revoke all on function public.khotti_set_payment_settings(text,numeric,numeric) from public, anon;
revoke all on function public.khotti_submit_payment_request(text,text,text) from public, anon;
revoke all on function public.khotti_review_payment_request(uuid,boolean,text) from public, anon;
grant execute on function public.khotti_set_payment_settings(text,numeric,numeric) to authenticated;
grant execute on function public.khotti_submit_payment_request(text,text,text) to authenticated;
grant execute on function public.khotti_review_payment_request(uuid,boolean,text) to authenticated;

comment on table public.khotti_payment_requests is
  'Manual Vodafone Cash/InstaPay requests. A trusted administrator must verify cleared funds before approval.';
