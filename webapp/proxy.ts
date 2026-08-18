import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifySession, buildAuthorizeUrl, generatePkcePair, SESSION_COOKIE_NAME, PKCE_VERIFIER_COOKIE_NAME } from '@/lib/auth';

export async function proxy(request: NextRequest) {
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (await verifySession(sessionCookie)) {
    return NextResponse.next();
  }

  const { verifier, challenge } = generatePkcePair();
  const state = request.nextUrl.pathname + request.nextUrl.search;
  const response = NextResponse.redirect(buildAuthorizeUrl(challenge, state));
  // ブラウザ側のJSがトークン交換時に読み出せる必要があるためhttpOnlyにはしない(値自体はワンタイムかつ短命)
  response.cookies.set(PKCE_VERIFIER_COOKIE_NAME, verifier, {
    httpOnly: false,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 300,
  });
  return response;
}

export const config = {
  matcher: ['/((?!auth/callback|api/auth/config|api/auth/session|api/health|_next/static|_next/image|favicon.ico).*)'],
};
