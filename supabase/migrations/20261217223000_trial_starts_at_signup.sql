-- Start the seven-day trial at account creation, not at first approved login.
-- Access remains gated by profiles.status = 'approved'.
create or replace function public.khotti_initialize_signup_trial()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.khotti_entitlements (
    user_id,
    access_status,
    trial_started_at,
    trial_ends_at
  )
  values (
    new.id,
    'trialing',
    coalesce(new.created_at, now()),
    coalesce(new.created_at, now()) + interval '7 days'
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.khotti_initialize_signup_trial() from public, anon, authenticated;

drop trigger if exists khotti_initialize_signup_trial on auth.users;
create trigger khotti_initialize_signup_trial
after insert on auth.users
for each row
execute function public.khotti_initialize_signup_trial();
