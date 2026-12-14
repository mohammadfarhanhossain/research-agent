# ResearchLab — multi-target Docker build.
#   docker build --target web -t researchlab-web .
#   docker build --target worker -t researchlab-worker .
# Or simply: docker compose up -d --build

FROM node:20-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/auth/package.json packages/auth/package.json
COPY packages/config/package.json packages/config/package.json
COPY packages/ai/package.json packages/ai/package.json
COPY packages/agents/package.json packages/agents/package.json
COPY packages/workflow/package.json packages/workflow/package.json
COPY packages/academic/package.json packages/academic/package.json
COPY packages/evidence/package.json packages/evidence/package.json
COPY packages/storage/package.json packages/storage/package.json
COPY packages/validation/package.json packages/validation/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY . .
# Build-time only placeholders so Next can collect page data without a DB.
ENV DATABASE_URL=postgresql://researchlab:researchlab@postgres:5432/researchlab \
    BETTER_AUTH_SECRET=build-time-placeholder-secret \
    BETTER_AUTH_URL=http://localhost:3000
RUN pnpm --filter web build

FROM node:20-slim AS web
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/apps/web/.next/standalone ./
COPY --from=build /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /app/apps/web/public ./apps/web/public
EXPOSE 3000
CMD ["node", "apps/web/server.js"]

FROM base AS worker
COPY --from=build /app ./
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "worker", "start"]
