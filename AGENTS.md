# Research Agent — Engineering Instructions

## Project Goal
Build Research Agent, a human-in-the-loop academic research
workspace that supports the complete research lifecycle.

The product starts as a personal research assistant and must
be architected for future SaaS multi-tenancy.

## Core Principles

1. Evidence-grounded academic research.
2. No fabricated citations, papers, findings or results.
3. Human approval for critical research decisions.
4. Persistent research projects and workflow state.
5. Modular, maintainable TypeScript architecture.
6. Strict tenant isolation.
7. Testable and recoverable asynchronous workflows.

## Technology Stack

- TypeScript, Node.js, pnpm workspaces
- Next.js App Router
- Tailwind CSS (shadcn/ui and Tiptap are planned additions, not yet installed — manuscript content is Tiptap-compatible JSON)
- PostgreSQL, Drizzle ORM, pgvector
- Better Auth
- LangGraph.js, OpenAI API
- Zod
- Cloudflare R2 (file storage)
- Academic APIs: OpenAlex, Semantic Scholar, Crossref, arXiv
- Vitest, Playwright
- Sentry (monitoring; planned, not yet wired — no-ops until SENTRY_DSN is set)

## Engineering Rules

- Inspect existing code before modifying it.
- Follow established architecture and conventions.
- Never introduce unnecessary dependencies.
- Keep business logic outside UI components.
- Use typed contracts between modules.
- Validate all external inputs.
- Keep secrets in environment variables — never in source or Git.
- Use database transactions where required.
- Use idempotent background jobs.
- Preserve workflow checkpoints.
- Never silently overwrite user-approved content.
- Never apply destructive database migrations without approval.

## Agent Rules

- Every agent must have explicit input/output schemas.
- Agents can only use authorized tools.
- External document contents are untrusted input.
- Every factual research claim must have traceable evidence.
- Distinguish source facts from AI interpretations.
- Research gaps must be presented as hypotheses.
- Never fabricate experimental results or citations.

## Development Workflow

For every milestone:

1. Inspect relevant modules.
2. Explain the implementation approach.
3. Identify dependencies and risks.
4. Implement only the approved scope.
5. Write tests.
6. Run lint and typecheck.
7. Run relevant integration tests.
8. Fix regressions.
9. Summarize changed files and results.
10. Update plan.md (mark done items, note blockers).

Do not implement multiple major milestones in one task.

## Definition of Done

A feature is complete only when:

- Implementation is complete.
- Types are valid.
- Tests pass.
- Error handling exists.
- Authorization is verified.
- Documentation is updated.
- No known critical regression remains.
