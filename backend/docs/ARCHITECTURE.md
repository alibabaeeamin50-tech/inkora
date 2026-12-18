# Architecture

The Worker entry point is `src/index.ts`; Hono owns versioned HTTP routing. Request validation uses Zod. Authentication and administrator checks live in middleware; password/session primitives live in `shared/crypto.ts`. D1 is accessed with bound prepared statements. R2 keys are generated identifiers and objects are private by default. Local development uses Wrangler's local D1 and R2 emulation only.

The frontend stays a static Vite application. `src/services/api/client.ts` is an optional API transport: with no `VITE_API_BASE_URL`, existing local features are unaffected. Report data is not automatically migrated from browser IndexedDB; plan and run an explicit user-approved import before production adoption.
