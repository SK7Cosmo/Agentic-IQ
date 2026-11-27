# Rollback

Before cutover, record the previous Vercel deployment ID, the source and destination endpoints, the source snapshot timestamp, the migration report, and the number of mapped users. Keep the previous Supabase runtime credentials in the operator’s secret manager and keep the prior deployment available for rollback.

## Before Neon has received production writes

Stop traffic to the staged application, preserve Neon for diagnosis, and continue serving the prior Supabase deployment. If production was briefly switched, verify from both databases that no application writes were accepted through Neon before restoring the earlier deployment.

## After Neon has received production writes

1. Freeze application writes on both systems. Record the exact freeze time and protect snapshots from both databases. Keep the live Neon database and an encrypted snapshot. Export the compatible application fields for reconciliation as follows.

   ```bash
   node --env-file=.env.local --env-file=.migration-private/supabase-cutover.env archive/supabase/scripts/migrate-data.mjs export-neon --source-host ep-example.neon.tech --file .migration-private/neon-rollback.json
   node --env-file=.env.local --env-file=.migration-private/supabase-cutover.env archive/supabase/scripts/migrate-data.mjs validate --file .migration-private/neon-rollback.json
   ```

2. Compare the final source snapshot with Neon’s rollback snapshot by table and UUID. Review newly written or changed `assessment_results`, `assessment_attempts`, `learner_mastery`, and `revision_schedule` first. Include any newly provisioned profiles, curriculum, classes, and memberships. Save the original Neon snapshot separately so the server-only mastery outcome metadata remains available for future investigation.
3. Rehearse the merge into an isolated Supabase clone. Preserve IDs and timestamps. Insert newly recorded assessments once by primary key. Merge mastery using the learner/concept key and audit timestamps against the final old-system snapshot so a stale row cannot overwrite a newer score. Reconcile revision rows by ID and check for duplicate pending schedules. Resolve profile or curriculum IDs before inserting dependent records. A previously unmapped or newly issued Neon identity needs a reviewed Supabase account mapping before its dependent rows can be replayed. Auth sessions and passwords are provider-specific.
4. Compare row and delta counts by table, validate foreign keys, test authorization, and validate representative learner histories in the clone. The fresh destination importer deliberately refuses populated databases. Have the owner approve the reconciled changeset and the rollback before applying anything to production.
5. Only after replay and verification, restore the previous deployment using Vercel’s rollback action and reopen writes. When replay is still incomplete, maintain the write freeze and preserve both copies. Record the resulting counts, known conflicts and resolution, and deployment IDs. [Vercel Instant Rollback](https://vercel.com/docs/deployments/instant-rollback)
