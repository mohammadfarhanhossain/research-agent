# Database

PostgreSQL + Drizzle ORM + pgvector. Migrations generated per milestone (`pnpm db:generate` → review → `pnpm db:migrate`). Destructive migrations never applied automatically.

## Core entities

| Domain | Tables |
|---|---|
| Identity | users, organizations, organization_members |
| Workspace | research_projects, project_members, project_notes |
| Questions | research_questions, research_hypotheses |
| Literature | papers, paper_authors, paper_identifiers, project_papers |
| Documents | paper_files, document_extractions, paper_chunks |
| Analysis | paper_analyses, evidence_items, literature_reviews |
| Intelligence | research_gaps, methodology_plans |
| Experiments | experiments, experiment_results |
| Manuscript | manuscripts, manuscript_sections, section_citations |
| Review | manuscript_reviews, review_comments |
| Agent | research_runs, agent_executions, workflow_events |
| Approval | approval_requests, approval_decisions |
| SaaS | usage_records, subscriptions, audit_logs |

## Non-negotiable rules
- DOI: nullable, normalized; stored consistently.
- One paper found via multiple providers = one record + separate `paper_identifiers` rows per provider. Never duplicate.
- Paper metadata (global) vs project-specific notes (project_papers) separated.
- Manuscript editing is versioned.
- Evidence records are immutable; corrections create new revision records.
- Agent runs and checkpoints must be recoverable.
- Organization/project membership enforced at DB (FKs + unique constraints) and application layers.
- All tables: created_at/updated_at; soft deletes only where justified.
