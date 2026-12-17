-- Keep user-owned profile photo updates working after profile-column hardening.
grant update(photo) on table public.profiles to authenticated;
