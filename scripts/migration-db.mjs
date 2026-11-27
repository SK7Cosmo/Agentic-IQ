import { Client } from 'pg';
import { parseArgs } from 'node:util';

export const tableColumns = {
  profiles: 'id email full_name role avatar_url created_at updated_at',
  modules: 'id title description order_index icon created_at',
  concepts: 'id module_id title description order_index prerequisites created_at slug',
  lessons: 'id concept_id title content reading_time_mins order_index created_at',
  questions: 'id concept_id type prompt options correct_answer explanation created_at',
  learner_mastery: 'id user_id concept_id score level last_assessed_at created_at',
  assessment_attempts: 'id user_id concept_id question_id user_response is_correct score ai_evaluation misconceptions status created_at',
  assessment_results: 'id user_id concept_title question_prompt user_response score evaluation assessed_at created_at',
  revision_schedule: 'id user_id concept_id due_date interval_days status created_at',
  classes: 'id teacher_id name description created_at',
  class_members: 'id class_id student_id joined_at',
};

export function argumentsFor(options) {
  return parseArgs({ options, allowPositionals: true });
}

export function connectionFor(key, expectedHost) {
  const connectionString = process.env[key];
  if (!connectionString || !expectedHost) throw new Error(`${key} and an explicit host are required`);
  const target = new URL(connectionString);
  if (target.hostname !== expectedHost || target.hostname.includes('-pooler')) {
    throw new Error('Connection host differs from the confirmed direct database host');
  }
  if (!['127.0.0.1', 'localhost'].includes(target.hostname) &&
      !['require', 'verify-full', 'verify-ca'].includes(target.searchParams.get('sslmode'))) {
    throw new Error('Remote connection must require TLS');
  }
  return new Client({ connectionString, connectionTimeoutMillis: 15_000, application_name: 'agentic-iq-migration' });
}

export async function runTransaction(client, begin, commit, action) {
  let started = false;
  try {
    await client.connect();
    await client.query(begin);
    started = true;
    await client.query("SET LOCAL TIME ZONE 'UTC'; SET LOCAL row_security = off");
    const outcome = await action(client);
    await client.query(commit ? 'COMMIT' : 'ROLLBACK');
    return outcome;
  } catch (error) {
    if (started) await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

export function fail(error) {
  const message = error.code
    ? `Migration failed (${error.code}). Verify the target configuration and database constraints.`
    : error.message;
  console.error(message);
  process.exitCode = 1;
}
