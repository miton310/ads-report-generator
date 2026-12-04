import { NextRequest, NextResponse } from 'next/server';
import {
  exchangeAuthorizationCode,
  getRedirectUri,
  listBaseAccounts,
  YAHOO_OAUTH_STATE_COOKIE as STATE_COOKIE,
  YahooBaseAccount,
} from '@/lib/yahooAdsClient';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function page(body: string, status = 200) {
  const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>Yahoo!広告 API 認可</title>
<style>body{font-family:sans-serif;max-width:860px;margin:40px auto;padding:0 16px;line-height:1.7;color:#222}
pre{background:#f4f4f5;padding:12px;border-radius:6px;white-space:pre-wrap;word-break:break-all}
table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:4px 10px;text-align:left}.err{color:#b91c1c}</style>
</head><body>${body}</body></html>`;
  const res = new NextResponse(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
  res.cookies.delete({ name: STATE_COOKIE, path: '/api/yahoo-ads' });
  return res;
}

const errorPage = (message: string, status = 400) =>
  page(
    `<h1>Yahoo!広告 API の認可に失敗しました</h1><p class="err">${escapeHtml(message)}</p>
<p><a href="/api/yahoo-ads/auth">もう一度認可する</a></p>`,
    status
  );

/**
 * Yahoo の同意画面からのリダイレクト先（アプリ登録のリダイレクト URI）。
 * 認可コードをリフレッシュトークンに交換して表示する（.env.local への書き込みは手作業）
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const error = params.get('error');
  if (error) return errorPage(`${error} ${params.get('error_description') ?? ''}`);

  const code = params.get('code');
  const state = params.get('state');
  if (!code) return errorPage('認可コードがありません。/api/yahoo-ads/auth から始めてください');
  if (!state || state !== request.cookies.get(STATE_COOKIE)?.value) {
    return errorPage('state が一致しません（10分以上経過したか、別のブラウザで開いた可能性があります）');
  }

  try {
    const token = await exchangeAuthorizationCode(code, getRedirectUri());
    if (!token.refresh_token) return errorPage('リフレッシュトークンが返されませんでした', 502);

    let accountsHtml: string;
    try {
      const accounts: YahooBaseAccount[] = await listBaseAccounts(token.access_token);
      accountsHtml = accounts.length
        ? `<table><tr><th>アカウント ID</th><th>アカウント名</th><th>種別</th></tr>${accounts
            .map(
              (a) =>
                `<tr><td>${a.accountId}</td><td>${escapeHtml(a.accountName ?? '')}</td><td>${
                  a.isMccAccount === 'TRUE' ? 'MCC' : '広告アカウント'
                }</td></tr>`
            )
            .join('')}</table>`
        : '<p>アクセスできるアカウントがありません（認可したビジネス ID の権限を確認してください）</p>';
    } catch (e) {
      accountsHtml = `<p class="err">アカウント一覧の取得に失敗しました：${escapeHtml(
        e instanceof Error ? e.message : String(e)
      )}</p><p>トークンは取得できているので、.env.local に書いてから <code>pnpm yahoo:auth accounts</code> で再確認できます。</p>`;
    }

    return page(`<h1>Yahoo!広告 API の認可が完了しました</h1>
<h2>1. .env.local に次の行を追加</h2>
<pre>YAHOO_ADS_REFRESH_TOKEN="${escapeHtml(token.refresh_token)}"</pre>
<p>追加したら <code>pnpm dev</code> を再起動してください。このページは閉じて構いません（再表示はできません）。</p>
<h2>2. data/clients.json に Yahoo のアカウント ID を追加</h2>
<p>Yahoo を出したいクライアントに <code>"yahooAccountId": "アカウントID"</code> を追加します。
MCC 経由でしか見られない広告アカウントは一覧に出ないので、その場合は <code>"yahooBaseAccountId"</code> に MCC の ID も書きます。</p>
${accountsHtml}`);
  } catch (e) {
    return errorPage(e instanceof Error ? e.message : String(e), 502);
  }
}
