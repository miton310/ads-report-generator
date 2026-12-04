import fs from 'fs/promises';
import path from 'path';

/**
 * レポート対象クライアント（Google 広告アカウント）の設定
 *
 * data/clients.json（Git 管理外）から読み込む。例:
 * [
 *   { "customerId": "1234567890", "name": "クライアントA", "loginCustomerId": "9876543210" },
 *   { "customerId": "2345678901", "name": "クライアントB" }
 * ]
 * - loginCustomerId：MCC（管理者アカウント）経由でアクセスする場合の MCC の ID。直接アクセスなら省略
 * - ファイルがなければ環境変数 GOOGLE_ADS_CUSTOMER_IDS（カンマ区切り）を使う
 */
export interface AdsClient {
  customerId: string;
  name: string;
  loginCustomerId?: string;
}

const CLIENTS_FILE = path.join(process.cwd(), 'data', 'clients.json');

// "123-456-7890" → "1234567890"
export const normalizeCustomerId = (id: string) => id.replace(/[^0-9]/g, '');

export async function getClients(): Promise<AdsClient[]> {
  let raw: string | null = null;
  try {
    raw = await fs.readFile(CLIENTS_FILE, 'utf-8');
  } catch {
    // ファイルなし → 環境変数にフォールバック
  }

  if (raw !== null) {
    const parsed = JSON.parse(raw) as Partial<AdsClient>[];
    if (!Array.isArray(parsed)) throw new Error('data/clients.json must be an array');
    return parsed
      .filter((c) => c.customerId)
      .map((c) => {
        const customerId = normalizeCustomerId(String(c.customerId));
        const loginCustomerId = c.loginCustomerId ? normalizeCustomerId(String(c.loginCustomerId)) : undefined;
        return { customerId, name: c.name || customerId, ...(loginCustomerId ? { loginCustomerId } : {}) };
      });
  }

  return (process.env.GOOGLE_ADS_CUSTOMER_IDS || '')
    .split(',')
    .map((id) => normalizeCustomerId(id))
    .filter(Boolean)
    .map((customerId) => ({ customerId, name: customerId }));
}

export async function findClient(customerId: string): Promise<AdsClient | undefined> {
  const id = normalizeCustomerId(customerId);
  return (await getClients()).find((c) => c.customerId === id);
}

/**
 * 登録済みクライアントだけを通す（未登録の顧客 ID では Google 広告に問い合わせない）
 */
export async function requireClient(customerId: string): Promise<AdsClient> {
  const client = await findClient(customerId);
  if (!client) {
    throw new Error('登録されていないクライアントです（data/clients.json を確認してください）');
  }
  return client;
}
