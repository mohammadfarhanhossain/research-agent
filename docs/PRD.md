# PRD — Research Agent

An AI-powered academic research workspace with evidence-grounded writing and human-in-the-loop workflows.

## Vision
Support a researcher through the complete research lifecycle: discovering topics and papers, understanding literature, planning research, writing manuscripts, and validating quality. Starts as a personal assistant; architecture must support future multi-tenant SaaS.

## Five workspaces
| Workspace | Purpose |
|---|---|
| Discover | Research topics, questions, academic paper discovery |
| Understand | Paper analysis, literature review, research gap identification |
| Plan | Hypothesis, methodology, experiment planning |
| Write | Manuscript, citations, references, document export |
| Validate | Evidence verification, critical review, academic quality |

All work lives inside a research project; project context persists across sessions.

## Users
- **MVP:** a single owner (one organization, private projects, limited LLM usage).
- **SaaS later:** organizations, invitations, member roles, subscription plans, quotas, audit logs.

## Non-goals (MVP exclusions)
- Multi-agent debate loops, autonomous journal submission, automatic result generation
- Plagiarism checker integration, real-time multi-user editing
- Billing UI, mobile app, Kubernetes, self-hosted GPU inference

## Key product principles
1. Evidence-grounded output — every factual claim traceable to a source.
2. No fabricated citations, papers, findings, or results.
3. Human approval for critical research decisions (dedicated Approval Inbox).
4. Research gaps presented as hypotheses, never guaranteed novelty.
5. Citation correctness, evidence provenance, and workflow persistence matter more than agent count.

## Success metrics (initial)
- Metadata/author/year extraction accuracy on a 20–30 paper verified dataset
- Unsupported claim rate, citation resolution success
- Evidence attribution accuracy, literature synthesis quality
- E2E: login → discovery → review → manuscript export works without manual DB fixes
