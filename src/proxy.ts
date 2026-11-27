import { NEON_AUTH_SESSION_COOKIE_NAME } from '@neon/auth/server';
import { type NextRequest, NextResponse } from 'next/server';
import { getAuth } from '@/lib/auth/server';

export function proxy(request: NextRequest) {
  if (!request.cookies.has(NEON_AUTH_SESSION_COOKIE_NAME) && !request.nextUrl.searchParams.has('neon_auth_session_verifier')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  return getAuth().middleware({ loginUrl: '/login' })(request);
}

export const config = {
  matcher: [
    '/dashboard/:path*', '/teacher/:path*', '/curriculum/:path*',
    '/roadmap/:path*', '/assessment/:path*', '/revisions/:path*', '/tutor/:path*',
  ],
};
