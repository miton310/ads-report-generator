/**
 * Yahoo!広告（検索広告）API クライアント
 *
 * - 認証：OAuth 2.0（認可コードフロー）。リフレッシュトークンからアクセストークン（1時間有効）を取得
 *   https://ads-developers.yahoo.co.jp/developercenter/ja/developers-guide/oauth.html
 * - レポート：ReportDefinitionService の add → get（完了待ち）→ download（CSV）→ remove
 *   https://github.com/yahoojp-marketing/ads-search-api-documents/blob/master/bestpractice/ja/search_ads_report.md
 * - API は約半年ごとに新バージョンが出て、古いものは約1年で終了する。YAHOO_ADS_API_VERSION で切り替える
 */

const TOKEN_URL = 'https://biz-oauth.yahoo.co.jp/oauth/v1/token';
const AUTHORIZE_URL = 'https://biz-oauth.yahoo.co.jp/oauth/v1/authorize';
const API_VERSION = process.env.YAHOO_ADS_API_VERSION || 'v20';
const API_BASE = `https://ads-search.yahooapis.jp/api/${API_VERSION}`;

const POLL_INTERVAL_MS = 2000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

export function isYahooConfigured(): boolean {
  return Boolean(
    process.env.YAHOO_ADS_CLIENT_ID && process.env.YAHOO_ADS_CLIENT_SECRET && process.env.YAHOO_ADS_REFRESH_TOKEN
  );
}

function credentials() {
  const clientId = process.env.YAHOO_ADS_CLIENT_ID;
  const clientSecret = process.env.YAHOO_ADS_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('Yahoo!広告 API の認証情報（YAHOO_ADS_CLIENT_ID / YAHOO_ADS_CLIENT_SECRET）が .env.local にありません');
  }
  return { clientId, clientSecret };
}

// ===== OAuth =====

// アプリ登録時のリダイレクト URI と完全に同じにする（違うと認可画面が「システムエラー」になる）
export const DEFAULT_REDIRECT_URI = 'http://localhost:3000/api/yahoo-ads/callback';

// 認可開始〜コールバックで state を照合するための cookie 名
export const YAHOO_OAUTH_STATE_COOKIE = 'yahoo_oauth_state';

export function getRedirectUri(): string {
  return process.env.YAHOO_ADS_REDIRECT_URI || DEFAULT_REDIRECT_URI;
}

export function buildAuthorizeUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: credentials().clientId,
    redirect_uri: redirectUri,
    scope: 'yahooads',
    state,
  });
  return `${AUTHORIZE_URL}?${params}`;
}

async function postToken(params: Record<string, string>) {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || !json.access_token) {
    throw new Error(`Yahoo!広告 API の認証に失敗しました（HTTP ${res.status}: ${JSON.stringify(json)}）`);
  }
  return json as { access_token: string; expires_in: string | number; refresh_token?: string };
}

// 認可コード → アクセストークン＋リフレッシュトークン（初回のみ。scripts/yahoo-auth.ts から使う）
export async function exchangeAuthorizationCode(code: string, redirectUri: string) {
  const { clientId, clientSecret } = credentials();
  return postToken({
    grant_type: 'authorization_code',
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    code,
  });
}

// アクセストークンは1時間有効なので、期限の少し前まで使い回す
// 同時に複数のレポートを作るので、取得中のリクエストも共有して二重に取りに行かない
let cachedToken: { value: string; expiresAt: number } | null = null;
let pendingToken: Promise<string> | null = null;

function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) return Promise.resolve(cachedToken.value);
  pendingToken ??= refreshAccessToken().finally(() => {
    pendingToken = null;
  });
  return pendingToken;
}

async function refreshAccessToken(): Promise<string> {
  const refreshToken = process.env.YAHOO_ADS_REFRESH_TOKEN;
  if (!refreshToken) {
    throw new Error('Yahoo!広告 API のリフレッシュトークン（YAHOO_ADS_REFRESH_TOKEN）が .env.local にありません');
  }
  const { clientId, clientSecret } = credentials();
  const token = await postToken({
    grant_type: 'refresh_token',
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });
  const lifetimeMs = (Number(token.expires_in) || 3600) * 1000;
  cachedToken = { value: token.access_token, expiresAt: Date.now() + lifetimeMs - 5 * 60 * 1000 };
  return cachedToken.value;
}

// ===== API 呼び出し =====

interface ApiError {
  code?: string;
  message?: string;
  details?: unknown;
}

/**
 * 検索広告 API を呼ぶ（POST・JSON）。baseAccountId は x-z-base-account-id ヘッダー
 * （直接アクセスなら広告アカウント自身、MCC 経由なら MCC の ID）
 */
