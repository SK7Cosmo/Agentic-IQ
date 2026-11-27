#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createAuthClient } from '@neon/auth';
import { argumentsFor, connectionFor, fail, runTransaction } from './migration-db.mjs';

const demoAccounts = [
  { email: 'student@agenticiq.demo', password: 'AgenticIQ_Student2026!', name: 'Alex Rivera', role: 'student' },
  { email: 'teacher@agenticiq.demo', password: 'AgenticIQ_Teacher2026!', name: 'Dr. Evelyn Reed', role: 'teacher' },
];

const distribution = [
  ['token', 88, 'mastered'], ['context window', 75, 'proficient'], ['attention', 62, 'proficient'],
  ['prompt', 55, 'developing'], ['hallucination', 45, 'developing'], ['llm vs', 30, 'developing'],
  ['ai agent', 35, 'developing'], ['tools and tool', 20, 'beginner'], ['autonomy', 10, 'beginner'],
  ['execution loop', 5, 'beginner'],
];

async function readLegacyDemoIds(file) {
  if (!file) return new Map();
  let records;
  try {
    records = JSON.parse(await readFile(file, 'utf8'));
  } catch {
    throw new Error('Could not read the verified legacy demo identity manifest');
  }
  const isUuid = value => typeof value === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
  if (!Array.isArray(records) || records.length !== demoAccounts.length ||
      records.some(record => record?.verified !== true || !isUuid(record.id))) {
    throw new Error('The manifest must contain two confirmed legacy demo IDs');
  }
  const ids = new Map(records.map(record => [record.email, record.id]));
  if (new Set(ids.values()).size !== demoAccounts.length || demoAccounts.some(account => !ids.has(account.email))) {
    throw new Error('The manifest must contain the two reserved demo identities');
  }
  return ids;
}

export async function seedProgress(db, student, teacher) {
  const classId = 'a6e610c9-d7bb-4d6b-997e-3267134e2217';
  await db.query(`insert into classes (id, teacher_id, name, description) values ($1, $2, $3, $4)
    on conflict (id) do nothing`, [
    classId, teacher, 'AI & Agentic Systems — Cohort 2026',
    'Advanced curriculum covering LLMs, agent architectures, orchestration, and production deployment.',
  ]);
  await db.query(`insert into class_members (class_id, student_id) values ($1, $2)
    on conflict (class_id, student_id) do nothing`, [classId, student]);

  const { rows: concepts } = await db.query('select id, title, slug from concepts');
  for (const concept of concepts) {
    const match = distribution.find(([fragment]) => concept.title.toLowerCase().includes(fragment));
    if (match) {
      await db.query(`insert into learner_mastery (user_id, concept_id, score, level) values ($1, $2, $3, $4)
        on conflict (user_id, concept_id) do nothing`, [student, concept.id, match[1], match[2]]);
    }
  }
  const concept = concepts.find(row => row.slug === 'agent-llm-vs-agent');
  if (!concept) throw new Error('The demo diagnostic concept is unavailable');
  const misconception = 'An AI agent is simply an LLM with access to the internet.';
  const evaluation = {
    concept: concept.title, score: 30, understanding_level: 'developing',
    misconceptions: [{
      statement: misconception,
      explanation: 'Tool access alone does not make a system an agent. Agentic behavior requires goal-directed execution, decision-making, and context-based action selection.',
    }],
    feedback: 'You identified tool access but missed the goal-directed decision-making aspect.',
    recommended_action: 'Review Agent Execution Loop and Decision-Making concepts.',
  };
  await db.query(`insert into assessment_results
    (id, user_id, concept_title, question_prompt, user_response, score, evaluation, assessed_at)
    values ('377665cc-1b50-41de-8f0b-5b990a5fd5b2', $1, $2, $3, $4, 30, $5::jsonb, now() - interval '2 days')
    on conflict (id) do nothing`, [
    student, concept.title, 'Why does an AI agent need tools and the ability to make decisions?',
    misconception, JSON.stringify(evaluation),
  ]);
  await db.query(`insert into revision_schedule (id, user_id, concept_id, due_date, interval_days)
    values ('e3e895fa-812d-4c35-9945-c5593771eb2e', $1, $2, now() + interval '1 day', 1)
    on conflict (id) do nothing`, [student, concept.id]);
}

