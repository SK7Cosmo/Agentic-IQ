# Data migration

Choose the existing-data workflow when preserving the production Supabase project. Fresh demo initialization is a separate choice for an approved isolated destination. Both workflows require the [Neon setup](../../docs/NEON_OPERATIONS.md) first.

## Mode A — preserve existing data

1. Set `SUPABASE_SOURCE_DATABASE_URL` only in the operator environment. Use a direct PostgreSQL connection or the port 5432 session pooler for the same Supabase project. The connection must be able to read all application rows and the identity metadata required for count checks. Download the Supabase root certificate, configure `sslmode=verify-full` and `sslrootcert`, and verify the source identity before any writes to the destination. Confirm the source hostname and use an unused file inside `.migration-private/`. Store the snapshot encrypted with restricted filesystem permissions. On Windows, restrict folder access through NTFS permissions. [Supabase TLS instructions](https://supabase.com/docs/guides/platform/ssl-enforcement)
2. Export and validate. The source transaction is a consistent read-only snapshot. The tool checks the known public schema and will stop if it finds additional public tables or columns that could otherwise be lost.

   Node can also load the CA through `NODE_EXTRA_CA_CERTS`. With this approach, keep `sslmode=verify-full` on the URL and omit its `sslrootcert` query parameter. On PowerShell, set `$env:NODE_EXTRA_CA_CERTS = (Resolve-Path -LiteralPath '.migration-private/supabase-root-ca.crt').Path` before running the source commands.

   ```bash
   node --env-file=.env.local --env-file=.migration-private/supabase-cutover.env archive/supabase/scripts/migrate-data.mjs export --source-host db.example.supabase.co --file .migration-private/initial.json
   node --env-file=.env.local --env-file=.migration-private/supabase-cutover.env archive/supabase/scripts/migrate-data.mjs validate --file .migration-private/initial.json
   ```

3. Apply the generated schema to a blank target using its direct connection. Run the import first without `--apply`. It performs all inserts and round-trip checks inside a transaction, then rolls back. Run the same command with `--apply` after reviewing the counts. The tool locks all 11 application tables before checking that they are empty.

   ```bash
   node --env-file=.env.local --env-file=.migration-private/supabase-cutover.env archive/supabase/scripts/migrate-data.mjs import --target-host ep-example.neon.tech --file .migration-private/initial.json
   node --env-file=.env.local --env-file=.migration-private/supabase-cutover.env archive/supabase/scripts/migrate-data.mjs import --target-host ep-example.neon.tech --file .migration-private/initial.json --apply
   ```

4. Keep the JSON count output as the verification report. Compare all 11 source and destination counts. The import validates IDs, reference integrity, duplicate profile emails, and per-table round-trip contents, including stored JSON numbers and sub-millisecond timestamps. Review legacy authentication users without profiles and count mismatches between profile and source Auth email addresses. Decide explicitly which users need account recreation before cutover. Review existing teacher roles and class assignments against the owner’s records before issuing access. The old policies permitted role updates on a user’s own profile.
5. Recreate existing password-based accounts through Neon Auth. Neon documents that Supabase password hashes are incompatible, so account recreation requires a new password chosen by the user. No Auth hashes, provider tokens, or existing sessions are transferred. Enable the Email OTP capability on the target and test code delivery for a staged test user. Users can run the SDK-backed script themselves in a trusted local shell with the read-only Auth endpoint configuration supplied by the operator. They should enter their password and OTP through their shell’s masked prompt. Do not ask users to send passwords or verification codes to an operator. [Neon Supabase migration guide](https://neon.com/docs/auth/migrate/from-supabase) · [Neon Email OTP](https://neon.com/docs/auth/guides/plugins/email-otp)

   ```powershell
   $env:NEON_USER_PASSWORD = Read-Host 'Choose your new password' -MaskInput
   node --env-file-if-exists=.env.local scripts/recreate-neon-user.mjs register --email learner@example.com --name 'Learner' --auth-host ep-example.neonauth.us-east-1.aws.neon.tech
   Remove-Item Env:NEON_USER_PASSWORD
   node --env-file-if-exists=.env.local scripts/recreate-neon-user.mjs request-code --email learner@example.com --auth-host ep-example.neonauth.us-east-1.aws.neon.tech
   $env:NEON_VERIFICATION_CODE = Read-Host 'Neon email verification code' -MaskInput
   node --env-file-if-exists=.env.local scripts/recreate-neon-user.mjs verify --email learner@example.com --auth-host ep-example.neonauth.us-east-1.aws.neon.tech
   Remove-Item Env:NEON_VERIFICATION_CODE
   ```

6. In the Neon Console’s branch Auth user view or the branch’s `neon_auth."user"` table, obtain the verified identity for the legacy profile. Run `db:link` with the retained profile UUID and the exact Neon subject. Omit `--apply` for a rollback-only check. The script requires the same email on a verified Neon identity and rejects replacement of an existing different subject. Reserved demo emails follow the next step. When mailbox ownership or email changes are disputed, stop and resolve the identity with the account owner through a separately verified channel.

   ```bash
   node --env-file=.env.local archive/supabase/scripts/link-neon-identity.mjs --target-host ep-example.neon.tech --profile LEGACY_UUID --subject NEON_SUBJECT --apply
   ```

7. To restore the two existing demo accounts on an imported database, use the dedicated link mode. This marks the reserved application profiles as public-demo identities and leaves imported progress in place. Verify that the demo teacher’s memberships only grant access to demonstration records. The app also filters by demo scope.

   ```bash
   npm run demo:setup -- --target-host ep-example.neon.tech --link-existing-demo --apply
   ```

   If both reserved Supabase users were confirmed but have no application profiles, export a separate private identity manifest. It contains only the two reserved emails, legacy UUIDs, and confirmation flags. The restore mode creates their application profiles with those UUIDs, links the recreated Neon Auth identities, and adds the demo class and learning examples to the imported data.

   ```bash
   node --env-file=.env.local --env-file=.migration-private/supabase-cutover.env archive/supabase/scripts/migrate-data.mjs export-demo-identities --source-host db.example.supabase.co --file .migration-private/demo-identities.json
   npm run demo:setup -- --target-host ep-example.neon.tech --target-branch-id YOUR_BRANCH_ID --link-existing-demo --restore-unprofiled-demo .migration-private/demo-identities.json --apply
   ```

8. At final cutover, stop app writes on Supabase and capture a new snapshot. Use a blank production destination for the final replay or a rehearsed and independently reconciled delta. New snapshots never replace an existing file, and the importer never overwrites a populated destination. Keep the original Supabase database and backup configuration available.

## Mode B — initialize a fresh demo branch

1. Confirm the fresh-demo choice and apply the schema to an isolated branch.
2. Configure the same branch’s Auth URL and a trusted `NEON_AUTH_PROVISION_ORIGIN`. Allow email/password sign-up for the reserved `@agenticiq.demo` identities. Do not require mailbox validation on those reserved sample accounts.
3. Provision and rerun to verify that the row counts and existing progress stay stable. The script verifies both credentials and the same-branch identities. The seeded class, membership, example assessment and revision use stable keys. Existing seeded mastery is retained. An interrupted run can be rerun. Auth accounts created before a failed database transaction are reused on the next run.

   ```bash
   npm run demo:setup -- --target-host ep-example.neon.tech --fresh-demo --apply
   npm run demo:setup -- --target-host ep-example.neon.tech --fresh-demo --apply
   ```

4. Log in using the two documented demo buttons. They are shared accounts, so progress persists across visitors. They have no learner deletion, role-management, class-management, or reset action. Never enroll private real users in a public demo class. The app applies this separation even if a mixed-use enrollment is added in error.

The historical curriculum SQL seeds modules and concepts. It does not supply rows for lessons or questions. The original Learning Atlas lessons, calibration question and constellation remain available as bundled content. Published database lessons are available in addition wherever they exist in data you import.
