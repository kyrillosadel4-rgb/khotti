-- Cloud backup for the signed-in user's complete Khotti planner state.
-- Applied to project brgxtciiizvcuawcveeu as migration 20261217214820.

create table if not exists public.khotti_user_app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  client_saved_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint khotti_user_app_state_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint khotti_user_app_state_payload_size check (octet_length(payload::text) <= 2000000)
);

alter table public.khotti_user_app_state enable row level security;

drop policy if exists "users read own khotti app state" on public.khotti_user_app_state;
create policy "users read own khotti app state"
on public.khotti_user_app_state for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "users insert own khotti app state" on public.khotti_user_app_state;
create policy "users insert own khotti app state"
on public.khotti_user_app_state for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "users update own khotti app state" on public.khotti_user_app_state;
create policy "users update own khotti app state"
on public.khotti_user_app_state for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

grant select, insert, update on public.khotti_user_app_state to authenticated;
revoke all on public.khotti_user_app_state from anon;
