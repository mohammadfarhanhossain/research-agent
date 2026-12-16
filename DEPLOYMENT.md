# Research Agent — Production Deployment Guide

## Overview
This monorepo contains a research workspace platform with:
- Next.js web application (apps/web)
- PostgreSQL + pgvector database (packages/database)
- Academic provider integrations (packages/academic)
- Paper library & PDF processing (packages/storage)
- AI provider abstraction (packages/ai)
- Research agents (packages/agents)
- Workflow engine (packages/workflow)
- Evidence & knowledge base (packages/evidence)
- Manuscript studio (packages/database/src/schema/workspace.ts)
- Critical review & evaluation (apps/web/lib/audit.ts)

## Prerequisites
- Node.js 22+ (tested on 24.21.0)
- pnpm 12+ (tested on 12.29.0)
- PostgreSQL 16+ with pgvector 0.6.0+
- OpenAI API key (for embeddings & LLM calls)

## Environment Variables
```bash
# Required
DATABASE_URL=postgresql://user:pass@host:5432/db
BETTER_AUTH_SECRET=your-32-char-secret-min
OPENAI_API_KEY=sk-...

# Optional (production)
UPSTASH_REDIS_URL=https://...          # Redis for rate limiting
UPSTASH_REDIS_TOKEN=...
NODE_ENV=production
BETTER_AUTH_URL=https://your-domain.com
STORAGE_PROVIDER=r2                    # or "local"
R2_ENDPOINT=https://<account>.r2.cloudflarestorage.com
R2_BUCKET=your-bucket
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_PUBLIC_URL=https://pub-<id>.r2.dev
LOCAL_STORAGE_DIR=./data/storage       # if STORAGE_PROVIDER=local
```

## Database Setup
```bash
# 1. Ensure pgvector extension exists
psql $DATABASE_URL -c "CREATE EXTENSION IF NOT EXISTS vector;"

# 2. Run migrations (in order)
cd packages/database
pnpm db:migrate
```

Migrations applied:
- 0000: Better Auth identity tables
- 0001: Organization/member tables
- 0002: Research workspace (projects, questions, hypotheses, notes, activity)
- 0003: Paper library & PDF storage
- 0004: Evidence ledger + pgvector chunks
- 0005: Manuscript studio (sections, versions, citations)
- 0006: Review reports
- 0007: Audit log

## Build & Run
```bash
# Install dependencies
pnpm install

# Build all packages
pnpm -r build

# Start web app
pnpm --filter web dev          # Development
pnpm --filter web start        # Production (after build)
```

## Production Checklist

