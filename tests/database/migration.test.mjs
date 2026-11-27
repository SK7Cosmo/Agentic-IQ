import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { insert, snapshot, validate } from '../../archive/supabase/scripts/migrate-data.mjs';
import { seedProgress } from '../../scripts/setup-demo-accounts.mjs';

const fixture = {
  student: '7b795fc4-1f29-4c44-b6b2-d0cea80b198b', teacher: '853696bf-cc45-488a-a41d-a9d712a67d97',
  other: 'e788f03b-d82c-4518-a75f-16f71ec2f86e', demo: 'b36ff219-e05e-43dc-9be6-0a01effbe3e1',
  concept: 'dfcb42b3-2107-4e11-93be-187ebee37096', class: '963324de-1294-489a-857a-6d52f1ab2267',
};
const databases = [];

async function loadSql(db, relativePath) {
  await db.exec(await readFile(new URL('../../' + relativePath, import.meta.url), 'utf8'));
}

async function freshDb() {
  const db = new PGlite();
  databases.push(db);
  await loadSql(db, 'drizzle/0000_application_schema.sql');
  await loadSql(db, 'drizzle/0001_runtime_authorization.sql');
  await db.exec('CREATE ROLE agentic_iq_runtime NOLOGIN NOBYPASSRLS');
  await loadSql(db, 'scripts/runtime-grants.sql');
  return db;
}

let db;
before(async () => {
  db = await freshDb();
  for (const [role, id] of Object.entries(fixture).slice(0, 4)) {
    await db.query('insert into profiles (id, email, full_name, role, auth_subject, is_demo) values ($1,$2,$3,$4,$5,$6)',
      [id, role + '@example.net', role, role === 'teacher' ? 'teacher' : 'student', 'neon-' + role, role === 'demo']);
  }
  await db.exec(`insert into modules (title, description, order_index) values ('Foundations', 'Overview', 1);
    insert into concepts (id, module_id, title, description, order_index, prerequisites)
    select '${fixture.concept}', id, 'Recall', 'Description', 1, '["first"]' from modules;
    insert into classes (id, teacher_id, name) values ('${fixture.class}', '${fixture.teacher}', 'Class');
    insert into class_members (class_id, student_id) values
    ('${fixture.class}', '${fixture.student}'), ('${fixture.class}', '${fixture.demo}');
    insert into learner_mastery (user_id, concept_id, score) values
    ('${fixture.student}', '${fixture.concept}', 65), ('${fixture.other}', '${fixture.concept}', 75),
    ('${fixture.demo}', '${fixture.concept}', 85);
    insert into assessment_results (user_id, concept_title, user_response, score, evaluation, assessed_at)
    values ('${fixture.student}', 'Recall', 'Synthetic response', 65, '{"value": 99999999999999999999.1}',
    '2025-08-21T00:00:00.123456Z');
    insert into revision_schedule (user_id, concept_id, due_date) values
    ('${fixture.student}', '${fixture.concept}', now() + interval '1 day');
    insert into questions (concept_id, type, prompt, correct_answer, explanation)
    values ('${fixture.concept}', 'mcq', 'Prompt', 'Answer key', 'Explanation');`);
});
after(async () => {
  await Promise.all(databases.map(database => database.close()));
});

function runtime(profile, role, action) {
  return db.transaction(async tx => {
    await tx.exec('SET LOCAL ROLE agentic_iq_runtime');
    if (profile) {
      await tx.query(`select set_config('agentic_iq.profile_id', $1, true),
        set_config('agentic_iq.role', $2, true), set_config('agentic_iq.demo', 'false', true)`, [profile, role]);
    }
    return action(tx);
  });
}

test('generated schema, prerequisites and curriculum ordering are available', async () => {
  const { rows } = await runtime(null, null, tx => tx.query(`select title, prerequisites from concepts order by order_index`));
  assert.deepEqual(rows, [{ title: 'Recall', prerequisites: ['first'] }]);
});

test('session-to-profile lookup is scoped to the transaction', async () => {
  const result = await runtime(null, null, async tx => {
    await tx.query("select set_config('agentic_iq.auth_subject', $1, true)", ['neon-student']);
    return tx.query('select id, role from profiles');
  });
  assert.deepEqual(result.rows, [{ id: fixture.student, role: 'student' }]);
  assert.deepEqual((await runtime(null, null, tx => tx.query('select id from profiles'))).rows, []);
});

