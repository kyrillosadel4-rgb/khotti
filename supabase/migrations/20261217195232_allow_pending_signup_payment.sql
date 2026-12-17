-- Allow newly registered pending profiles to submit payment requests before admin account approval.
-- Suspended and rejected profiles remain blocked; entitlement activation still requires admin review.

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
  if profile_status not in ('pending','approved') and not public.is_khotti_admin() then
    raise exception 'الحساب غير مؤهل لإرسال طلب دفع';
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

revoke all on function public.khotti_submit_payment_request(text,text,text) from public, anon;
grant execute on function public.khotti_submit_payment_request(text,text,text) to authenticated;
