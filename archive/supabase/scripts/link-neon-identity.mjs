import { argumentsFor, connectionFor, fail, runTransaction } from '../../../scripts/migration-db.mjs';

async function main() {
  const { values } = argumentsFor({
    profile: { type: 'string' }, subject: { type: 'string' },
    'target-host': { type: 'string' }, apply: { type: 'boolean' },
  });
  if (!values.profile || !values.subject) throw new Error('The legacy profile UUID and verified Neon subject are required');
  const client = connectionFor('DATABASE_URL_UNPOOLED', values['target-host']);
  await runTransaction(client, 'BEGIN', values.apply, async db => {
    const { rowCount } = await db.query(`update public.profiles p set auth_subject = u.id::text
      from neon_auth."user" u where p.id = $1 and u.id::text = $2
      and lower(p.email) = lower(u.email) and u."emailVerified" = true
      and (p.auth_subject is null or p.auth_subject = u.id::text)`, [values.profile, values.subject]);
    if (rowCount !== 1) throw new Error('Profile and verified identity do not match or the profile is already linked');
  });
  console.log(JSON.stringify({ linked: Boolean(values.apply), verified: true }));
}

main().catch(fail);
