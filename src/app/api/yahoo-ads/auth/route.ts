import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { buildAuthorizeUrl, getRedirectUri, YAHOO_OAUTH_STATE_COOKIE as STATE_COOKIE } from '@/lib/yahooAdsClient';

/**
 * Yahoo!広告 API の認可を始める（ブラウザで http://localhost:3000/api/yahoo-ads/auth を開く）
 * → Yahoo の同意画面 → /api/yahoo-ads/callback に戻ってリフレッシュトークンを表示
 */
export async function GET() {
  try {
    const state = randomBytes(16).toString('hex');
    const res = NextResponse.redirect(buildAuthorizeUrl(getRedirectUri(), state));
    res.cookies.set(STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/api/yahoo-ads',
      maxAge: 600, // 認可コードと同じ10分
    });
    return res;
  } catch (error) {
    return new NextResponse(error instanceof Error ? error.message : String(error), {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}