test('students can access their own mastery, results and revisions', async () => {
  const rows = await runtime(fixture.student, 'student', async tx => {
    const mastery = await tx.query('select user_id from learner_mastery');
    const history = await tx.query('select user_id from assessment_results');
    const revisions = await tx.query('select user_id from revision_schedule');
    return [...mastery.rows, ...history.rows, ...revisions.rows];
  });
  assert.deepEqual(rows.map(row => row.user_id), [fixture.student, fixture.student, fixture.student]);
});

test('students cannot mutate another learner or grant themselves roles', async () => {
  const other = await runtime(fixture.student, 'student', tx => tx.query(
    'update learner_mastery set score = 100 where user_id = $1 returning id', [fixture.other]));
  assert.deepEqual(other.rows, []);
  await assert.rejects(runtime(fixture.student, 'student', tx => tx.query(
    "insert into assessment_results (user_id, concept_title, user_response) values ($1, 'x', 'x')", [fixture.other])),
  /row-level security/);
  await assert.rejects(runtime(fixture.student, 'student', tx => tx.exec("update profiles set role = 'teacher'")),
    /permission denied/);
});

test('only assigned learners in the same demo scope are visible to the teacher', async () => {
  const result = await runtime(fixture.teacher, 'teacher', async tx => {
    const profiles = await tx.query('select id from profiles');
    const scores = await tx.query('select user_id from learner_mastery');
    const membership = await tx.query('select id from classes');
    return { profiles: profiles.rows, scores: scores.rows, membership: membership.rows };
  });
  assert.deepEqual(result, {
    profiles: [{ id: fixture.student }], scores: [{ user_id: fixture.student }], membership: [{ id: fixture.class }],
  });
  assert.deepEqual((await runtime(fixture.other, 'teacher', tx => tx.query('select id from classes'))).rows, []);
  await assert.rejects(runtime(fixture.teacher, 'teacher', tx => tx.query(
    "insert into assessment_results (user_id, concept_title, user_response) values ($1, 'x', 'x')", [fixture.student])),
  /row-level security/);
});

test('bound parameters stay literal and the runtime role cannot read answer keys', async () => {
  const literal = await runtime(null, null, tx => tx.query('select prompt from questions where prompt = $1',
    ["' OR 1=1 --"]));
  assert.deepEqual(literal.rows, []);
  await assert.rejects(runtime(null, null, tx => tx.query('select correct_answer from questions')), /permission denied/);
});

test('score and foreign key checks roll back a partial transaction', async () => {
  await assert.rejects(db.transaction(async tx => {
    await tx.query("update learner_mastery set score = 90 where user_id = $1", [fixture.student]);
    await tx.query("update learner_mastery set score = 101 where user_id = $1", [fixture.student]);
  }), /check constraint/);
  await assert.rejects(db.query("insert into lessons (concept_id, title, content, order_index) values ($1,'x','x',1)",
    [fixture.student]), /foreign key/);
  assert.equal((await db.query('select score from learner_mastery where user_id = $1', [fixture.student])).rows[0].score, 65);
});

test('snapshot import preserves IDs, row counts, timestamps, and JSONB precision', async () => {
  const destination = await freshDb();
  const original = await snapshot(db);
  const count = await destination.transaction(tx => insert(tx, original));
  assert.deepEqual(count, validate(original));
  assert.deepEqual(await snapshot(destination), original);
  await assert.rejects(destination.transaction(tx => insert(tx, original)), /Destination contains application rows/);
});

test('snapshot validation rejects orphaned and duplicate identities', async () => {
  const original = await snapshot(db);
  const duplicated = { ...original, profiles: [...original.profiles, original.profiles[0]] };
  assert.throws(() => validate(duplicated), /duplicate IDs/);
  const orphaned = { ...original, profiles: [] };
  assert.throws(() => validate(orphaned), /Orphaned/);
});

test('the original curriculum fixtures and the Neon demo records seed twice without duplicates', async () => {
  const clean = await freshDb();
  await clean.query(`insert into profiles (id, email, full_name, role) values
    ($1,'demo-student@example.net','Demo student','student'), ($2,'demo-teacher@example.net','Demo teacher','teacher')`,
  [fixture.student, fixture.teacher]);
  async function seed() {
    await loadSql(clean, 'scripts/seeds/seed.sql');
    await loadSql(clean, 'scripts/seeds/seed_concepts.sql');
    await seedProgress(clean, fixture.student, fixture.teacher);
  }
  await seed();
  const first = await snapshot(clean);
  await seed();
  const second = await snapshot(clean);
  assert.deepEqual(second, first);
  assert.equal(validate(second).assessment_results, 1);
  assert.equal(validate(second).revision_schedule, 1);
  assert.equal(validate(second).class_members, 1);
});
