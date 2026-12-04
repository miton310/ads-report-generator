import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, isAuthEnabled, isLocalHost, verifySessionToken } from '@/lib/auth';

// ログインなしで開けるパス
const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout'];

/**
 * 全画面・全 API の入口でアクセスを確認する（src/lib/auth.ts 参照）
 * - APP_PASSWORD あり：ログイン（署名付き Cookie）が必要
 * - APP_PASSWORD なし：localhost からのアクセスのみ
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith('/api/');

  if (!isAuthEnabled()) {
    if (isLocalHost(request.headers.get('host'))) return NextResponse.next();
    const message = '他の PC から使う場合は .env.local に APP_PASSWORD を設定してください（ログインが必要になります）';
    return isApi
      ? NextResponse.json({ success: false, error: message }, { status: 403 })
      : new NextResponse(message, { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }

  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();
  if (verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (isApi) {
    return NextResponse.json({ success: false, error: 'ログインしてください' }, { status: 401 });
  }
  const login = new URL('/login', request.url);
  login.searchParams.set('next', pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // 画面の JS・CSS・画像以外のすべて（API を含む）
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
