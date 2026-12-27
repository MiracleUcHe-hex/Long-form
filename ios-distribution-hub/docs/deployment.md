# Deployment

Three parts: hosted Supabase, the site on Vercel, and the worker on any machine that can run a container.

## 1. Supabase

1. Create a project, then apply the migrations:

   ```sh
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```

   Do not run `supabase config push`: `config.jsonc` holds local values.
2. In the dashboard under Authentication:
   - Set the Site URL to your public address.
   - Require email confirmation and a password length of at least 10.
   - Paste `supabase/templates/confirmation.html` and `recovery.html` into the matching email templates. The links do not work with the default templates.
   - Configure SMTP. Supabase's built-in sender is meant for testing and sends very few messages.
   - Raise the Auth rate limits for sign-in, token refresh and email. All requests come from your server's address. The app applies its own limits per visitor and per account.
3. In Storage settings, set the global file size limit to at least `MAX_IPA_SIZE_MB`. The free tier caps files at 50 MB. Larger IPAs need a paid Supabase plan.

## 2. Site on Vercel

Import the repository with `ios-distribution-hub` as the root directory and add the variables from `.env.example`. Use the hosted Supabase URL and keys, `APP_URL=https://your-domain`, and a new `CREDENTIALS_ENCRYPTION_KEY`. Mark the keys as sensitive.

Back up the encryption key in a password manager. Without it, stored Apple connections cannot be read and organizations must reconnect.

Vercel's free Hobby plan is for non-commercial use, so check its terms before charging customers.

To host the site yourself, use the `web` image and put it behind a proxy that **overwrites** `X-Real-IP` with the visitor's address. Rate limits rely on that header, and visitors could otherwise forge it.

## 3. Worker

Vercel cannot run a continuous process, so the worker needs its own host. A small VM with 1 GB of memory is enough to start.

```sh
cp .env.example .env     # same values as the site; no quotes around values
docker compose up -d --build
docker compose logs -f worker
```

It opens no ports. You can run several workers: each job is claimed once.

## 4. First administrator

Register and confirm your account on the live site. Then, from a trusted machine with the production values in `.env.local`:

```sh
npm run admin:grant -- you@example.com
```

## 5. Before opening to customers

- [ ] Add your company name and contact details to the terms and privacy pages, and have a lawyer review both. They are drafts.
- [ ] Set your real prices in Administration > Plans, and follow [Paystack setup](paystack.md).
- [ ] Upload a real IPA and follow it to "Validated".
- [ ] Connect a real App Store Connect key and run a sync ([Apple setup](apple.md)).
- [ ] Turn on database backups. The free Supabase tier does not include them.
- [ ] Monitor `/api/health`, and check failed jobs in Administration > Jobs.
