import { NextRequest, NextResponse } from 'next/server';
import { verifySession, SESSION_COOKIE_NAME } from '@/lib/auth';
import { createVideoAccessCookies, SESSION_MAX_AGE_SECONDS } from '@/lib/cloudfront-signer';

export async function POST(request: NextRequest) {
  const { idToken } = await request.json();

  if (!(await verifySession(idToken))) {
    return NextResponse.json({ error: 'invalid token' }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, idToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  // 動画本体(/renditions/*)はCloudFrontのKey Groupで署名付きCookie必須にしているため、
  // アプリのセッションと合わせてここで発行する
  const videoAccessCookies = createVideoAccessCookies();
  for (const [name, value] of Object.entries(videoAccessCookies)) {
    response.cookies.set(name, value, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  }

  return response;
}
