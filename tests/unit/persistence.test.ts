import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { findViewer } from '@/lib/auth/authorization';
import { issueEvidence, verifyEvidence } from '@/lib/assessments/evidence';
import { recordAssessment, readMasteryUpdate } from '@/lib/assessments/repository';
import { diagnostic, type Evaluation } from '@/lib/diagnostic';
import { getDb } from '@/lib/db';

jest.mock('@/lib/db', () => ({ getDb: jest.fn() }));
jest.mock('@/lib/auth/server', () => ({}));
jest.mock('@neon/auth/server', () => ({ NEON_AUTH_SESSION_COOKIE_NAME: '__Secure-neon-auth.session_token' }));

const student = 'be88bb7c-2608-4752-8ea8-362ed7b5e3fc';
const concept = 'a1fc9db3-f17c-4e01-92c0-b80b398ed22a';
const response = 'Agents use tools and observe results.';
const evaluation: Evaluation = {
  concept: diagnostic.concept, score: 50, confidence: 0.9, understanding_level: 'developing',
  correct_points: ['Tool access'], missing_points: [], misconceptions: [], feedback: 'Feedback', recommended_action: 'Review',
};

let database: PGlite;
beforeAll(async () => {
  process.env.ASSESSMENT_SIGNING_SECRET = 'unit-test-key-generated-for-evidence-testing';
  database = new PGlite();
  for (const file of ['drizzle/0000_application_schema.sql', 'drizzle/0001_runtime_authorization.sql']) {
    await database.exec(readFileSync(file, 'utf8'));
  }
  await database.exec('create role agentic_iq_runtime nologin nobypassrls');
  await database.exec(readFileSync('scripts/runtime-grants.sql', 'utf8'));
  await database.exec(`insert into profiles (id, email, full_name, auth_subject) values
    ('${student}', 'learner@example.test', 'Learner', 'neon-student');
    insert into modules (title, description, order_index) values ('Module', 'Description', 1);
    insert into concepts (id, module_id, title, description, order_index)
    select '${concept}', id, 'Concept', 'Description', 1 from modules;`);
  await database.exec('set role agentic_iq_runtime');
  (getDb as jest.Mock).mockReturnValue(drizzle(database));
});

afterAll(async () => {
  delete process.env.ASSESSMENT_SIGNING_SECRET;
  await database?.close();
});

test('recording uses real Drizzle queries and stores one result, mastery change, and revision on retry', async () => {
  const viewer = await findViewer('neon-student');
  expect(viewer?.id).toBe(student);
  if (!viewer) throw new Error('Missing test profile');
  const receipt = issueEvidence(student, concept, response, evaluation);
  const evidence = verifyEvidence(receipt.evidence, student, response);
  const first = await recordAssessment(viewer, evidence, response);
  expect(first).toMatchObject({ masteryUpdated: true, finalScore: 32 });
  expect(await recordAssessment(viewer, evidence, response)).toEqual(first);
  expect(await readMasteryUpdate(viewer, receipt.assessmentId)).toEqual(first);
  const counts = await database.transaction(async tx => {
    await tx.exec("select set_config('agentic_iq.profile_id', '" + student + "', true), set_config('agentic_iq.role', 'student', true)");
    return tx.query(`select
      (select count(*)::int from assessment_results) as results,
      (select count(*)::int from learner_mastery) as mastery,
      (select count(*)::int from revision_schedule) as revisions`);
  });
  expect(counts.rows).toEqual([{ results: 1, mastery: 1, revisions: 1 }]);
});
