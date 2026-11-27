# Historical Neon migration rehearsal report

This is an archived record of the 27 November 2026 rehearsal, not current setup documentation. Transfer operators and legacy DDL are retained here only for audit history and a separately approved rollback/cutover. The active application uses Neon Auth, Neon PostgreSQL, and Drizzle.

The existing-data rehearsal imported the Supabase snapshot into the authorized Neon branch. The local application passed authenticated integration tests against that branch. Production cutover and deployment verification remain separate. All database writes were confined to the rehearsal branch, and there were no Vercel changes or Git pushes.

## Existing-data rehearsal — 27 November 2026

The direct Neon connection, its corresponding pooler, and the Auth endpoint were checked before any database writes. Read-only PostgreSQL queries reported project `divine-pond-78095335`, branch ID `br-lingering-sun-bijpizod` (the supplied rehearsal destination), and compute `ep-solitary-violet-bi5g80f5`. The rehearsal branch started with zero application tables, Auth users, and runtime roles. The managed Auth schema stores its user ID as UUID. The Auth endpoint accepted `http://localhost:3100` as a trusted origin.

| Check | Status | Actual result |
| --- | --- | --- |
| Supabase TLS endpoint identity | PASS | The source hostname matches the existing application’s Supabase project reference. Its TLS chain and hostname verified against Supabase’s published root. The CA is available in the ignored operator directory. [Supabase TLS instructions](https://supabase.com/docs/guides/platform/ssl-enforcement) |
| Source PostgreSQL authentication and read-only inventory | PASS | The initial placeholder returned `28P01`, and the Data API returned HTTP 403 during troubleshooting. The updated PostgreSQL URL passed TLS and authenticated as the verified Supabase source. The exporter used repeatable-read, read-only transactions. |
| Neon branch and matching pooled endpoint | PASS | TLS-verified SQL reported the expected branch ID and project on both routes. |
| Local runtime environment and `npm run test:neon` | PASS | The old pooled URL pointed at another compute and was left unused. The corrected ignored environment uses the verified pooler and the newly created `agentic_iq_runtime` login. The role check confirmed RLS and restricted privileges. The local signing secret and Auth provisioning origin were configured. |
| Neon Auth reachability and branch match | PASS | The Auth host shares the verified compute ID. Both demo users signed in with the documented credentials. The session and role checks ran through the local production build. |
| Schema migration and existing-data transfer | PASS | Applied two Drizzle migrations. The dry run rolled back, then the committed import matched the complete source snapshot. A preliminary foreign-key assertion used the wrong expected count. The independent read-only verification used the generated schema and confirmed all 14 keys were validated. |
| Auth identity inventory and linking | PASS | The source had exactly two confirmed Auth identities, both reserved demo users without application profiles. Their legacy UUIDs were preserved in the newly created application profiles and mapped to the recreated Neon Auth identities. No password hashes or old sessions were transferred. |
| Demo provisioning and idempotency | PASS | Ran existing-data demo restoration twice. The two Neon users and two profile mappings were stable. The second run produced identical application rows. Imported curriculum was checked byte-for-byte after both runs. |
| `db:transfer export-demo-identities` | PASS | Verified its read-only export of the two reserved legacy identities against the initial source identity inventory. |
| Groq model and credential preflight | PASS | The read-only models endpoint returned HTTP 200 and listed the configured model. |
| Live Groq structured evaluation and tutor | PASS | A standalone synthetic evaluation returned the expected contract. Playwright exercised the real evaluation and tutor endpoints through the local app. The diagnostic saved the result and reloaded the updated mastery. |
| Local security and persistence regression checks | PASS | `npm test` passed 26 tests. `npm run test:db` passed 10 tests. The database suite uses synthetic data in PGlite. |
| Playwright with live services | PASS | Seven of seven checks passed using installed Edge and the local production server, including desktop and mobile navigation, both demo sign-ins, logout, session tampering, protected routes, the tutor, and assessment persistence. |
| Live authorization and post-browser verification | PASS | A rollback-only Neon transaction proved student ownership, teacher class scope, demo/private isolation, and rejected unauthorized writes under the runtime role. An independent read confirmed the single browser assessment, the corresponding stored mastery score, and zero persisted authorization fixtures. |
| Post-idle sign-in and compute startup | PASS | After more than five minutes without rehearsal traffic, a separate authenticated Student Playwright smoke test passed. PostgreSQL reported a new compute start during that run. The final sample came 371 seconds after the preceding database check. |
| `npm run build` | PASS | Production build succeeded with Google Fonts access. |
| Rehearsal build asset security scan | PASS | Scanned 22 browser assets for configured secret values, database passwords and server-only variable names. None matched. |
| Vercel and production operations | NOT RUN | Scope was limited to the local checkout, read-only source access, and the rehearsal destination. |

### Snapshot and demo records

| Table | Read-only Supabase snapshot | Neon immediately after import | Neon after demo provisioning twice |
| --- | ---: | ---: | ---: |
| `profiles` | 0 | 0 | 2 |
| `modules` | 6 | 6 | 6 |
| `concepts` | 35 | 35 | 35 |
| `lessons` | 0 | 0 | 0 |
| `questions` | 0 | 0 | 0 |
| `learner_mastery` | 0 | 0 | 10 |
| `assessment_attempts` | 0 | 0 | 0 |
| `assessment_results` | 0 | 0 | 1 |
| `revision_schedule` | 0 | 0 | 1 |
| `classes` | 0 | 0 | 1 |
| `class_members` | 0 | 0 | 1 |

Demo restoration added sample records as a separate step after the existing-data import. The one synthetic Playwright assessment brought the rehearsal result count to two. The operator snapshot and two reserved identity metadata files are stored in the access-restricted, ignored `.migration-private/` directory.

## Architecture and security

| Area | Before | After |
| --- | --- | --- |
| Authentication | Supabase client and proxy sessions with email/metadata role inference | Official Neon Auth Next.js SDK. Provider session validation resolves the opaque subject to a server-managed profile and role. |
| Data access | Supabase queries and browser profile reads | Server-only Drizzle with the Neon serverless WebSocket driver. Runtime uses a pooled login with scoped grants and PostgreSQL row-level policies. |
| Schema | Two Supabase migrations and supplemental curriculum seed DDL | Generated Drizzle migration for all 11 tables, plus explicit RLS SQL. The schema preserves UUIDs, relationships, JSONB, enums, checks, timestamps, cascades, and the seed indexes. |
| Assessment | Separate browser-supplied mastery and result writes | The server issues expiring assessment evidence bound to the learner and response. Submit commits the result, mastery and any revision together and stores the outcome for replay-safe retries. |
| Learning and instructor views | Browser profile queries and proof-of-concept fixtures | Actual profile and learning reads run with ownership or class-membership checks. Demo fixtures remain available in their original flows. Published lessons and linked learner data come from Neon. |
| Inference and voice | Groq OpenAI-compatible API and browser speech | Existing models, prompts, inference settings, and speech APIs are retained. |

The new profile fields are `auth_subject` and `is_demo`. The new result field `mastery_update` records the committed transition. The server derives private record ownership from the authenticated profile. Teachers can query their own class members within the same demo scope. Runtime cannot change roles, modify class memberships, delete learning data, or select stored question keys. Mutating APIs validate request origin. Auth and provider failures return sanitized messages. Deleting a managed Auth identity revokes access while leaving the application profile and learning history available for operator review. Cascades within the application schema still apply when an operator deletes an application profile.

The existing endpoint names remain available. Assessment submission now requires `evidence` from the evaluation response. The mastery endpoint reads a committed outcome by `assessmentId`; direct score updates are rejected. Logout uses POST for session invalidation. GET redirects to the login page. Authenticated tutor calls accept only learner and assistant message roles.

## Data transfer and demo accounts

The transfer tool exports an application-only, read-only snapshot and verifies the snapshot against a blank target. It preserves identifiers and checks counts, references, duplicate profile emails, and content round-trips. Verification reports contain aggregate counts. The source credentials and local export directory are excluded from runtime and Git.

Neon’s supported Supabase migration guide says the existing password hashes are incompatible. Account recreation and OTP verification are documented. A separate administrative operation links a verified Neon subject to its existing application UUID. The public demo profiles have a dedicated idempotent workflow and retain the documented credentials. Local validation used synthetic data. [Neon Supabase migration guide](https://neon.com/docs/auth/migrate/from-supabase)

## Files

- **Created database and auth:** `drizzle.config.ts`, both SQL migrations and three metadata files under `drizzle/`, `src/lib/db/{index,schema}.ts`, `src/lib/auth/{authorization,server}.ts`, `src/lib/http.ts`.
- **Created data access and assessment:** `src/lib/diagnostic.ts`, `src/lib/assessments/{evidence,mastery,repository}.ts`, `src/lib/repositories/{classes,curriculum,learning,teacher-view}.ts`.
- **Created application components:** `LoginForm.tsx`, `StudentShell.tsx`, `TeacherShell.tsx`, `DiagnosticAssessment.tsx`, `StudentDashboard.tsx`, `Tutor.tsx`, `Lesson.tsx`, `lesson-fixtures.ts`, `TeacherDashboard.tsx`, `StudentDirectory.tsx`, `StudentDetail.tsx` in their corresponding segments, and `src/app/error.tsx`.
- **Created operator and verification tools:** `scripts/{link-neon-identity,migrate-data,migrate-schema,migration-db,recreate-neon-user,verify-runtime}.mjs`, `scripts/runtime-grants.sql`, `jest.config.cjs`, `playwright.config.ts`, four Jest suites and their server-only stub under `tests/unit/`, the PGlite suite under `tests/database/`, and the Playwright spec and Groq mock under `tests/e2e/`.
- **Created documentation:** the historical documents now in `archive/supabase/` and `docs/architecture/authentication-flow.mmd`.
- **Modified application and tooling:** `src/proxy.ts`, the login page, both role layouts, student dashboard/curriculum/lesson/revisions/tutor/diagnostic routes, teacher dashboard/directory/audit routes, the login/logout/evaluate/submit/mastery/recommendations/tutor APIs, both voice hooks, the inactive landing-page backup attribution, and `scripts/setup-demo-accounts.mjs`.
- **Modified configuration and documentation:** `.env.example`, `.gitignore`, `package.json`, `package-lock.json`, `README.md`, the architecture overview and existing architecture diagrams.
- **Removed runtime files:** `src/lib/supabase/{client,middleware,server}.ts`. Legacy provider migrations are in `archive/supabase/migrations/`; portable demo seeds are in `scripts/seeds/`.

## Dependencies

- Added `@neon/auth` 0.8.2, `@neondatabase/serverless` 1.2.1, Drizzle ORM 0.45.4, `server-only`, and `ws` for older Node.js WebSocket compatibility.
- Added Drizzle Kit 0.31.11, `pg`, `@types/ws`, PGlite 0.5.17, and Playwright 1.65.1 for operator tools and tests. Jest remains in place.
- Removed direct Supabase runtime dependencies. The official Neon SDK still includes `@supabase/auth-js` transitively for its optional compatibility adapter. Application code uses the Neon Next.js integration.
- Patched Next.js and its matching ESLint config from 16.4.3 to 16.4.6 after the npm registry confirmed cache and cookie advisories affecting the original version. The post-update audit cleared the Next.js findings. Stable Drizzle Kit still brings a moderate esbuild tooling advisory. [Next.js cache advisory](https://github.com/advisories/GHSA-vvgp-ww4w-46vf) · [esbuild advisory](https://github.com/advisories/GHSA-67mh-4wv8-2f99)

## Baseline

| Command | Status | Result |
| --- | --- | --- |
| `npm run lint` | FAIL | 19 errors and 85 warnings before migration. |
| `npx --no-install tsc --noEmit --incremental false` | PASS | Retried after the build finished regenerating Next.js types. |
| `npm test` | FAIL | No test files or suites found. |
| `npm run build` | FAIL | The restricted run could not fetch Geist, Geist Mono, or Newsreader from Google Fonts. |

## Local verification before the live rehearsal

| Command or check | Status | Result |
| --- | --- | --- |
| `npm run lint` | PASS | 0 errors and 70 warnings. |
| `npx tsc --noEmit` | PASS | 0 TypeScript errors. |
| `npm test` | PASS | 26 tests in 4 suites. SDK and Groq calls use controlled substitutes in unit tests. A persistence test uses the real Drizzle PostgreSQL query paths on PGlite. |
| `npm run test:db` | PASS | 10 tests. Both SQL migrations ran locally. Verified score/FK checks, runtime-role isolation, JSON/timestamp transfer, and relational demo seeding twice. |
| `npm run db:generate` | PASS | Checked all 11 tables. No SQL regeneration was required. |
| `npm run build` | PASS | Next.js production build succeeded with network access for existing Google Fonts. |
| `$env:E2E_BROWSER_CHANNEL='msedge'; npm run test:e2e` | PASS | 3 local browser tests. 4 authenticated scenarios skipped pending an isolated Neon branch. |
| `git diff --check` and browser-bundle secret scan | PASS | No whitespace defects. No configured secret values or server-only variable names detected across 22 browser assets. |
| `npm audit --omit=dev --json --fetch-retries=0` | FAIL | Registry reports four moderate entries from the Drizzle Kit/esbuild tooling dependency chain. No findings for Next.js 16.4.6. |

## External verification and readiness

| Required check | Status | Next requirement |
| --- | --- | --- |
| Supabase source export and live Neon data import | PASS | The rehearsal section records the exact counts and the live verification. |
| Neon Auth demo login, logout, and tampered session rejection | PASS | Verified through Playwright on the rehearsal branch. Expired sessions are covered by local tests using a controlled clock and SDK response. |
| Live PostgreSQL role, migrations and provisioning twice | PASS | Verified against the isolated rehearsal pooler and direct endpoint. |
| Real Groq including end-to-end diagnostic and tutor | PASS | Authenticated Playwright exercised the production app with real Groq. |
| Vercel preview and browser voice behavior | NOT RUN | Stage a preview with approved configuration and exercise the real browser workflows. |
| Neon post-idle startup and application access | PASS | The post-idle browser check signed in and read the application on a newly started rehearsal compute. The observed startup time is the evidence for this check. |
| Production cutover and rollback rehearsal | NOT RUN | Obtain approval, stage the final write freeze and verify a reconciled rollback on a clone. |

The original roster and atlas included bundled demonstration content. Curricular fixtures and the constellation still provide that experience. Instructor fixture profiles remain restricted to demo sessions. Instructor drill controls that were present as prototype UI retain that behavior. A fresh seed contains the existing curriculum module and concept rows and does not synthesize published lesson or question rows. Authenticated real-user views depend on actual imported or provisioned records.

Current Neon setup and deployment configuration are documented in `docs/NEON_OPERATIONS.md`. Historical transfer and rollback procedures are retained in this archive. The live provider also needs verification of the SDK package’s transitive Better Fetch peer-version warning observed during installation.

Suggested commit message

`Migrate Agentic IQ to Neon PostgreSQL and Neon Auth`
