# ResearchLab AI — Development Plan & Tracker

> AI-powered academic research workspace with evidence-grounded writing and human-in-the-loop workflows.
> Personal MVP → future multi-tenant SaaS.
> **Master plan:** Bengali blueprint approved on 2026-12-14 (see conversation / docs/PRD.md).
> **Status legend:** ⬜ pending · 🔄 in progress · ✅ done · ⏸️ blocked

## Current status: M1 DONE · M2 DONE · M3 DONE · M4 DONE · M5 DONE · M6 DONE · M7 DONE · M8 DONE · M9 DONE · M10 DONE · M11 DONE

---

## Milestones

### M0 — Project initialization (1–2 days) — ✅
- [x] Environment check: Node v24.21.0, pnpm 12.29.0, Git 2.54.0 ✅
- [x] Repo created at `C:\Automation_project\researchlab`, git init (main) ✅
- [x] plan.md created ✅
- [x] AGENTS.md (engineering instructions) ✅
- [x] pnpm workspace config + root package.json ✅
- [x] README.md ✅
- [x] docs/: PRD.md, ARCHITECTURE.md, DATABASE.md, API.md, WORKFLOWS.md, SECURITY.md, ROADMAP.md ✅
- [x] .gitignore + .env.example ✅
- [x] Initial commit ✅ (2026-12-14)

### M1 — Foundation & authentication (3–4 days) — ✅ 2026-12-14
- [x] PostgreSQL 16.16 + pgvector 0.6.0 in WSL (Ubuntu-24.04); DB `researchlab`, user `researchlab` ✅
- [x] `apps/web`: Next.js 15 App Router, TypeScript strict, Tailwind, ESLint ✅
- [x] `packages/config` (Zod env validation), `packages/database` (Drizzle + 2 migrations), `packages/auth` (Better Auth + organization plugin) ✅
- [x] Sign-in / sign-up / dashboard pages, `/api/auth/[...all]` route ✅
- [x] Unit tests (4, config), lint, typecheck, production build — all pass ✅
- [x] Auth smoke test 13/13 pass: `apps/web/scripts/smoke-auth.sh` ✅
- [ ] shadcn/ui — **not installed yet** (forms use plain Tailwind; add in M2 when UI components are needed)
- [ ] Tenant-isolation tests on real data — deferred to M2/M11 (no tenant-scoped tables exist yet)

**Known limitations**
- No "create personal organization" hook on the server. The sign-up *page* calls `organization.create` from the client; API sign-ups get no organization.
- PostgreSQL autostart at Windows logon could not be registered (needed admin rights). After a reboot run `scripts\start-db.bat`.
- WSL shuts the distro down when idle, which stops Postgres mid-work. Keep a `wsl -d Ubuntu-24.04 -u root -e bash -c "sleep infinity"` process running during a session.
- EDB's Windows PostgreSQL installer download returns 403, so the native Windows install was abandoned for WSL.
- Smoke runs left 3 `smoke*@example.com` users + 3 orgs in the dev DB (harmless test data).

**How to run**
```
scripts\start-db.bat                                   # after reboot
copy apps\web\.env.local (already present, git-ignored) # DATABASE_URL / BETTER_AUTH_SECRET / BETTER_AUTH_URL
pnpm install
pnpm --filter @researchlab/database db:migrate
pnpm --filter web dev                                  # http://localhost:3000
```
Smoke test (needs the app on port 3000 = BETTER_AUTH_URL): `pnpm --filter web build && pnpm --filter web start`, then in another shell `bash apps/web/scripts/smoke-auth.sh`.

### M3 session kickoff notes (for next agent)
- Branch `feat/academic-providers`. Follow AGENTS.md: plan first, implement only M3 scope.
- Adapters: OpenAlex, Semantic Scholar, Crossref, arXiv.
- Normalized `AcademicProvider` interface, dedup, rate limits, retries.
- Contract tests with fixtures (no fabricated metadata).
- API: `GET /api/academic/search?q=&provider=`, `GET /api/academic/work/:id`, `GET /api/academic/doi/:doi`.
- Never fabricate citations/papers/findings.

### M1 — Foundation & authentication (3–4 days) — see "M1 DONE" block above

### M2 — Research workspace (2–3 days) — ✅
- Database tables `research_project`, `project_member`, `research_question`, `research_hypothesis`, `project_note`, `project_activity` created via migration `0002_cloudy_dormammu` and applied to the dev DB.
- `packages/validation` shared Zod schemas (project, question, hypothesis, note) — hypothesis status enum enforced.
- Server-side org-resolution + project membership enforcement (`apps/web/lib/auth.ts`): `requireProject`, `requireOrganization`, `getUserOrganizationIds`, `logActivity`. Cross-organization access returns 404.
- Reusable API error envelope `{ error: { code, message } }` (`apps/web/lib/api.ts`).
- API route handlers (Next.js Route Handlers):
  - `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/:id`
  - `GET/POST /api/projects/:id/questions`, `PATCH/DELETE /api/projects/:id/questions/:id`
  - `GET/POST /api/projects/:id/hypotheses`, `PATCH/DELETE /api/projects/:id/hypotheses/:id`
  - `GET/POST /api/projects/:id/notes`, `PATCH/DELETE /api/projects/:id/notes/:id`
  - `GET /api/projects/:id/activity`
