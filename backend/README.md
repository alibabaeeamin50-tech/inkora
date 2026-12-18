# INKORA API

Cloudflare Worker API (Hono, D1, R2). Local development never contacts or deploys to Cloudflare remote resources.

## Local setup (PowerShell)

```powershell
cd backend
npm ci
npm run db:migrate
npm run dev
```

Set a local-only bootstrap key in `backend/.dev.vars` (copy `.dev.vars.example`) then create the first administrator with `POST /api/v1/admin/bootstrap` and the `X-Bootstrap-Key` header. Registration only creates `user` role accounts. Never commit `.dev.vars`.

Run `npm test` and `npm run typecheck`. Wrangler provides local D1/R2 emulation. API paths are under `/api/v1`; local Vite origin defaults to port 5173. For frontend development set `VITE_API_BASE_URL=http://127.0.0.1:8787/api/v1` in an ignored local env file.

## Authentication and cross-site limitation

Authentication returns an opaque bearer token; only its SHA-256 digest is stored in D1. Passwords use PBKDF2-SHA-256 (310,000 iterations) with per-account salts. Bearer credentials are not ambient cookies, so cookie CSRF does not apply; frontend requests must use `Authorization`. Keep tokens in memory where possible. If persistent browser login is required, serve the frontend and API on the same site and use secure HttpOnly cookies with CSRF protection. GitHub Pages and a separate `workers.dev` host can be treated as third-party contexts by browsers; this project does not claim that cross-site cookie sessions work.

## API overview

- `GET /health`
- `POST /auth/register`, `/auth/login`, `/auth/logout`, `GET /auth/me`, `PATCH /auth/password`
- `GET/POST /reports`, `GET/PATCH /reports/:id`, `POST /reports/:id/submit`, `/review`, `/comments`
- `POST /reports/:id/attachments`, `GET/DELETE /attachments/:id`
- `GET /admin/users`; protected bootstrap endpoint for first admin

All report reads enforce ownership server-side; admin review is role guarded. R2 objects are private and accessed through authorized API routes.