### Security
- [ ] BETTER_AUTH_SECRET is 32+ random characters
- [ ] Database user has minimal required privileges
- [ ] HTTPS enforced (BETTER_AUTH_URL uses https://)
- [ ] Rate limiting configured (UPSTASH_REDIS_URL + UPSTASH_REDIS_TOKEN)
- [ ] CORS restricted to your domain
- [ ] Security headers via Next.js config

### Monitoring
- [ ] Health endpoint: `GET /api/health` (200 = healthy, 503 = degraded)
- [ ] Structured audit logs in `audit_log` table
- [ ] Error tracking (add Sentry DSN to Next.js config)
- [ ] Database connection pooling (default: 10 connections)
- [ ] Log aggregation for `console.error` output

### Backups
- [ ] Daily PostgreSQL backups (pg_dump or managed service snapshots)
- [ ] Point-in-time recovery enabled
- [ ] Test restore procedure quarterly

### Scaling
- [ ] Horizontal scaling: run multiple web instances behind load balancer
- [ ] Database read replicas for read-heavy workloads (search, list endpoints)
- [ ] Redis (Upstash) for rate limiting and session caching
- [ ] CDN for static assets (Next.js handles automatically on Vercel)

## Key Endpoints
| Endpoint | Auth | Rate Limit | Description |
|----------|------|------------|-------------|
| `GET /api/health` | No | Relaxed | Health check |
| `GET/POST /api/projects` | Yes | Standard | Project CRUD |
| `GET/POST /api/evidence/sources` | Yes | Standard | Evidence sources |
| `GET/POST /api/evidence/claims` | Yes | Standard | Evidence claims |
| `GET /api/evidence/search` | Yes | Standard | Semantic search |
| `GET/POST /api/projects/:id/manuscripts` | Yes | Standard | Manuscripts |
| `GET/POST /api/projects/:id/reviews` | Yes | Standard | Review reports |
| `GET /api/projects/:id/evaluation` | Yes | Standard | Factuality metrics |

## RBAC Roles
| Role | Permissions |
|------|-------------|
| owner | Full access, manage members, delete project |
| editor | Create/edit research items, manuscripts, evidence |
| viewer | Read-only access |

## Quotas (default, configurable in lib/quota.ts)
- Projects per organization: 50
- Members per project: 20
- Papers per project: 500
- Manuscripts per project: 10
- Evidence sources per project: 200

## Deployment Targets
### Vercel + Neon (recommended)
1. Connect GitHub repo to Vercel
2. Add Neon PostgreSQL with pgvector
3. Configure environment variables
4. Deploy

### Free-tier deployment (small user base, no card)
Runs entirely on free plans; suitable for a demo/small team (5–10 users).

1. **Database — Neon (free):** create a project, enable the `pgvector`
   extension, run all migrations (`pnpm --filter @researchlab/database db:migrate`
   with the Neon pooled `DATABASE_URL`), and copy the pooled connection
   string. Neon free (0.5 GB) is enough for the relational data.
2. **Web — Vercel (free / Hobby):** import this GitHub repo
   (production branch: `feat/workspace`) with **Root Directory** left at
   the repo root. The root `vercel.json` uses Vercel services mode with a
   single public `web` service rooted at `apps/web` (Next.js) and a
   catch-all rewrite to it; Vercel detects the pnpm workspace root for
   installs. There are no internal services or bindings: the web tier
   talks to the worker only through the Redis queue (`REDIS_URL` /
   Upstash env vars), never over HTTP. Deploy.
3. **Environment variables (Vercel dashboard → Settings → Environment Variables):**
   - `DATABASE_URL` — Neon pooled connection string (required)
   - `BETTER_AUTH_SECRET` — long random secret (required)
   - `BETTER_AUTH_URL` — `https://<your-app>.vercel.app` (required;
     update if a custom domain is added)
   - `BETTER_AUTH_TRUSTED_ORIGINS` — extra origins if needed
   - `UPSTASH_REDIS_URL` + `UPSTASH_REDIS_TOKEN` — Upstash Redis free tier
     (enables rate limiting + the workflow queue from the web tier;
     without them rate limiting falls back to in-memory)
   - `OPENAI_API_KEY` — optional (AI features degrade to offline/tools-only
     without it)
   - `STORAGE_PROVIDER=local` on Vercel (serverless filesystem is
     ephemeral — uploaded papers will not persist across deploys/restarts;
     set `STORAGE_PROVIDER=r2` with the `R2_*` variables for durability)
4. **Worker:** background workflows need the long-running
   `apps/worker` process, which Vercel's serverless free tier cannot host.
   Options: deploy the worker as a free Render web service
   (`pnpm --filter @researchlab/worker start`, same env vars incl. Redis)
   with the caveat that free services spin down when idle and wake on
   traffic (queued jobs then process in bursts), or simply leave the
   worker off for the demo — all synchronous web features (projects,
   papers, evidence, manuscripts, reviews) work without it.
5. **Health check:** after deploy, `GET /api/health` should return
   `healthy` with database `up` (Redis may report `not_configured` on a
   minimal setup, which is non-fatal).

### Docker
```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable pnpm && pnpm install --frozen-lockfile
COPY . .
RUN pnpm -r build
EXPOSE 3000
CMD ["pnpm", "--filter", "web", "start"]
```

### Kubernetes
- Deploy web as Deployment with HPA
- Use Cloud SQL / Neon for PostgreSQL
- Use Upstash Redis for rate limiting
- Ingress with TLS termination

## Troubleshooting
| Issue | Resolution |
|-------|------------|
| `pgvector` extension missing | Run `CREATE EXTENSION vector;` as superuser |
| Rate limit 429 | Increase limits or add Redis |
| Quota exceeded | Check lib/quota.ts limits |
| Build fails on `drizzle-kit` | Ensure DATABASE_URL is set at build time |
| Auth redirect loop | Verify BETTER_AUTH_URL matches deployment URL |

## Support
- Health check: `curl https://your-domain.com/api/health`
- Audit log query: `SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 100;`
- Active connections: `SELECT * FROM pg_stat_activity WHERE datname='yourdb';`