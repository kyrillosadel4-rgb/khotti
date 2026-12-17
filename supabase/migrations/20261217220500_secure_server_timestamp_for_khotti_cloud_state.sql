-- Make cloud snapshot ordering depend on a server-generated timestamp.
create or replace function public.set_khotti_user_app_state_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_khotti_user_app_state_updated_at on public.khotti_user_app_state;
create trigger trg_khotti_user_app_state_updated_at
before update on public.khotti_user_app_state
for each row execute function public.set_khotti_user_app_state_updated_at();

revoke all on function public.set_khotti_user_app_state_updated_at() from public, anon, authenticated;
