# iOS Distribution Hub

A web platform where organizations validate, version and track their own iOS apps, deliver signed builds to their own App Store Connect account, and see the status Apple reports.

It does not sell or share certificates, re-sign apps, or distribute enterprise builds to the public. A release is shown as submitted, approved or available only after Apple's API says so, and the database enforces that.

## Quick start

You need Node.js 22.13 or later and Docker.

```sh
npm install
npm run db:start                  # local Supabase; prints the keys for the next step
cp .env.example .env.local        # fill in the three empty values marked below
npm run dev                       # http://localhost:3000
npm run worker                    # second terminal: validation, delivery, Apple sync
```

In `.env.local`, set `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` from the `db:start` output, and `CREDENTIALS_ENCRYPTION_KEY` from `openssl rand -base64 32`.

Register an account, then open the confirmation email at http://localhost:54324. To make that account a platform administrator:

```sh
npm run admin:grant -- you@example.com
```

Uploads stay at "Queued" until the worker is running.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev`, `npm run worker` | Site and worker |
| `npm run db:start`, `db:stop`, `db:reset` | Local Supabase. `db:reset` erases local data and re-applies migrations |
| `npm run db:types` | Regenerate TypeScript types after a migration |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm test` | Unit tests, then integration tests |

## Documentation

- [Architecture and security](docs/architecture.md)
- [Deployment](docs/deployment.md)
- [Apple setup](docs/apple.md)
- [Paystack setup](docs/paystack.md)
- [Testing](docs/testing.md)

## Layout

```
src/app          pages and API routes
src/components   interface
src/lib          sessions, permissions, validation, API wrapper
src/integrations App Store Connect and Paystack clients
src/ipa          IPA parser (runs only inside the sandbox)
src/worker       job processor
supabase         migrations, email templates, local configuration
tests            unit and integration tests
```
