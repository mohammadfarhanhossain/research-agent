# Workflows

LangGraph.js graphs executed in `apps/worker` (durable background execution — never inside a single Next.js request).

## Graphs (M7)
| Graph | Flow |
|---|---|
| Discovery | Planner → human approval → Discovery (per query) → dedup/normalize → Analyst (per paper) |
| Literature review | Analyst → Synthesizer → human review |
| Gap analysis | Synthesizer output → Gap Analyst → human review (gaps are hypotheses) |
| Methodology | Research plan + gaps → Methodology Advisor → human approval |
| Manuscript writing | Evidence retrieval → Writer per section → citation linking → human review → Reviewer |

## Requirements
- **Checkpoints:** every node persists state; runs resume after crash/restart/redeploy.
- **Human-in-the-loop interrupts:** graphs pause at approval gates; `approval_requests` created; resume on decision (approve/reject/revise).
- **Idempotency:** node execution must be safe to re-run (dedup keys, upserts).
- **Retries:** transient failures (API, LLM) retried with backoff; max attempts per node; permanent failure recorded, run marked failed not silently dropped.
- **Cancellation:** user can cancel runs; in-flight LLM calls best-effort aborted, checkpoint keeps state.
- **Execution history:** every node start/finish/error appended to `workflow_events` — UI timeline reads this.

## Agent contracts
Each agent: explicit input schema (Zod), output schema, allowed tools list, system prompt (versioned), validation rules, failure policy. Agents never bypass approval gates. See AGENTS.md "Agent Rules".

## Failure & recovery policy
- Worker crash mid-node → on restart, resume from last checkpoint.
- Invalid LLM output (schema validation fail) → retry with stricter prompt; after N failures, pause run for human intervention instead of guessing.
- Provider rate limits → backoff, then continue; never fabricate missing metadata to fill gaps.
