import { createHash, createHmac, timingSafeEqual } from 'crypto';

/**
 * ログイン認証（共通パスワード 1 つ・署名付き Cookie）
 *
 * - .env.local の APP_PASSWORD を設定すると、全画面・全 API にログインが必要になる（src/proxy.ts）
 * - 設定しない場合は localhost からのアクセスだけを許可する（他の PC からは使えない）
 * - Cookie の署名鍵は AUTH_SECRET、なければ APP_PASSWORD から作る（パスワードを変えると全員ログアウト）
 */

export const SESSION_COOKIE = 'ads_report_session';
export const SESSION_MAX_AGE_SEC = 30 * 24 * 60 * 60; // 30日

export function isAuthEnabled(): boolean {
  return Boolean(process.env.APP_PASSWORD);
}

function secret(): string {
  return process.env.AUTH_SECRET || createHash('sha256').update(`session:${process.env.APP_PASSWORD ?? ''}`).digest('hex');
}

const sign = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url');

function safeEqual(a: string, b: string): boolean {
  // 長さの違いで比較時間が変わらないよう、ハッシュしてから比べる
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkPassword(input: string): boolean {
  const expected = process.env.APP_PASSWORD;
  return Boolean(expected) && safeEqual(input, expected!);
}

// Cookie の値：「有効期限（ミリ秒）.署名」
export function createSessionToken(now = Date.now()): string {
  const expiresAt = String(now + SESSION_MAX_AGE_SEC * 1000);
  return `${expiresAt}.${sign(expiresAt)}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()): boolean {
  if (!token || !isAuthEnabled()) return false;
  const [expiresAt, signature] = token.split('.');
  if (!expiresAt || !signature || !/^\d+$/.test(expiresAt)) return false;
  if (!safeEqual(signature, sign(expiresAt))) return false;
  return Number(expiresAt) > now;
}

// APP_PASSWORD がないときに許可する Host（サーバーは 127.0.0.1 で待ち受けるが、pnpm start などで外に開いた場合の保険）
export function isLocalHost(host: string | null): boolean {
  const name = (host ?? '').replace(/:\d+$/, '').toLowerCase();
  return name === 'localhost' || name === '127.0.0.1' || name === '[::1]';
}

// パスワードの総当たり対策：直近15分の失敗回数（プロセス内）
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 20;
let failures: number[] = [];

export function tooManyFailures(now = Date.now()): boolean {
  failures = failures.filter((t) => now - t < FAILURE_WINDOW_MS);
  return failures.length >= MAX_FAILURES;
}

export function recordFailure(now = Date.now()): void {
  failures.push(now);
}