async function ensureIdentity(db, auth, account, fetchOptions) {
  const { rows: [existing] } = await db.query('select id::text from neon_auth."user" where lower(email) = $1', [account.email]);
  if (!existing) {
    const { error } = await auth.signUp.email({ email: account.email, name: account.name, password: account.password, fetchOptions });
    if (error) throw new Error('Neon could not create a demo identity. Verify email/password and trusted origin settings.');
  }
  const result = await auth.signIn.email({ email: account.email, password: account.password, fetchOptions });
  if (result.error || !result.data?.user?.id) {
    throw new Error('Demo sign-in failed. Verify that the reserved account accepts the documented password.');
  }
  const subject = result.data.user.id;
  const { rowCount } = await db.query('select 1 from neon_auth."user" where id::text = $1 and lower(email) = $2',
    [subject, account.email]);
  if (rowCount !== 1) throw new Error('The Auth URL and direct database must point to the same branch');
  return subject;
}

async function main() {
  const { values } = argumentsFor({
    'target-host': { type: 'string' }, 'fresh-demo': { type: 'boolean' }, 'link-existing-demo': { type: 'boolean' },
    'target-branch-id': { type: 'string' }, 'restore-unprofiled-demo': { type: 'string' },
    apply: { type: 'boolean' },
  });
  const fresh = Boolean(values['fresh-demo']);
  if (fresh === Boolean(values['link-existing-demo']) || !values.apply) {
    throw new Error('Specify --fresh-demo or --link-existing-demo, and --apply');
  }
  if (fresh && values['restore-unprofiled-demo']) {
    throw new Error('Legacy demo restoration requires --link-existing-demo');
  }
  const legacyIds = await readLegacyDemoIds(values['restore-unprofiled-demo']);
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const origin = process.env.NEON_AUTH_PROVISION_ORIGIN;
  if (!baseUrl || new URL(baseUrl).protocol !== 'https:' || !origin || new URL(origin).origin !== origin) {
    throw new Error('A valid NEON_AUTH_BASE_URL and trusted NEON_AUTH_PROVISION_ORIGIN are required');
  }
  const client = connectionFor('DATABASE_URL_UNPOOLED', values['target-host']);
  const auth = createAuthClient(baseUrl);
  const fetchOptions = { headers: { origin } };

  await runTransaction(client, 'BEGIN', true, async db => {
    const { rows: [target] } = await db.query(`select current_setting('neon.branch_id', true) as branch,
      current_setting('neon.endpoint_id', true) as endpoint`);
    if (target.endpoint !== new URL(baseUrl).hostname.split('.')[0] ||
        (values['target-branch-id'] && target.branch !== values['target-branch-id'])) {
      throw new Error('The verified database and Auth service must use the same destination compute');
    }
    await db.query("select pg_advisory_xact_lock(hashtext('agentic-iq-demo-provisioning'))");
    const reservedEmails = demoAccounts.map(account => account.email);
    if (fresh) {
      const { rowCount } = await db.query('select 1 from profiles where not is_demo or not (email = any($1::text[])) limit 1',
        [reservedEmails]);
      if (rowCount) throw new Error('Fresh demo initialization requires a blank or existing demo-only destination');
      for (const seed of ['seed.sql', 'seed_concepts.sql']) {
        await db.query(await readFile(new URL('./seeds/' + seed, import.meta.url), 'utf8'));
      }
    }

    const profiles = {};
    for (const account of demoAccounts) {
      const legacyId = legacyIds.get(account.email);
      const { rows: [profile] } = await db.query('select id, role, auth_subject from profiles where email = $1 for update',
        [account.email]);
      if ((!fresh && !profile && !legacyId) ||
          (profile && (profile.role !== account.role || (legacyId && profile.id !== legacyId)))) {
        throw new Error('The reserved application profile is missing or conflicts with the expected role or legacy ID');
      }
      const subject = await ensureIdentity(db, auth, account, fetchOptions);
      if (profile) {
        if (profile.auth_subject && profile.auth_subject !== subject) throw new Error('A demo profile already has a different identity');
        await db.query('update profiles set auth_subject = $1, is_demo = true where id = $2', [subject, profile.id]);
        profiles[account.role] = profile.id;
      } else {
        const { rows: [created] } = await db.query(`insert into profiles (id, email, full_name, role, auth_subject, is_demo)
          values (coalesce($1::uuid, gen_random_uuid()), $2, $3, $4, $5, true) returning id`,
        [legacyId ?? null, account.email, account.name, account.role, subject]);
        profiles[account.role] = created.id;
      }
    }

    if (fresh || legacyIds.size) await seedProgress(db, profiles.student, profiles.teacher);
  });
  console.log(JSON.stringify({
    mode: fresh ? 'fresh-demo' : 'link-existing-demo', restoredLegacyProfiles: legacyIds.size,
    accounts: demoAccounts.length, committed: true,
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch(fail);
