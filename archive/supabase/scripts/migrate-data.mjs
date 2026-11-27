import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { argumentsFor, connectionFor, fail, runTransaction, tableColumns } from '../../../scripts/migration-db.mjs';

const tables = Object.keys(tableColumns);
const references = {
  concepts: { module_id: 'modules' },
  lessons: { concept_id: 'concepts' },
  questions: { concept_id: 'concepts' },
  learner_mastery: { user_id: 'profiles', concept_id: 'concepts' },
  assessment_attempts: { user_id: 'profiles', concept_id: 'concepts', question_id: 'questions' },
  assessment_results: { user_id: 'profiles' },
  revision_schedule: { user_id: 'profiles', concept_id: 'concepts' },
  classes: { teacher_id: 'profiles' },
  class_members: { class_id: 'classes', student_id: 'profiles' },
};

function privateFile(file) {
  const root = resolve('.migration-private');
  const path = resolve(file ?? '');
  const subpath = relative(root, path);
  if (!subpath || subpath === '..' || subpath.startsWith('..' + sep) || resolve(root, subpath) !== path) {
    throw new Error('Put the snapshot inside the ignored .migration-private directory');
  }
  return path;
}

export async function snapshot(client, source = false) {
  const data = {};
  const { rows: publicTables } = await client.query(`select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'`);
  if (source && publicTables.some(row => !tables.includes(row.table_name))) {
    throw new Error('Unexpected public source tables. Review the actual schema before exporting.');
  }
  for (const table of tables) {
    const columns = tableColumns[table].split(' ');
    if (source) {
      const { rows } = await client.query(`select column_name from information_schema.columns
        where table_schema = 'public' and table_name = $1`, [table]);
      if (rows.some(row => !columns.includes(row.column_name))) {
        throw new Error(`Unexpected columns in source table ${table}. Review the actual schema before exporting.`);
      }
    }
    const selectColumns = columns.map(column => source && table === 'concepts' && column === 'slug'
      ? "(to_jsonb(source)->>'slug') as slug" : column).join(', ');
    const { rows } = await client.query(`select to_jsonb(data)::text as record from
      (select ${selectColumns} from public.${table} as source order by id) data order by data.id`);
    data[table] = rows.map(row => row.record);
  }
  return data;
}

export function validate(data) {
  const ids = {};
  const counts = {};
  for (const table of tables) {
    if (!Array.isArray(data?.[table])) throw new Error(`Missing snapshot table ${table}`);
    const rows = data[table].map(record => {
      try { return JSON.parse(record); } catch { throw new Error(`Invalid snapshot records in ${table}`); }
    });
    ids[table] = new Set(rows.map(row => row.id));
    if (rows.length !== ids[table].size || rows.some(row => typeof row.id !== 'string')) {
      throw new Error(`Missing or duplicate IDs in ${table}`);
    }
    if (table === 'profiles') {
      const emails = new Set(rows.map(row => String(row.email).toLowerCase()));
      if (emails.size !== rows.length) throw new Error('Duplicate profile emails require operator review');
    }
    for (const row of rows) {
      for (const [column, target] of Object.entries(references[table] ?? {})) {
        if (!ids[target].has(row[column])) throw new Error(`Orphaned ${table}.${column} reference`);
      }
    }
    counts[table] = rows.length;
  }
  return counts;
}

export async function insert(client, data) {
  await client.query(`lock table ${tables.map(table => 'public.' + table).join(', ')} in access exclusive mode`);
  const counts = validate(await snapshot(client));
  if (Object.values(counts).some(Boolean)) throw new Error('Destination contains application rows. Use a blank destination.');
  for (const table of tables) {
    const columns = tableColumns[table].split(' ').join(', ');
    // Use database-side JSON conversion to preserve original numeric and timestamp precision.
    await client.query(`insert into public.${table} (${columns})
      select ${columns} from jsonb_populate_recordset(null::public.${table}, $1::jsonb)`,
    ['[' + data[table].join(',') + ']']);
  }
  const imported = await snapshot(client);
  for (const table of tables) {
    if (JSON.stringify(imported[table]) !== JSON.stringify(data[table])) {
      throw new Error(`Snapshot round-trip differs for ${table}`);
    }
  }
  return validate(imported);
}

