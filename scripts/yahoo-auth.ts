/**
 * Yahoo!広告 API の認可の補助
 *
 * 通常は pnpm dev を起動してブラウザで http://localhost:3000/api/yahoo-ads/auth を開くだけ
 * （同意後に /api/yahoo-ads/callback でリフレッシュトークンとアカウント一覧が表示される）
 *
 *   pnpm yahoo:auth                 … 上の手順を表示
 *   pnpm yahoo:auth accounts        … .env.local のリフレッシュトークンでアカウント一覧を表示
 *   pnpm yahoo:auth <認可コード>     … 認可コードを手でトークンに交換する（コールバックが使えないとき）
 *
 * リダイレクト URI はアプリ登録時と完全に同じにする（既定 http://localhost:3000/api/yahoo-ads/callback。
 * 違うなら YAHOO_ADS_REDIRECT_URI に書く）
 */
import { exchangeAuthorizationCode, getRedirectUri, listBaseAccounts } from '../src/lib/yahooAdsClient';

async function printAccounts(accessToken?: string) {
  const accounts = await listBaseAccounts(accessToken);
  if (accounts.length === 0) {
    console.log('アクセスできるアカウントがありません（認可したビジネス ID の権限を確認してください）');
    return;
  }
  console.log('\nアクセスできるアカウント（data/clients.json の yahooAccountId に書く）');
  for (const a of accounts) {
    const kind = a.isMccAccount === 'TRUE' ? '［MCC］' : '';
    console.log(`  ${a.accountId}  ${a.accountName} ${kind}`);
  }
  console.log(
    '\n※ MCC 経由でしか見られないアカウントは一覧に出ません。その場合は yahooAccountId に広告アカウント ID、' +
      'yahooBaseAccountId に MCC の ID を書きます'
  );
}

async function main() {
  const arg = process.argv[2];

  if (!arg) {
    console.log('1. pnpm dev を起動する');
    console.log('2. ブラウザで http://localhost:3000/api/yahoo-ads/auth を開き、広告アカウントの権限があるビジネス ID で同意する');
    console.log('3. 表示されたリフレッシュトークンを .env.local に書き、pnpm dev を再起動する');
    console.log(`\n（リダイレクト URI：${getRedirectUri()}。アプリ登録時の値と完全に一致している必要があります）`);
    return;
  }

  if (arg === 'accounts') {
    await printAccounts();
    return;
  }

  const token = await exchangeAuthorizationCode(arg, getRedirectUri());
  if (!token.refresh_token) throw new Error('リフレッシュトークンが返されませんでした');
  console.log('リフレッシュトークンを取得しました。.env.local に次の行を追加してください（開発サーバーは再起動）\n');
  console.log(`YAHOO_ADS_REFRESH_TOKEN="${token.refresh_token}"`);
  await printAccounts(token.access_token);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
