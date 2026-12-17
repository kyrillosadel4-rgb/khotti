-- The signup trigger only uses schema-qualified objects and built-ins.
-- Clear search_path to prevent object-shadowing in SECURITY DEFINER context.
alter function public.khotti_initialize_signup_trial() set search_path = '';
