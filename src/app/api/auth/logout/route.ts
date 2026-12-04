import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/lib/auth';

// POST → セッション Cookie を消してログイン画面へ（303 で GET にする）
export async function POST(request: NextRequest) {
  const res = NextResponse.redirect(new URL('/login', request.url), 303);
  res.cookies.delete({ name: SESSION_COOKIE, path: '/' });
  return res;
}
