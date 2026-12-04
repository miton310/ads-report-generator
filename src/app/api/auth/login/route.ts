import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SEC,
  checkPassword,
  createSessionToken,
  isAuthEnabled,
  recordFailure,
  tooManyFailures,
} from '@/lib/auth';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// POST { password } → 正しければセッション Cookie を発行
export async function POST(request: NextRequest) {
  if (!isAuthEnabled()) {
    return NextResponse.json({ success: false, error: 'ログインは設定されていません（APP_PASSWORD なし）' }, { status: 400 });
  }
  if (tooManyFailures()) {
    return NextResponse.json(
      { success: false, error: 'ログインの失敗が続いたため、しばらく（最大15分）待ってから試してください' },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password : '';

  if (!checkPassword(password)) {
    recordFailure();
    await sleep(1000); // 総当たりを遅らせる
    return NextResponse.json({ success: false, error: 'パスワードが違います' }, { status: 401 });
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, createSessionToken(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: SESSION_MAX_AGE_SEC,
  });
  return res;
}
