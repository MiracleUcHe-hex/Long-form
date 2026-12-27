# Testing

```sh
npm run test:unit          # seconds, needs nothing
npm run test:integration   # needs npm run db:start
```

Integration tests build the site and worker and run both against local Supabase, with stand-in servers for Apple and Paystack (`tests/helpers/fakes.ts`). They refuse to run against a non-local Supabase. They leave test accounts in the local database; `npm run db:reset` clears it.

| File | Covers |
| --- | --- |
| `unit/ipa` | Metadata, icons, malformed files, archive bombs, path traversal, sandbox |
| `unit/lib` | Encryption, webhook signatures, permission rules, Apple status mapping |
| `integration/auth` | Registration, confirmation, recovery, cookies, rate limits, cross-origin requests |
| `integration/isolation` | Every organization endpoint and tenant table, tried by another organization, by nobody, and by a member without permissions |
| `integration/team` | Invitations, privilege escalation, plan limits |
| `integration/uploads` | Resumable upload, validation, versions, quotas, swapped or incomplete files |
| `integration/apple` | Key handling, delivery, status sync, rejected and failed builds |
| `integration/billing` | Verification, webhooks, wrong amounts, renewals, cancellation |
| `integration/admin` | Access, suspension, verification, plans, retries, audit log |

## Not covered

The stand-ins follow the published APIs but are not the real services. Before launch, check by hand:

1. Connect a real App Store Connect key, deliver a real build and sync.
2. Complete a Paystack test-mode checkout, including the webhook.
3. Upload and sign in on a physical iPhone in Safari.
