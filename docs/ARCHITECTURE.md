# Architecture

## Overview
Modular monolith: one Next.js app (UI + Route Handlers) plus a separate durable worker for long-running AI workflows. Monorepo via pnpm workspaces.

```
User → Next.js (apps/web)
         ├─ Route Handlers (API)
         ├─ Better Auth
         ├─ PostgreSQL + pgvector (packages/database)
         ├─ Durable job queue → apps/worker
         │      └─ LangGraph.js → agents → academic providers / LLM API
         ├─ Evidence retrieval (hybrid search over pgvector)
         └─ Cloudflare R2 (PDF storage)
```

## Module boundaries
| Package | Responsibility | Depends on |
|---|---|---|
| database | Drizzle schema, migrations, client | shared, config |
| auth | Better Auth setup, organization membership | database, shared |
| ai | LLM provider abstraction, structured outputs, prompt versioning, token tracking | config, validation |
| agents | 8 research agents with input/output schemas | ai, validation, shared |
| workflows | LangGraph graphs, checkpoints, approvals | agents, ai |
| academic-providers | OpenAlex/S2/Crossref/arXiv adapters, dedup, rate limits | shared |
| documents | PDF extraction pipeline, chunking | storage, database |
| retrieval | Embeddings, hybrid search, evidence retrieval | database, ai |
| citations | Citation parsing, bibliography, export consistency | shared |
| evidence | Evidence ledger, claim-source linking | database, retrieval |
| storage | Cloudflare R2 client | config |
| validation | Zod schemas shared across modules | — |
| shared | Types, utilities | — |
| config | Env loading (Zod-validated) | — |

Dependency rules: UI components never import providers or DB directly; business logic stays out of components; all cross-module calls go through typed contracts.

## Key decisions
- **No separate Hono backend in MVP** — Route Handlers suffice; extract later if API complexity grows.
- **Worker is a separate app** — LangGraph workflows are long-running; must not depend on request lifetime. Durable queue + checkpoint recovery.
- **pgvector over a vector DB service** — one Postgres for relational + vector; hybrid search (BM25 + embeddings) in SQL.
- **Frontend never calls academic APIs or LLM directly** — all through Route Handlers / worker jobs.

## Tenant isolation
Every table carries `organization_id` where applicable; authorization enforced in application layer AND via DB constraints/row scoping. Verified by dedicated security tests.
