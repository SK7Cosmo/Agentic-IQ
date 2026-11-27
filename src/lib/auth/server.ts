import 'server-only';
import { createNeonAuth } from '@neon/auth/next/server';

let auth: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  if (auth) return auth;
  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!baseUrl || new URL(baseUrl).protocol !== 'https:' || !secret || secret.length < 32) {
    throw new Error('NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET are required');
  }
  return auth = createNeonAuth({
    baseUrl,
    cookies: { secret, sameSite: 'lax' },
    logLevel: 'silent',
  });
}
