# INKORA Supabase Auth setup

This application uses Supabase Auth for credentials and sessions. Cloudflare Workers verifies Supabase access tokens and keeps application authorization, community roles, and profile data in D1. No service-role key or private Supabase secret belongs in the browser or Worker variables.

## Required values

Create a Supabase project and configure these public values:

| Variable | Where | Example |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Frontend `.env.local` and GitHub repository variable | `https://your-project.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend `.env.local` and GitHub repository variable | `sb_publishable_...` |
| `SUPABASE_URL` | `backend/.dev.vars` and Cloudflare Worker production variable | `https://your-project.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | `backend/.dev.vars` and Cloudflare Worker production variable | `sb_publishable_...` |
| `VITE_API_BASE_URL` | Frontend `.env.local` and GitHub repository variable | `https://inkora-api-production.<account>.workers.dev/api/v1` |

Use the project URL and **publishable** key from Supabase's project API settings. They are intended to be public configuration values. Do not use a `service_role` or secret key in any `VITE_*` setting, source file, GitHub repository variable, or Worker variable.

Copy `.env.example` to `.env.local`, then fill in all three frontend values. Copy `backend/.dev.vars.example` to `backend/.dev.vars` and fill in the two Worker values for local development. Both local files are ignored by Git.

For GitHub Pages builds, add repository variables named `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY` in **Settings → Secrets and variables → Actions → Variables**. The project URL and publishable key are public, so they do not need to be Secrets.

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as Worker variables for both the local development setup and the `production` environment. Do this through the Cloudflare dashboard or Wrangler variable configuration; do not put real values in `wrangler.jsonc`. The Worker needs no service-role key.

## Supabase Auth dashboard

1. In **Authentication → Settings → General**, turn off **Allow new users to sign up**. Provision accounts through the trusted Supabase dashboard/admin workflow instead. This application intentionally has no public sign-up UI or Worker signup endpoint.
2. In **Authentication → URL Configuration**, set the Site URL to the deployed Pages URL:
   `https://alibabaeeamin50-tech.github.io/inkora/`
3. Add that URL and the following local URL to the Redirect URLs allow-list:
   - `https://alibabaeeamin50-tech.github.io/inkora/`
   - `http://localhost:5173/inkora/`
4. Configure and verify the email provider and password-reset email template. The recovery link must return to the supplied redirect URL. Supabase sends the recovery session to the app; the app then calls the official SDK's `updateUser({ password })`.
5. Keep the Supabase project's signing/JWKS endpoint available to the Worker. Token verification is performed by `supabase.auth.getClaims(accessToken)`, not by decoding claims without signature verification.

## Application roles and account provisioning

There are two independent D1-controlled role fields:

- `users.role` is the authorization role (`user` or `admin`); only `admin` can access administrative API routes.
- `users.community_role` is the community role (`student` or `advisor`) used by the local community-room UI.

Supabase JWT metadata is not used to grant either role. New profile syncs always create a D1 `user` with `community_role='student'`. To provision an advisor, first create/confirm the user in Supabase Auth, then insert or update their D1 profile using that exact Supabase Auth UUID as `users.id`. Grant admin access only through the controlled D1 administration process and only when independently authorized.

Example D1 provisioning SQL (replace placeholders with the user UUID/email from the trusted admin workflow; do not include credentials):

```sql
INSERT INTO users (id, email, display_name, role, community_role)
VALUES ('<supabase-user-uuid>', '<email>', '<display-name>', 'user', 'advisor')
ON CONFLICT(id) DO UPDATE SET
  email = excluded.email,
  display_name = excluded.display_name,
  community_role = excluded.community_role,
  updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
```

Only the account-administration process should change `role` to `admin`; the example deliberately does not modify it on conflict. Account deactivation is also controlled in D1 (`is_active=0`) and blocks private API access even when Supabase issued a valid token.

On the first successful `/api/v1/auth/me` request, the Worker verifies the token's signature and checks issuer, audience, expiry, UUID subject, and email. It then synchronizes the basic profile to D1, keyed by `JWT sub`. Existing D1 `role`, `community_role`, and `is_active` are preserved by synchronization. A conflicting email returns a safe conflict instead of changing another user's profile.

## Migration and existing local data

`backend/migrations/0004_supabase_auth.sql` adds the D1-controlled community role and drops the old D1 `password_hash` column. It intentionally retains the `sessions` table and all business tables. The migration is forward-only; do not edit the earlier migrations.

The browser IndexedDB upgrade removes only cached local password hashes/salts and the old local-account session pointer; it keeps community profiles, contacts, consultation links, chat, library, study plans, and other local records. The old local-only login is no longer an authentication path.

Before migrating any environment containing real users, reconcile each account with a Supabase Auth UUID and decide how related rows keyed by old user IDs will be mapped. Do not assume email matching alone is sufficient to move foreign-keyed application data. Back up the database and verify the identity/data mapping before running the migration. The migration has only been exercised against local test D1 here; no remote migration or production data operation was performed.

Apply migrations only in local development while validating:

```powershell
Set-Location backend
npm run db:migrate
```

Never run Wrangler with a remote D1 migration flag as part of this setup without a separately approved migration plan.

## Local verification flow

1. Configure `.env.local` and `backend/.dev.vars` with the public project URL/key and the local Worker API URL.
2. Start the Worker with `cd backend; npm run dev`, then start Vite with `npm run dev`.
3. Ensure local D1 has migrations `0001` through `0004`.
4. Provision a test user in the Supabase dashboard, then use the sign-in form. Check that the first successful profile request creates a D1 `user` row with the matching UUID.
5. Test sign-out, session restoration after refresh, password recovery, inactive-account rejection, and the admin-only routes.
6. For email recovery on local Vite, ensure the Supabase redirect allow-list includes `http://localhost:5173/inkora/`.

The backend tests use locally generated signing keys and an in-memory JWKS fetch stub; they do not contact a real Supabase project. No production request, migration, secret change, or deployment is part of these instructions.
