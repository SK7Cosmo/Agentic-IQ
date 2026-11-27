import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { NEON_AUTH_SESSION_COOKIE_NAME } from '@neon/auth/server';
import { eq, sql } from 'drizzle-orm';
import { getAuth } from './server';
import { getDb, type DbTransaction } from '@/lib/db';
import { profiles } from '@/lib/db/schema';
import { HttpError } from '@/lib/http';

export type Role = typeof profiles.$inferSelect.role;

const profileFields = {
  id: profiles.id,
  fullName: profiles.fullName,
  email: profiles.email,
  role: profiles.role,
  isDemo: profiles.isDemo,
};

async function resolveViewer(tx: DbTransaction, subject: string) {
  await tx.execute(sql`select set_config('agentic_iq.auth_subject', ${subject}, true)`);
  const [viewer] = await tx.select(profileFields).from(profiles).where(eq(profiles.authSubject, subject));
  return viewer ?? null;
}

export type Viewer = NonNullable<Awaited<ReturnType<typeof resolveViewer>>>;

export function findViewer(subject: string) {
  return getDb().transaction(tx => resolveViewer(tx, subject));
}

async function getSubject() {
  const cookieStore = await cookies();
  if (!cookieStore.has(NEON_AUTH_SESSION_COOKIE_NAME)) return null;
  const { data, error } = await getAuth().getSession({ query: { disableCookieCache: 'true' } });
  if (error && error.status !== 401 && error.status !== 403) throw new Error('Authentication unavailable');
  if (!data?.user?.id || !data.session || !(new Date(data.session.expiresAt).getTime() > Date.now())) return null;
  return data.user.id;
}

export const getViewer = cache(async () => {
  const subject = await getSubject();
  return subject ? findViewer(subject) : null;
});

export function homeForRole(role: Role) {
  return role === 'teacher' ? '/teacher/dashboard' : '/dashboard';
}

export function assertRole(viewer: Viewer | null, role: Role): asserts viewer is Viewer {
  if (!viewer) throw new HttpError(403, 'This account has no application profile');
  if (viewer.role !== role) throw new HttpError(403, 'Forbidden');
}

export async function requirePageViewer(role?: Role) {
  const viewer = await getViewer();
  if (!viewer) redirect('/login');
  if (role && viewer.role !== role) redirect(homeForRole(viewer.role));
  return viewer;
}

export async function requireApiViewer(role: Role) {
  const subject = await getSubject();
  if (!subject) throw new HttpError(401, 'Unauthorized');
  const viewer = await findViewer(subject);
  assertRole(viewer, role);
  return viewer;
}

export function withViewer<T>(viewer: Viewer, action: (tx: DbTransaction) => Promise<T>) {
  return getDb().transaction(async tx => {
    await tx.execute(sql`select set_config('agentic_iq.profile_id', ${viewer.id}, true),
      set_config('agentic_iq.role', ${viewer.role}, true),
      set_config('agentic_iq.demo', ${String(viewer.isDemo)}, true)`);
    return action(tx);
  });
}
