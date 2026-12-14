# ResearchLab AI — Development Plan & Tracker

> AI-powered academic research workspace with evidence-grounded writing and human-in-the-loop workflows.
> Personal MVP → future multi-tenant SaaS.
> **Master plan:** Bengali blueprint approved on 2026-12-14 (see conversation / docs/PRD.md).
> **Status legend:** ⬜ pending · 🔄 in progress · ✅ done · ⏸️ blocked

## Current status: M0 — Project initialization 🔄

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

**M0 DONE — next up: M1 (Foundation & authentication)**

### M1 session kickoff notes (for next agent)
- Run `pnpm install` at root; create `apps/web` (Next.js App Router + TS strict + Tailwind + shadcn/ui) and `packages/database`, `packages/auth`, `packages/config`, `packages/validation`.
- Needs a local/dev PostgreSQL — confirm connection string before starting migrations.
- Follow AGENTS.md workflow: plan first, implement only M1 scope, tests + lint + typecheck + build, then update this file.

### M1 — Foundation & authentication (3–4 days) — ⬜
- Next.js App Router, TypeScript strict, Tailwind, shadcn/ui
- PostgreSQL + Drizzle ORM, migration tooling
- Better Auth, organizations, session management
- Zod env validation, shared config
- Unit + integration tests, lint/typecheck/build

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