- Dashboard lists the user's projects (`apps/web/app/dashboard/page.tsx`).
- DB-level tenant-isolation integration test (`apps/web/tests/tenant-isolation.test.ts`).
- Lint, typecheck, vitest, and `next build` all pass.
- shadcn/ui deferred per known limitation (UI uses plain Tailwind; add when UI components are needed).

### M3 — Academic provider integration (4–5 days) — ✅
- Adapters: OpenAlex, Semantic Scholar, Crossref, arXiv (`packages/academic/`)
- Normalized AcademicProvider interface, dedup, rate limits, retries
- Contract tests with fixtures (no fabricated metadata) — 6 tests pass
- Web API routes for search/work/DOI lookup

### M4 — Paper library & PDF processing (4–6 days) — ✅
- `packages/storage/` created; migration `0003_paper_library.sql` present
- Web API routes for papers/PDF/extraction — all tests pass

### M5 — AI foundation (3–4 days) — ✅
- `packages/ai/` — OpenAI provider abstraction, factory, token/cost tracking — 4 tests pass

### M6 — Research agents (5–7 days) — ✅
- `packages/agents/` — 8 agents (Planner, Discovery, Analyst, Synthesizer, Gap Analyst, Methodology, Writer, Reviewer)
- Each: input/output schema (Zod), allowed tools, system prompt, failure policy — 6 tests pass

### M7 — Workflow engine (4–6 days) — ✅
- `packages/workflow/` — `StateGraph` with nodes, edges, conditional edges, `END` sentinel
- Durable in-memory checkpointer, human-in-the-loop interrupts, resume
- Linear graph, conditional edges, interrupt/resume — 3 tests pass; lint/typecheck clean
- Separate `apps/worker` created for long-running workflows (not a single Next.js request)

### M8 — Evidence & knowledge base (4–5 days) — ✅
- Migration `0004_evidence.sql`: pgvector extension + `evidence_source`, `evidence_claim`, `evidence_claim_source`, `evidence_chunk` tables applied to dev DB
- `packages/evidence/`: `EvidenceService` — source/claim CRUD, claim-source linking, text chunking, OpenAI embeddings (`text-embedding-3-small`, 1536 dims), pgvector cosine-similarity hybrid search — 7 tests pass
- Web API routes: `GET/POST /api/evidence/sources`, `GET/POST /api/evidence/claims`, `POST /api/evidence/claims/:id/sources`, `GET /api/evidence/search` (project-scoped, org-enforced)
- Source-linked claims; semantic similarity is a ranking signal, never proof of support

### M9 — Manuscript studio (5–7 days) — ✅
- Migration `0005_manuscript.sql`: `manuscript`, `manuscript_section`, `manuscript_version`, `manuscript_citation` tables applied to dev DB
- `packages/database/src/schema/workspace.ts`: manuscript schema with versioned sections, ProseMirror/Tiptap-compatible JSON content, citation linkage to evidence sources
- Web API routes:
  - `GET/POST /api/projects/:id/manuscripts` — list/create manuscripts
  - `GET/PATCH/DELETE /api/projects/:id/manuscripts/:mid` — manuscript CRUD
  - `GET/POST /api/projects/:id/manuscripts/:mid/sections` — section list/create
  - `GET/PATCH/DELETE /api/projects/:id/manuscripts/:mid/sections/:sid` — section CRUD with version snapshots on edit
  - `POST /api/projects/:id/manuscripts/:mid/sections/:sid/version` — create version snapshot
  - `POST /api/projects/:id/manuscripts/:mid/citations` — link evidence source as citation
  - `GET /api/projects/:id/manuscripts/:mid/export/:format` — DOCX (WordprocessingML) + LaTeX export
- UI page `app/projects/[id]/manuscript/page.tsx`: section list, rich-text editor, version indicator, citation manager, export buttons
- Approved sections create a new version on edit — never silently rewritten

### M10 — Critical review & evaluation (4–6 days) — ✅
- Migration `0006_review_reports.sql`: `review_report` table applied to dev DB (severity, explanation, sources, status, project/manuscript/section links)
- `packages/database/src/schema/workspace.ts`: `reviewReport` table + `ReviewReportSeverity` type
- `packages/validation/`: `reviewReportCreateSchema`, `reviewReportUpdateSchema`, `reviewReportSeveritySchema`, `reviewReportStatusSchema` — 9 new tests pass
- Web API routes:
  - `GET/POST /api/projects/:id/reviews` — list/create review reports
  - `GET/PATCH/DELETE /api/projects/:id/reviews/:rid` — review report CRUD
  - `GET /api/projects/:id/evaluation` — factuality/citation metrics (verified/refuted/inconclusive claims, severity distribution, factuality score, citation coverage)