async function callApi(
  path: string,
  body: unknown,
  baseAccountId?: string,
  accept: 'json' | 'csv' = 'json',
  accessToken?: string // 省略時は .env.local のリフレッシュトークンから取得
) {
  const res = await fetch(`${API_BASE}/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken ?? (await getAccessToken())}`,
      'Content-Type': 'application/json',
      ...(baseAccountId ? { 'x-z-base-account-id': baseAccountId } : {}),
    },
    body: JSON.stringify(body),
  });

  if (accept === 'csv' && res.ok) {
    return Buffer.from(await res.arrayBuffer());
  }

  const text = await res.text();
  let json: { errors?: ApiError[] | null; rval?: unknown } = {};
  try {
    json = JSON.parse(text);
  } catch {
    // JSON 以外（障害時の HTML など）
  }
  if (!res.ok || (json.errors && json.errors.length > 0)) {
    const detail = json.errors?.map((e) => `${e.code ?? ''} ${e.message ?? ''}`.trim()).join(' / ') || text.slice(0, 300);
    throw new Error(`Yahoo!広告 API エラー（${path}、HTTP ${res.status}）：${detail}`);
  }
  return json.rval;
}

export interface YahooBaseAccount {
  accountId: number;
  accountName: string;
  isMccAccount?: string;
  isTestAccount?: string;
}

// 認可したビジネス ID が直接アクセスできるアカウント（MCC を含む）の一覧
// accessToken：認可直後（まだ .env.local にリフレッシュトークンがない）に使う
export async function listBaseAccounts(accessToken?: string): Promise<YahooBaseAccount[]> {
  const rval = (await callApi('BaseAccountService/get', { includeMccAccount: 'ALL' }, undefined, 'json', accessToken)) as {
    values?: { account?: YahooBaseAccount }[];
  };
  return (rval?.values ?? []).map((v) => v.account).filter((a): a is YahooBaseAccount => Boolean(a));
}

// ===== レポート =====

export type YahooReportType = 'ACCOUNT' | 'CAMPAIGN' | 'ADGROUP' | 'SEARCH_QUERY' | 'GEO';

export interface YahooReportRequest {
  accountId: string;
  baseAccountId?: string; // 省略時は accountId
  reportType: YahooReportType;
  fields: string[];
  startDate: string; // yyyyMMdd
  endDate: string; // yyyyMMdd
}

interface ReportDefinitionValue {
  reportDefinition?: { reportJobId?: number; reportJobStatus?: string; reportJobErrorDetail?: string };
  errors?: ApiError[] | null;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * レポートを作成して完了を待ち、CSV の行（ヘッダー除く）を fields の順の配列で返す
 */
export async function runReport(req: YahooReportRequest): Promise<string[][]> {
  const accountId = Number(req.accountId);
  const base = req.baseAccountId || req.accountId;

  // 1. 作成（停止中・削除済みも含める＝Google 側と同じく全キャンペーン）
  const added = (await callApi(
    'ReportDefinitionService/add',
    {
      accountId,
      operand: [
        {
          reportName: `ads-report-generator ${req.reportType} ${req.startDate}-${req.endDate} ${Date.now()}`,
          reportType: req.reportType,
          fields: req.fields,
          reportDateRangeType: 'CUSTOM_DATE',
          dateRange: { startDate: req.startDate, endDate: req.endDate },
          reportDownloadFormat: 'CSV',
          reportDownloadEncode: 'UTF8',
          reportLanguage: 'JA',
          reportIncludeDeleted: 'TRUE',
          reportSkipReportSummary: 'TRUE',
          reportDecimalPartDisplayType: 'FULL_DISPLAY',
        },
      ],
    },
    base
  )) as { values?: ReportDefinitionValue[] };
  const addResult = added?.values?.[0];
  const jobId = addResult?.reportDefinition?.reportJobId;
  if (!jobId) {
    throw new Error(`Yahoo!広告のレポート作成に失敗しました：${JSON.stringify(addResult?.errors ?? added)}`);
  }

  try {
    // 2. 完了待ち
    const deadline = Date.now() + POLL_TIMEOUT_MS;
    for (;;) {
      const got = (await callApi('ReportDefinitionService/get', { accountId, reportJobIds: [jobId] }, base)) as {
        values?: ReportDefinitionValue[];
      };
      const def = got?.values?.[0]?.reportDefinition;
      if (def?.reportJobStatus === 'COMPLETED') break;
      if (def?.reportJobStatus === 'FAILED') {
        throw new Error(`Yahoo!広告のレポート作成が失敗しました：${def.reportJobErrorDetail ?? ''}`);
      }
      if (Date.now() > deadline) throw new Error('Yahoo!広告のレポート作成がタイムアウトしました');
      await sleep(POLL_INTERVAL_MS);
    }

    // 3. ダウンロード
    const csv = (await callApi('ReportDefinitionService/download', { accountId, reportJobId: jobId }, base, 'csv')) as Buffer;
    const rows = parseCsv(csv.toString('utf8').replace(/^﻿/, ''));
    return rows.slice(1).filter((r) => r.length >= req.fields.length && r.some((v) => v !== ''));
  } finally {
    // 4. 後片付け（レポートは7日で自動削除されるが、一覧に溜めないよう消す）
    await callApi('ReportDefinitionService/remove', { accountId, operand: [{ reportJobId: jobId }] }, base).catch(
      (e) => console.warn('Yahoo report remove failed:', e instanceof Error ? e.message : e)
    );
  }
}

// RFC 4180 の CSV（ダブルクォート・改行入りの値に対応）
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// CSV の数値（"1,234" や "--" にも対応。数値でなければ 0）
export function toNumber(v: string | undefined): number {
  if (!v) return 0;
  const n = Number(v.replace(/[,%\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
}