async function main() {
  const { values, positionals: [mode] } = argumentsFor({
    file: { type: 'string' }, 'source-host': { type: 'string' }, 'target-host': { type: 'string' }, apply: { type: 'boolean' },
  });
  if (!['export', 'export-neon', 'export-demo-identities', 'validate', 'import'].includes(mode)) {
    throw new Error('Expected export, export-neon, export-demo-identities, validate, or import');
  }
  const file = privateFile(values.file);

  if (mode === 'export-demo-identities') {
    const client = connectionFor('SUPABASE_SOURCE_DATABASE_URL', values['source-host']);
    const emails = ['student@agenticiq.demo', 'teacher@agenticiq.demo'];
    const identities = await runTransaction(client, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', false, async db => {
      const { rows } = await db.query(`select lower(u.email) as email, u.id::text as id,
        u.email_confirmed_at is not null as verified
        from auth.users u where lower(u.email) = any($1::text[])
        and not exists (select 1 from public.profiles p where p.id = u.id or lower(p.email) = lower(u.email))`, [emails]);
      if (rows.length !== emails.length || !emails.every(email => rows.some(row => row.email === email && row.verified))) {
        throw new Error('Both reserved confirmed Auth users must exist without application profiles');
      }
      return rows;
    });
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    await writeFile(file, JSON.stringify(identities), { flag: 'wx', mode: 0o600 });
    console.log(JSON.stringify({ mode, verifiedReservedDemoIdentities: identities.length }));
    return;
  }

  if (mode === 'export' || mode === 'export-neon') {
    const fromSupabase = mode === 'export';
    const client = connectionFor(fromSupabase ? 'SUPABASE_SOURCE_DATABASE_URL' : 'DATABASE_URL_UNPOOLED', values['source-host']);
    const exported = await runTransaction(client, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY', false, async db => {
      const data = await snapshot(db, fromSupabase);
      if (!fromSupabase) return { data };
      const { rows: [identities] } = await db.query(`select
        (select count(*)::int from auth.users u where not exists (select 1 from profiles p where p.id = u.id))
          as auth_users_without_profiles,
        (select count(*)::int from profiles p where not exists (select 1 from auth.users u where u.id = p.id))
          as profiles_without_auth_users,
        (select count(*)::int from profiles p join auth.users u on u.id = p.id
          where lower(p.email) is distinct from lower(u.email)) as profile_email_mismatches`);
      if (identities.profiles_without_auth_users) throw new Error('Source contains profiles without Supabase identities');
      return { data, identities };
    });
    const counts = validate(exported.data);
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    await writeFile(file, JSON.stringify({ version: 1, counts, ...exported }), { flag: 'wx', mode: 0o600 });
    console.log(JSON.stringify({ mode, counts, ...exported.identities }));
    return;
  }

  let dump;
  try { dump = JSON.parse(await readFile(file, 'utf8')); } catch (error) {
    if (error.code) throw error;
    throw new Error('Snapshot is not valid JSON');
  }
  if (dump.version !== 1) throw new Error('Unknown snapshot version');
  const sourceCounts = validate(dump.data);
  if (tables.some(table => dump.counts?.[table] !== sourceCounts[table])) throw new Error('Snapshot counts do not match');
  if (mode === 'validate') {
    console.log(JSON.stringify({ mode, sourceCounts, ...dump.identities }));
    return;
  }

  const client = connectionFor('DATABASE_URL_UNPOOLED', values['target-host']);
  const destinationCounts = await runTransaction(client, 'BEGIN', values.apply, db => insert(db, dump.data));
  console.log(JSON.stringify({ mode, committed: Boolean(values.apply), sourceCounts, destinationCounts, foreignKeys: 'verified' }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch(fail);
