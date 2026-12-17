-- Prevent public client roles from using TRUNCATE, which bypasses row-level security.
REVOKE TRUNCATE ON TABLE
  public.admins,
  public.profiles,
  public.khotti_entitlements,
  public.khotti_payment_settings,
  public.khotti_payment_requests
FROM anon, authenticated;

-- The admin membership table is read-only to app clients.
REVOKE INSERT, UPDATE, DELETE, REFERENCES, TRIGGER
  ON TABLE public.admins FROM anon, authenticated;

-- Profile creation remains available for signup; profile deletion is not exposed.
REVOKE UPDATE, DELETE ON TABLE public.profiles FROM anon;
REVOKE DELETE ON TABLE public.profiles FROM authenticated;
