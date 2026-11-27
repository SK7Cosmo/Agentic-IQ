import 'server-only';
import { neonConfig, Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import WebSocket from 'ws';
import * as schema from './schema';

function connect() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || !['postgresql:', 'postgres:'].includes(new URL(connectionString).protocol)) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL');
  }
  if (typeof globalThis.WebSocket === 'undefined') neonConfig.webSocketConstructor = WebSocket;
  const pool = new Pool({
    connectionString, max: 4, connectionTimeoutMillis: 15_000, idleTimeoutMillis: 5_000, allowExitOnIdle: true,
  });
  pool.on('error', () => console.error('Idle database connection failed'));
  return drizzle(pool, { schema });
}

let database: ReturnType<typeof connect> | undefined;

export function getDb() {
  return database ??= connect();
}

export type DbTransaction = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];
