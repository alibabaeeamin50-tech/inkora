# D1 database

Apply versioned migrations from `migrations/`. Timestamps are UTC strings; session expiry is compared using SQLite `julianday`. Foreign keys cascade user/report-owned information. `rate_limit_attempts` stores a one-way digest of the client address as its bucket key and is periodically pruned by requests.

Core tables: users, sessions, reports, report_attachments, report_comments, activity_logs, and rate_limit_attempts. Communication tables cover counselor links/tasks/reports/exams, chat conversations/messages/files, reactions and pins. Study-plan tables cover weekly plans, columns, rows and task cells. Queries use prepared bindings. Never run local migrations against a production database name.
