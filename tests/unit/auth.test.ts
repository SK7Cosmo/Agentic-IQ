import { cookies } from 'next/headers';
import { GET as logoutRedirect, POST as logout } from '@/app/api/auth/logout/route';
import { getViewer, requireApiViewer } from '@/lib/auth/authorization';
import { getAuth } from '@/lib/auth/server';
import { getDb } from '@/lib/db';

jest.mock('next/headers', () => ({ cookies: jest.fn() }));
jest.mock('@neon/auth/server', () => ({
  NEON_AUTH_SESSION_COOKIE_NAME: '__Secure-neon-auth.session_token',
  NEON_AUTH_SESSION_DATA_COOKIE_NAME: '__Secure-neon-auth.local.session_data',
  NEON_AUTH_SESSION_CHALLENGE_COOKIE_NAME: '__Secure-neon-auth.session_challenge',
}));
jest.mock('@/lib/auth/server', () => ({ getAuth: jest.fn() }));
jest.mock('@/lib/db', () => ({ getDb: jest.fn() }));

const sessionLookup = jest.fn();
const signOut = jest.fn();
const databaseLookup = jest.fn();
const clearCookie = jest.fn();
const origin = 'https://agenticiq.test';
const request = (from = origin) => new Request(origin + '/api/auth/logout', { method: 'POST', headers: { origin: from } });

beforeEach(() => {
  jest.resetAllMocks();
  (cookies as jest.Mock).mockResolvedValue({ has: () => true, set: clearCookie });
  (getAuth as jest.Mock).mockReturnValue({ getSession: sessionLookup, signOut });
  (getDb as jest.Mock).mockReturnValue({ transaction: databaseLookup });
});

test('expired or missing Neon sessions cannot reach private profiles', async () => {
  sessionLookup.mockResolvedValueOnce({
    data: { user: { id: 'subject' }, session: { expiresAt: '2000-01-01T00:00:00Z' } },
  }).mockResolvedValueOnce({ data: null });
  await expect(requireApiViewer('student')).rejects.toMatchObject({ status: 401 });
  await expect(requireApiViewer('teacher')).rejects.toMatchObject({ status: 401 });
  expect(sessionLookup).toHaveBeenCalledWith({ query: { disableCookieCache: 'true' } });
  expect(databaseLookup).not.toHaveBeenCalled();
});

test('an anonymous login page skips provider and database access', async () => {
  (cookies as jest.Mock).mockResolvedValue({ has: () => false });
  await expect(getViewer()).resolves.toBeNull();
  expect(sessionLookup).not.toHaveBeenCalled();
  expect(getDb).not.toHaveBeenCalled();
});

test('a teacher denial uses the database role, even when the provider says teacher', async () => {
  sessionLookup.mockResolvedValue({
    data: { user: { id: 'subject', role: 'teacher' }, session: { expiresAt: '2099-01-01T00:00:00Z' } },
  });
  databaseLookup.mockResolvedValue({ role: 'student' });
  await expect(requireApiViewer('teacher')).rejects.toMatchObject({ status: 403 });
  await expect(requireApiViewer('student')).resolves.toMatchObject({ role: 'student' });
});

test('sign-out checks origin and invalidates the provider session', async () => {
  signOut.mockResolvedValue({ error: null });
  expect((await logout(request('https://external.test'))).status).toBe(403);
  expect(signOut).not.toHaveBeenCalled();
  expect((await logout(request())).status).toBe(200);
  expect(signOut).toHaveBeenCalledTimes(1);
  expect(clearCookie).toHaveBeenCalledTimes(3);
});

test('a stale session can be cleared so the account can sign in again', async () => {
  signOut.mockResolvedValue({ error: { status: 401 } });
  expect((await logout(request())).status).toBe(200);
  expect(clearCookie).toHaveBeenCalledWith(expect.objectContaining({ maxAge: 0, secure: true, httpOnly: true }));
});

test('GET logout only redirects', () => {
  const response = logoutRedirect(new Request(origin + '/api/auth/logout'));
  expect(response.status).toBe(303);
  expect(response.headers.get('location')).toBe(origin + '/login');
  expect(signOut).not.toHaveBeenCalled();
});
