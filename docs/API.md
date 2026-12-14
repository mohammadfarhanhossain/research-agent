# API

All endpoints are Next.js Route Handlers under `apps/web/app/api/`. Zod-validated input, typed responses, session-aware authorization on every handler.

## Conventions
- Auth: Better Auth session cookie; every handler checks organization/project membership.
- Errors: consistent `{ error: { code, message } }` envelope; 4xx for client, 5xx logged to Sentry.
- Pagination: cursor-based for lists (papers, projects, events).
- Long operations (extraction, agent runs) return a job/run ID immediately — never block the request.

## Endpoint groups (built per milestone)

### Auth (M1)
- Better Auth built-in routes (`/api/auth/*`): sign-up, sign-in, session, organization management.

### Projects (M2)
- `GET/POST /api/projects` · `GET/PATCH/DELETE /api/projects/:id`
- `GET/POST /api/projects/:id/questions` · hypotheses · notes
- `GET /api/projects/:id/activity`

### Academic search (M3)
- `GET /api/academic/search?q=&provider=` — normalized results, provider attribution, no fabricated metadata
- `GET /api/academic/work/:id` · `GET /api/academic/doi/:doi`

### Library & papers (M4)
- `POST /api/papers` (attach from search or DOI) · `POST /api/projects/:id/papers`
- `POST /api/papers/:id/pdf` (multipart upload → R2, extraction job queued)
- `GET /api/papers/:id` · extraction status at `GET /api/papers/:id/extraction`

### AI & agents (M5–M6)
- `POST /api/runs` — start an agent run (type: plan | discovery | analysis | synthesis | gaps | methodology | write | review)
- `GET /api/runs/:id` — status, events (SSE/polling)
- Approval endpoints (M7): `GET/POST /api/approvals`, `POST /api/approvals/:id/decision`

### Evidence (M8)
- `GET /api/evidence/search?q=&projectId=` — hybrid search, source-linked results
- `GET /api/evidence/:id` — immutable evidence record

### Manuscript (M9)
- `GET/POST /api/manuscripts` · `GET/PATCH /api/manuscripts/:id`
- `POST /api/manuscripts/:id/sections/:sid/citations`
- `GET /api/manuscripts/:id/versions` · `POST /api/manuscripts/:id/export?format=docx|latex`

### Review & usage (M10–M11)
- `POST /api/manuscripts/:id/review` · `GET /api/reviews/:id`
- `GET /api/usage` (token/cost records)

## Hard rules
- Never expose provider API keys or LLM credentials to the client.
- All file uploads go through server → R2 presigned/managed flow; direct client-to-R2 only via short-lived presigned URLs with scoped access.
- Cross-organization access returns 404 (not 403) to avoid existence leaks.
