import assert from 'node:assert/strict';
import { Client } from 'pg';
import { argumentsFor, fail, runTransaction } from './migration-db.mjs';

async function main() {
  const { values } = argumentsFor({ 'target-host': { type: 'string' } });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !values['target-host'] || new URL(connectionString).hostname !== values['target-host']) {
    throw new Error('DATABASE_URL and an explicit runtime database host must match');
  }
  const client = new Client({ connectionString, connectionTimeoutMillis: 15_000 });
  await runTransaction(client, 'BEGIN READ ONLY', false, async db => {
    await db.query('SET LOCAL row_security = on');
    const { rows: [permissions] } = await db.query(`select
      (select rolsuper or rolbypassrls from pg_roles where rolname = current_user) as bypass,
      exists (select 1 from pg_class where oid = 'public.profiles'::regclass and pg_has_role(relowner, 'USAGE')) as owner,
      row_security_active('public.profiles') and row_security_active('public.learner_mastery')
        and row_security_active('public.assessment_results') and row_security_active('public.revision_schedule') as rls,
      has_table_privilege(current_user, 'public.profiles', 'INSERT, UPDATE, DELETE') as write_profiles,
      has_table_privilege(current_user, 'public.classes', 'INSERT, UPDATE, DELETE') as write_classes,
      has_column_privilege(current_user, 'public.questions', 'correct_answer', 'SELECT') as read_answers`);
    assert.deepEqual(permissions, {
      bypass: false, owner: false, rls: true, write_profiles: false, write_classes: false, read_answers: false,
    }, 'Runtime role grants or RLS do not match the intended configuration');
    for (const table of ['profiles', 'classes', 'learner_mastery', 'assessment_results', 'revision_schedule']) {
      const { rowCount } = await db.query(`select 1 from public.${table} limit 1`);
      assert.equal(rowCount, 0, 'Private data is visible without an application identity');
    }
    await db.query('select id, prerequisites from public.concepts order by order_index limit 1');
  });
  console.log('Runtime role, RLS, and curriculum query verified');
}

main().catch(fail);
