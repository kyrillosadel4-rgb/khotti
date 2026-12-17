-- Harden manual payment request eligibility and prevent duplicate pending requests.
-- Approval is refused if the target profile is missing, rejected, or suspended.

create unique index if not exists khotti_payment_requests_one_pending_per_user_uidx
  on public.khotti_payment_requests(user_id)
  where status = 'pending';

create or replace function public.khotti_submit_payment_request(
  p_payment_method text,
  p_plan_interval text,
  p_transfer_reference text default null
) returns uuid
language plpgsql
security definer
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

  select status into profile_status
  from public.profiles
  where id = uid;

  if profile_status is distinct from 'pending'
     and profile_status is distinct from 'approved'
     and not public.is_khotti_admin() then
    raise exception 'الحساب غير مؤهل لإرسال طلب دفع';
  end if;

  if p_payment_method not in ('vodafone_cash','instapay') then
    raise exception 'وسيلة الدفع غير صحيحة';
  end if;
  if p_plan_interval not in ('monthly','yearly') then
    raise exception 'مدة الاشتراك غير صحيحة';
  end if;

  select * into settings from public.khotti_payment_settings where id = true;
  if settings.receiver_phone is null then
    raise exception 'لم يتم إعداد رقم الاستلام بعد';
  end if;

  price := case when p_plan_interval = 'monthly'
    then settings.monthly_price_egp else settings.yearly_price_egp end;
  if price is null or price <= 0 then
    raise exception 'سعر الاشتراك غير متاح حاليًا';
  end if;

  insert into public.khotti_payment_requests(
    user_id,payment_method,plan_interval,amount_egp,transfer_reference
  )
  values (
    uid,p_payment_method,p_plan_interval,price,
    nullif(left(trim(coalesce(p_transfer_reference,'')),100),'')
  )
  returning id into request_id;

  return request_id;
exception
  when unique_violation then
    raise exception 'لديك طلب دفع قيد المراجعة بالفعل';
end;
$$;

create or replace function public.khotti_review_payment_request(
  p_request_id uuid,
  p_approve boolean,
  p_admin_note text default null
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  req public.khotti_payment_requests%rowtype;
  profile_status text;
  starts_at timestamptz := now();
  existing_period_end timestamptz;
  ends_at timestamptz;
begin
  if auth.uid() is null or not public.is_khotti_admin() then
    raise exception 'غير مصرح';
  end if;

  select * into req
  from public.khotti_payment_requests
  where id = p_request_id
  for update;

  if not found then raise exception 'طلب الدفع غير موجود'; end if;
  if req.status <> 'pending' then
    raise exception 'تمت مراجعة هذا الطلب بالفعل';
  end if;

  if p_approve then
    select status into profile_status
    from public.profiles
    where id = req.user_id
    for update;

    if profile_status is distinct from 'pending'
       and profile_status is distinct from 'approved' then
      raise exception 'لا يمكن تفعيل اشتراك حساب مرفوض أو موقوف أو غير موجود';
    end if;
  end if;

  update public.khotti_payment_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      admin_note = left(coalesce(p_admin_note,''),500),
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_request_id;

  if p_approve then
    select current_period_end into existing_period_end
    from public.khotti_entitlements
    where user_id = req.user_id
    for update;

    starts_at := greatest(now(), coalesce(existing_period_end, now()));
    ends_at := starts_at + case
      when req.plan_interval = 'monthly' then interval '1 month'
      else interval '1 year'
    end;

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

revoke all on function public.khotti_submit_payment_request(text,text,text) from public, anon;
grant execute on function public.khotti_submit_payment_request(text,text,text) to authenticated;

revoke all on function public.khotti_review_payment_request(uuid,boolean,text) from public, anon;
grant execute on function public.khotti_review_payment_request(uuid,boolean,text) to authenticated;
