# Neon operations

## Local setup

Use Node.js 22 or newer and npm. Create or select an isolated Neon branch, enable Neon Auth, and configure the exact trusted origins used for local development. Copy `.env.example` to the ignored `.env.local` and set:

- `DATABASE_URL` to the pooled connection for the dedicated least-privilege application role.
- `DATABASE_URL_UNPOOLED` to the direct owner connection for schema and demo setup commands. Keep it in the operator environment, never in Vercel.
- `NEON_AUTH_BASE_URL` to the Auth endpoint for the same branch and `NEON_AUTH_COOKIE_SECRET` to a private random value of at least 32 characters.
- `ASSESSMENT_SIGNING_SECRET` to a separate private random value of at least 32 characters.
- `GROQ_API_KEY` for live assessment and tutor inference. The model and API URL have defaults in `.env.example`.
- `NEON_AUTH_PROVISION_ORIGIN` to the trusted origin used by local provisioning commands.

Install dependencies, apply the Drizzle schema, create the runtime role with the grants in `scripts/runtime-grants.sql`, then verify that role and start the app:

```sh
npm ci
npm run db:migrate -- --target-host YOUR_DIRECT_NEON_HOST --apply
npm run test:neon -- --target-host YOUR_POOLED_NEON_HOST
npm run dev
```

Set `DATABASE_URL` to the pooled runtime login after creating it. Demo data is optional and explicit. To initialize a blank demo-only branch, run `npm run demo:setup -- --fresh-demo --target-host YOUR_DIRECT_NEON_HOST --target-branch-id YOUR_BRANCH_ID --apply`. The SQL fixtures are portable PostgreSQL in `scripts/seeds/`.

## Vercel

Set `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `ASSESSMENT_SIGNING_SECRET`, and the intended Groq settings separately for Preview and Production. Use a branch-specific Neon URL and Neon Auth endpoint in Preview. Register each exact preview and production origin with Neon Auth. Keep direct owner credentials and provisioning secrets out of Vercel. Apply schema changes as an operator task before serving traffic. Run lint, TypeScript, Jest, database tests, production build, and authorized browser checks against the intended isolated environment before promotion.

The repository's deployment and production data cutover are separate operations. Historical transfer results, source export tooling, and rollback notes are in the [migration archive](../archive/supabase/). Production changes require the repository owner's deployment process.
