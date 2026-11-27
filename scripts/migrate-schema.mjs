import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { argumentsFor, connectionFor, fail } from './migration-db.mjs';

async function main() {
  const { values } = argumentsFor({ 'target-host': { type: 'string' }, apply: { type: 'boolean' } });
  if (!values.apply) throw new Error('Schema migration requires --apply and an explicit --target-host');
  const client = connectionFor('DATABASE_URL_UNPOOLED', values['target-host']);
  try {
    await client.connect();
    await migrate(drizzle(client), { migrationsFolder: './drizzle' });
    console.log('Schema migrations applied');
  } finally {
    await client.end();
  }
}

main().catch(fail);