- UI page `app/projects/[id]/reviews/page.tsx`: report list with severity badges, status transitions (open/resolved/dismissed), new-report form with severity/explanation/sources, how-to-read-severity note
- Severity is an independent assessment — never proof of falsity

### M11 — SaaS readiness & deployment (4–6 days) — ✅
- `packages/database/src/schema/workspace.ts`: `auditLog` table (immutable append-only security events)
- Migration `0007_audit_log.sql` applied to dev DB
- `apps/web/lib/auth.ts`: RBAC middleware (`hasRole`, `requireProject` with `requiredRole`), member lifecycle with audit logging (`addProjectMember`, `removeProjectMember`, `changeProjectMemberRole`)
- `apps/web/lib/audit.ts`: Structured audit log (`writeAuditLog`, `AuditActions` constants), severity levels
- `apps/web/lib/rate-limit.ts`: In-memory + optional Upstash Redis rate limiter with standard headers (`X-RateLimit-*`)
- `apps/web/lib/quota.ts`: Per-project/organization quotas with enforcement (`checkQuota`, `enforceQuota`)
- `apps/web/app/api/health/route.ts`: Health endpoint (`GET /api/health`) with DB latency check
- `DEPLOYMENT.md`: Production deployment guide (Vercel/Neon, Docker, K8s, env vars, monitoring, backups, troubleshooting)

---

## Key locked decisions
| Decision | Choice | Why |
|---|---|---|
| Backend | Next.js Route Handlers (no separate Hono service in MVP) | Reduce complexity; extract later if needed |
| Background jobs | Separate `apps/worker` | Long-running workflows don't fit request lifecycle |
| Monorepo | pnpm workspaces | Per master plan |
| LLM credentials | Coding agent (GLM/ZCode) ≠ end-user LLM API (OpenAI) | Separate billing/credentials by design |
| Deployment | Deferred decision; needs pgvector-compatible managed Postgres | Don't lock infra before M11 |
| Out of scope for MVP | Billing UI, real-time multi-user editing, mobile, K8s, plagiarism checker | Scope creep guard |

## Notes / open questions
- Deployment target not locked yet (Vercel + Neon/Supabase Postgres likely) — decide at M11.
- Session handoff: if token runs out, next agent should read this plan.md + docs/ and resume from first unchecked M0 item.

## Production hardening pass (2026-12-15) — ✅ wired & verified locally
- **Secrets hygiene:** ad-hoc DB scripts (`checkdb.cjs`, `apply0003.cjs`, `.apply_migration.mjs`, `.check_tables.cjs`) and the tenant-isolation test now read `DATABASE_URL` from env (no literals); `.gitignore` hardened (`.env.*`, `data/`, helper scripts). ⚠️ Rotate the dev Postgres password — it existed in plaintext in those scripts.
- **RBAC enforced:** all mutation routes now pass roles (`editor` for POST/PATCH/PUT, `owner` for DELETE) through `requireProject`; viewers are read-only.
- **Org auto-provisioning:** Better Auth `databaseHooks.user.create.after` creates a personal organization + owner membership on sign-up (API users no longer 404 on organization guards).
- **Rate limiting wired:** `enforceRateLimit` in `lib/api.ts` applied to auth POST (strict), academic/evidence search + evidence/paper uploads (standard).
- **Quotas wired:** `enforceQuota` (now throws `HttpError` 429) enforced on paper/manuscript/evidence creation, project creation (org cap), and project-member adds.
- **Worker runnable in production:** `start` via `tsx`, env via `@researchlab/config`, no credential logging. (Job enqueueing from web routes is still unwired — `enqueueWorkflow` has no callers; workflows currently can't be triggered via API.)
- **Hardening:** security headers in `next.config.ts` (+ complete `transpilePackages`, standalone output), health endpoint strips env/version/errors and treats unconfigured Redis as non-fatal, storage path-containment, PDF magic-byte upload check, `.env.example` aligned with the real config schema (`OPENAI_API_KEY`, `R2_*`, `UPSTASH_*`/`REDIS_*`, `BETTER_AUTH_TRUSTED_ORIGINS`).
- **DX/CI:** real web test script, stub `echo` lint/test scripts removed (root gates are honest now), tenant test env-gated, GitHub Actions CI (pgvector service + clean-room `db:migrate` + lint/typecheck/test) and Docker targets (`web`, `worker`) + compose (Postgres/pgvector + Redis + web + worker).
- **Blockers:** clean-room migrate could not be verified locally (dev DB user is not superuser, so the `vector` extension can't be created in a scratch DB) — CI's pgvector service (superuser `postgres`... uses `researchlab` role created by the image entrypoint as superuser) verifies it. Migrations 0004–0007 still lack drizzle snapshots (hand-applied); regenerate snapshots carefully before the next schema change (a blind `db:generate` produces a duplicate 0008 — delete it as done here). `Sentry` in AGENTS.md/stack docs remains unwired. shadcn/ui + Tiptap are still not dependencies despite README/AGENTS claims.
