# Architecture and security

```
Browser ──> Next.js (pages, /api) ──> Supabase Postgres + Auth
   │                                        ▲
   └── signed, resumable upload ──> private Storage
                                            ▲
             Worker ── claims jobs ─────────┘──> App Store Connect
                └── sandboxed process per IPA
Paystack ── signed webhook ──> /api/webhooks/paystack
```

## Decisions

**Postgres is the job queue.** `claim_job` uses `FOR UPDATE SKIP LOCKED`, with retries, backoff and recovery of jobs whose worker died. A job is created in the same transaction as the record it belongs to, so neither can exist alone. This avoids running Redis. If throughput ever demands BullMQ, `src/worker/processor.ts` is the only consumer to change.

**The browser never holds a session token.** Cookies are HttpOnly and the browser talks to our API only. The one exception is a one-time upload token for a single storage path.

## How organizations are kept apart

1. Every organization route goes through `route()` in `src/lib/api.ts`, which checks the session, suspension, membership, permission and rate limit. Non-members get a 404.
2. Pages read through the user's own database session, so Row Level Security filters every query.
3. Database client roles can only read. All writes use functions reserved for the service role.
4. Storage buckets are private with no client policies. Files are reached through signed URLs: one minute for a build download.
5. Apple keys are encrypted with AES-256-GCM, bound to the organization ID, in a table no client role can read.

## Roles

| Role | Access |
| --- | --- |
| Super Admin | Administration area. Every change is written to the audit log in the same transaction, or as part of the same request where Paystack is involved |
| Organization Owner | Everything in the organization |
| Organization Member | View, plus individually granted permissions (`src/lib/permissions.ts`) |

The audit log is append-only: a trigger refuses updates and deletes, even from the service role.

## Untrusted IPA files

The web server never receives IPA bytes. For each file the worker starts a separate Node process that:

- has an empty environment, so it holds no secrets
- may read only its own script and that one file, and may not write files or start processes
- has a 512 MB heap limit and a two-minute deadline

The parser limits entry counts, sizes and compression ratios, rejects path traversal, and never unpacks to disk or runs anything from the archive. Before delivery the SHA-256 is compared with the one recorded at validation.

Known limits:

- Node 22's permission model does not block network access. The sandboxed process has no credentials, but restrict the worker's outbound traffic to Supabase and Apple if your host allows it.
- Validation checks structure, metadata and the declared signing profile. It does not verify the code signature cryptographically or scan for malware. Apple does both on delivery.

## Adding a table

Give it `organization_id`, enable RLS, grant `select` to `authenticated`, add a policy, and add its name to `TENANT_TABLES` in `tests/integration/isolation.test.ts`.
