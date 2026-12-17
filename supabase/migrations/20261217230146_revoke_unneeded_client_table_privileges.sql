-- Remove unnecessary schema-management table privileges from client roles.
revoke trigger, references on table public.profiles from authenticated;
revoke trigger, references on table public.khotti_user_app_state from authenticated;
revoke trigger, references on table public.admins from authenticated;
revoke all on table public.profiles from anon;
revoke all on table public.khotti_user_app_state from anon;
revoke all on table public.admins from anon;
