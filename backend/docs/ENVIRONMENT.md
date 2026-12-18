# Environment

Wrangler bindings: `DB` (required D1), `FILES` (optional R2). The `local` Wrangler environment binds `FILES` to `inkora-private-local`; Production intentionally has no R2 binding while R2 is unavailable. Use the backend npm scripts to run local commands against the `local` environment. The Worker reports storage availability as `storage.fileAttachments` from `GET /api/v1/health`. Report and chat text APIs remain usable; file upload/download/delete operations return HTTP 503 with `FILE_STORAGE_UNAVAILABLE` and do not create or remove attachment metadata. Variables: `APP_ORIGINS` comma-separated exact origins, `SESSION_TTL_DAYS` 1–30, `MAX_UPLOAD_BYTES` (effective hard cap 25 MiB), `MAX_USER_FILES` (effective hard cap 500). Secret: `BOOTSTRAP_ADMIN_KEY` (never commit; configure as a local `.dev.vars` value or Cloudflare Worker secret).

Frontend optional variable: `VITE_API_BASE_URL`, for example `http://127.0.0.1:8787/api/v1`. It is public configuration, never a secret.

Root `.env.example` contains local and production examples. Copy it to `.env.local` for local Vite development. Set `VITE_API_BASE_URL` as a GitHub Repository Variable for Pages production builds.
