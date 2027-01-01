# API v1

Base path: `/api/v1`. JSON success responses use `{data}`; failures use `{error:{code,message,issues?}}`.

| Method | Path | Access |
|---|---|---|
| GET | `/health` | public; reports API version, D1 connectivity, and `storage.fileAttachments` |
| POST | `/auth/register` | public, rate limited; always user role |
| POST | `/auth/login` | public, rate limited; returns opaque bearer token |
| GET | `/auth/me` | signed in |
| POST | `/auth/logout` | signed in; revokes current session |
| PATCH | `/auth/password` | signed in; verifies current password, updates hash, revokes other sessions |
| GET, POST | `/reports` | owner; admin list can see all |
| GET, PATCH, DELETE | `/reports/:id` | owner; draft edits/deletes only |
| POST | `/reports/:id/submit` | owner, draft only |
| POST | `/reports/:id/resubmit` | owner, rejected reports return to draft for correction |
| POST | `/reports/:id/review` | admin, submitted only; decision reviewed/rejected |
| POST | `/reports/:id/comments` | owner or admin |
| POST | `/reports/:id/attachments` | owner, draft only, multipart field `file` |
| GET, DELETE | `/attachments/:id` | authorized owner; delete draft attachments only |
| GET | `/admin/users` | admin |
| POST | `/admin/bootstrap` | initial provisioning key in `X-Bootstrap-Key`; only succeeds before the first admin exists |
| POST, GET | `/counselor/links` | student requests an advisor link by 10-character `advisorCode`; advisors may invite a student by email; either side lists links |
| PATCH | `/counselor/links/:id` | the recipient accepts/rejects a pending request |
| POST, GET | `/counselor/links/:id/tasks` | advisor creates; both read |
| PATCH | `/counselor/tasks/:id` | linked student marks done/skipped |
| GET | `/counselor/links/:id/study-plan` | linked advisor or student; returns weekly cells with recorded study seconds |
| POST | `/counselor/links/:id/study-sessions` | linked student starts a timer for an unlocked study-plan task |
| GET | `/counselor/links/:id/study-sessions/active` | linked student recovers the latest active/paused timer; active timers are safely paused on recovery |
| PATCH | `/counselor/study-sessions/:id` | owning linked student saves elapsed seconds and pauses, resumes, completes, or stops a timer |
| POST, GET | `/counselor/links/:id/reports/:kind` | student submits morning/final; both sides list |
| PATCH | `/counselor/reports/:id/review` | linked advisor accepts/rejects with note |
| POST, GET | `/counselor/links/:id/exams` | advisor assigns timed exam; linked parties list |
| GET | `/counselor/exams/:id` | linked parties; student payload omits answer keys |
| POST | `/counselor/exams/:id/start`, `/submit` | linked student; server deadline enforced |
| PATCH | `/counselor/exams/:id/grade` | linked advisor grades and notifies student |
| GET, PATCH | `/notifications`, `/notifications/:id/read` | signed-in recipient |
| GET, POST | `/chat/conversations` | signed-in; new members must share an active counselor link |
| POST | `/chat/conversations/:id/members` | conversation owner/admin |
| GET, POST | `/chat/conversations/:id/messages` | conversation member; `after` supports polling, context refs supported |
| POST | `/chat/conversations/:id/files` | conversation member; multipart `file`, private R2 |
| GET | `/chat/files/:id` | conversation member |
| PATCH, DELETE | `/chat/messages/:id` | message sender |
| GET | `/clubs/live`, `/clubs/history` | signed in; active and archived club session summaries |
| POST | `/clubs/create` | signed-in advisor |
| GET | `/clubs/:roomId/chat`, POST | active room participant; `after` is an increasing message ID |
| GET | `/clubs/:roomId/reactions`, POST | active room participant; five allow-listed emoji; events expire after 30 seconds |
| GET | `/clubs/:roomId/image`, PUT | signed-in read; room host uploads JPEG/PNG/WebP cover up to 5 MiB |
| POST, GET | `/clubs/:roomId/recordings` | room host requests; active participants read and must consent |
| POST | `/clubs/:roomId/recordings/:sessionId/consent` | participant accepts or declines; recording starts only after every participant accepts |
| POST | `/clubs/:roomId/recordings/:sessionId/end` | room host ends or cancels local recording |

Pagination uses `page` (1-based) and `limit` (max 50). No API endpoint exposes raw R2 keys.

R2 is optional. When the `FILES` binding is absent, report/chat text operations continue to work and file upload/download/delete and club-cover operations return HTTP 503 with `{error:{code:"FILE_STORAGE_UNAVAILABLE",message:"فضای ذخیره‌سازی آنلاین فایل‌ها هنوز فعال نشده است."}}`. Attachment metadata is not created or deleted in this state; deleting a report or chat message that still references attachments is also rejected with this response. Production intentionally has no R2 binding until a production bucket is provisioned.

Club audio recording is never uploaded to the Worker: the host browser records a separate audio clip for each consenting participant and stores the resulting blobs plus searchable metadata in its local Dexie database. Chat, consent, and room history are stored in D1. WebRTC remains a peer-to-peer mesh; changing application sections keeps the active room mounted, but closing the tab/browser ends that local session.

`GET /health` runs a read-only `SELECT 1` against D1. It returns HTTP 200 with `ok: true` and `database.connected: true` when D1 responds, or HTTP 503 with both values false when it does not. It does not expose database IDs or connection details.

Counselor report bodies are versionable JSON payloads; the API records status and review history fields. Final daily report submission is accepted only for the current Tehran calendar date, from 20:00 through 22:59 Tehran time. The chat transport currently uses REST polling rather than a WebSocket; clients can poll using the most recent message timestamp.

Study sessions are linked to an unlocked `counselor_plan_cells` task. The Worker stores cumulative focus seconds per session and updates `actual_study_seconds` on that plan cell; final report payloads can include per-task and daily totals. Pomodoro breaks are not counted as study time. Migration `0010_study_sessions.sql` adds this data without removing existing plan records.

Study-room background images stay on the selected device in IndexedDB and are not uploaded. Focus time is saved to D1 for online counselor links; local-only plans keep timer sessions in the device's IndexedDB.

Each synchronized profile receives a persistent, unique 10-character `communityCode` containing six ASCII digits and four English letters, returned by `/auth/me`. Student-submitted codes accept Persian, Arabic-Indic, or ASCII digits and case-insensitive English letters. New link requests remain pending until the recipient accepts them.
