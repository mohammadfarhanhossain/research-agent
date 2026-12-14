# Security

## Tenant isolation
- Every query scoped by organization/project membership — enforced in application layer AND DB constraints.
- Security tests explicitly verify unauthorized cross-tenant access is impossible (expect 404).
- Uploads, evidence, manuscripts all ownership-checked.

## Secrets & credentials
- All secrets in environment variables; `.env` git-ignored; only `.env.example` committed.
- Coding-agent credentials (ZCode/GLM) are separate from end-user LLM API credentials — never share keys or billing assumptions.

## Auth
- Better Auth: secure session management, httpOnly cookies, CSRF protection.
- Role checks server-side on every mutation; UI hiding is never sufficient.

## Untrusted input
- External documents (PDFs, abstracts, fetched web content) are untrusted input to LLM prompts — prompt-injection treated as expected threat; agent outputs are schema-validated and source-checked.
- All API inputs Zod-validated.

## Files
- Private R2 bucket; access only via short-lived presigned URLs scoped to authorized users.
- PDF processing isolated in worker; extraction failures never crash the app.

## Data integrity & audit
- Evidence records immutable; corrections are new revision records.
- Audit logs for sensitive actions (org changes, approvals, exports).
- Destructive DB migrations require explicit human approval.

## Plagiarism / similarity
- No plagiarism-detection claims from LLM judgment. If similarity checking is added later, use a dedicated, properly licensed service.
