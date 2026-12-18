# Manual Cloudflare deployment (not executed)

1. Create a D1 database and private R2 bucket in the intended account; note their identifiers.
2. Replace the placeholder D1 `database_id` in `wrangler.jsonc`; set the production bucket name. Keep local preview names separate.
3. Configure exact production `APP_ORIGINS`, `SESSION_TTL_DAYS`, upload and quota variables for the Worker environment.
4. Add `BOOTSTRAP_ADMIN_KEY` using Wrangler secret management. Do not put secrets in `wrangler.jsonc`, Git, or frontend variables.
5. Apply migrations to the selected remote D1 and deploy the Worker only after verifying the selected Wrangler environment and database. These remote commands are intentionally omitted from local setup.
6. Bootstrap an admin over HTTPS, then remove/rotate the bootstrap secret. Configure the frontend's `VITE_API_BASE_URL` to the Worker URL and rebuild the static site.
7. Test CORS from the actual frontend origin, registration/login, report ownership, private file access and review permissions.

Cloudflare plan limits, payment requirements, region, account identifiers, DNS and production origin are account-specific and must be checked in the Cloudflare dashboard before creating resources. GitHub Pages and a `workers.dev` hostname are cross-site; third-party cookie behavior is not assumed by this bearer-token design.

## PowerShell checklist (run only after Cloudflare account decisions)

Local setup and verification:

```powershell
cd E:\inkora\backend
npm ci
npm run typecheck
npm test
npm run db:migrate
npm run dev
```

Wrangler login and resource discovery should be separate manual actions, never embedded in automation:

```powershell
npx wrangler whoami
npx wrangler d1 list
npx wrangler r2 bucket list
```

After values are obtained from the dashboard/account, create resources explicitly only when the user approves deployment:

```powershell
npx wrangler d1 create <INKORA_PRODUCTION_D1_NAME>
npx wrangler r2 bucket create <INKORA_PRODUCTION_R2_BUCKET>
npx wrangler secret put BOOTSTRAP_ADMIN_KEY
```

Do not replace placeholders or run remote migration/deploy until `D1 Database ID`, production bucket name, Worker name, API domain and exact frontend origin are known. The verified local commands are:

```powershell
npx wrangler d1 migrations apply DB --local
npx wrangler deploy --dry-run
npx wrangler dev --local --port 8787
```
