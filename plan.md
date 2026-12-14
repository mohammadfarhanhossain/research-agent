# ResearchLab AI — Development Plan & Tracker

> AI-powered academic research workspace with evidence-grounded writing and human-in-the-loop workflows.
> Personal MVP → future multi-tenant SaaS.
> **Master plan:** Bengali blueprint approved on 2026-12-14 (see conversation / docs/PRD.md).
> **Status legend:** ⬜ pending · 🔄 in progress · ✅ done · ⏸️ blocked

## Current status: M1 DONE — next up: M2 (Research workspace) ⬜

---

## Milestones

### M0 — Project initialization (1–2 days) — 🔄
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

### M2 session kickoff notes (for next agent)
- Branch `feat/workspace`. Follow AGENTS.md: plan first, implement only M2 scope.
- Create `packages/validation` for shared Zod schemas; add tables `research_projects`, `project_members`, `project_notes`, `research_questions`, `research_hypotheses`, activity (per docs/DATABASE.md), all scoped to `organization_id`.
- Server-side helper to resolve current user's organization (Better Auth org plugin) and enforce membership on every project query/API.
- Install shadcn/ui here. Reusable API error envelope per docs/API.md; cross-org access must return 404.
- Add DB-level integration tests (tenant isolation) — the DB is available via `DATABASE_URL` in `apps/web/.env.local`.

### M1 — Foundation & authentication (3–4 days) — see "M1 DONE" block above

### M2 — Research workspace (2–3 days) — ⬜
- Dashboard, project CRUD, settings
- Research questions, hypotheses, notes
- Project membership + authorization, activity history

### M3 — Academic provider integration (4–5 days) — ⬜
- Adapters: OpenAlex, Semantic Scholar, Crossref, arXiv
- Normalized AcademicProvider interface, dedup, rate limits, retries
- Contract tests with fixtures (no fabricated metadata)

### M4 — Paper library & PDF processing (4–6 days) — ⬜
- Global + project paper collections, PDF upload, R2 storage
- GROBID/PyMuPDF extraction pipeline, status tracking, duplicate detection

### M5 — AI foundation (3–4 days) — ⬜
- OpenAI provider abstraction, structured outputs, Zod validation
- Prompt versioning, token/cost tracking, retry/timeout policies

### M6 — Research agents (5–7 days) — ⬜
- 8 agents: Planner, Discovery, Analyst, Synthesizer, Gap Analyst, Methodology, Writer, Reviewer
- Each: input/output schema, allowed tools, system prompt, failure policy
- Never fabricate citations/findings/results

### M7 — Workflow engine (4–6 days) — ⬜
- LangGraph.js: discovery, literature review, gap analysis, methodology, manuscript graphs
- Durable checkpoints, human-in-the-loop interrupts, resume/retry/cancel
- Separate worker app (not a single long-running Next.js request)

### M8 — Evidence & knowledge base (4–5 days) — ⬜
- Evidence ledger, chunking, embeddings, pgvector, hybrid search
- Source-linked claims; semantic similarity ≠ proof of support

### M9 — Manuscript studio (5–7 days) — ⬜
- Tiptap section editor, citation insertion, bibliography, versioning, autosave
- DOCX + LaTeX export; never silently rewrite approved sections

### M10 — Critical review & evaluation (4–6 days) — ⬜
- Structured review reports (severity, explanation, sources)
- AI evaluation dataset (20–30 verified papers), factuality/citation metrics

### M11 — SaaS readiness & deployment (4–6 days) — ⬜
- Tenant isolation, RBAC, quotas, rate limits, audit logs
- Billing boundaries, monitoring (Sentry), backups, production docs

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
