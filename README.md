# Research Agent

An AI-powered academic research workspace with evidence-grounded writing and human-controlled (human-in-the-loop) workflows. Starts as a personal research assistant, architected to evolve into a multi-tenant SaaS.

## Five workspaces

1. **Discover** — research topics, questions, academic papers
2. **Understand** — paper analysis, literature review, research gaps
3. **Plan** — hypothesis, methodology, experiment planning
4. **Write** — manuscript, citations, references, export
5. **Validate** — evidence verification, critical review, academic quality

## Stack

TypeScript · Next.js App Router · Tailwind CSS (shadcn/ui & Tiptap editor planned, not yet installed — manuscript content is Tiptap-compatible JSON edited with plain Tailwind UI) · PostgreSQL + Drizzle + pgvector · Better Auth · LangGraph.js · OpenAI API · Cloudflare R2 · Vitest + Playwright

## Repository layout

```
apps/web        Next.js app (UI + Route Handlers)
apps/worker     Durable background worker (LangGraph workflows)
packages/       database, auth, ai, agents, workflows, academic-providers,
                documents, retrieval, citations, evidence, storage,
                validation, shared, config
docs/           PRD, architecture, database, API, workflows, security, roadmap
tests/          integration, e2e, evaluations, fixtures
```

## Development

```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm db:generate && pnpm db:migrate
```

## Docs

See [plan.md](./plan.md) for the milestone tracker, and `docs/` for detailed specifications.

## Core principles

- Evidence-grounded research; **never fabricate citations, papers, findings or results**
- Human approval for critical research decisions
- Strict tenant isolation; recoverable, checkpointed workflows
