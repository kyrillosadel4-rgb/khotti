# Security Policy

## Supported version

Security fixes are made against the latest version on the default branch.

## Reporting a vulnerability

Please do not publish exploitable details in a public issue or discussion.
Use GitHub's private vulnerability reporting / Security Advisories for this
repository when available. Include the affected component, impact, and a
minimal reproducible description. Do not include real user data, passwords,
API keys, access tokens, or other secrets.

## Security expectations

- Never place Supabase secret/service-role keys, database passwords, Gemini API
  keys, signing keystores, or signing passwords in client code or Git.
- Public/mobile clients may contain only publishable Supabase keys. All
  authorization must be enforced by Supabase Auth, RLS, and server-side checks.
- Report suspected account takeover, privilege escalation, or cross-account
  data access privately.
