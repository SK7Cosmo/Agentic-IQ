import {
  NEON_AUTH_SESSION_CHALLENGE_COOKIE_NAME, NEON_AUTH_SESSION_COOKIE_NAME, NEON_AUTH_SESSION_DATA_COOKIE_NAME,
} from '@neon/auth/server';
import { cookies } from 'next/headers';
import { getAuth } from '@/lib/auth/server';
import { apiError, requireSameOrigin } from '@/lib/http';

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const cookieStore = await cookies();
    if (cookieStore.has(NEON_AUTH_SESSION_COOKIE_NAME)) {
      const { error } = await getAuth().signOut();
      if (error && error.status !== 401 && error.status !== 403) throw new Error('Session invalidation failed');
    }
    for (const name of [NEON_AUTH_SESSION_COOKIE_NAME, NEON_AUTH_SESSION_DATA_COOKIE_NAME, NEON_AUTH_SESSION_CHALLENGE_COOKIE_NAME]) {
      if (cookieStore.has(name)) {
        cookieStore.set({ name, value: '', path: '/', maxAge: 0, secure: true, httpOnly: true, sameSite: 'lax' });
      }
    }
    return Response.json({ success: true });
  } catch (error) {
    return apiError(error, 'Sign-out');
  }
}

export function GET(request: Request) {
  return Response.redirect(new URL('/login', request.url), 303);
}
