## プロジェクト概要

**プロジェクト名**：Ads Report Generator  
**説明**：Google Ads・Yahoo広告のクライアント別月間レポート自動生成ツール  
**技術スタック**：Next.js 15 + TypeScript + JSON ファイル + exceljs  
**開発期間**：2-3週間（15-20営業日）  
**データ保存**：ローカル JSON ファイル（後から PostgreSQL に移行可能）

---

## システム仕様

### 機能概要

- **データ取得**：Google Ads API・Yahoo Ads APIから月間データ取得
- **データ集計**：キャンペーン単位での集計・計算
- **Excel出力**：複数シートを含むカスタマイズされたExcel生成
- **クライアント管理**：複数クライアント・複数アカウント対応
- **JSON ファイル管理**：シンプルなファイルベース管理

### 出力内容

#### シート1：月別要約（最近1年間）
- データ範囲：過去12ヶ月（ローリングウィンドウ）
- 集計単位：アカウント全体（全キャンペーン統合）
- 出力形式：表 + 棒グラフ
- 指標：月, 表示回数, クリック数, クリック率, クリック単価, 広告費用, 掲載順位, CV数, 転換率, 転換コスト, 売上÷転換数, 売上, ROAS

#### シート2：デバイス別レポート
- データ範囲：対象月（前月1ヶ月）
- 集計単位：デバイス別（PC/モバイル/タブレット）
- 出力形式：表 + 円グラフ
- 指標：同シート1と同じ

#### シート3：キャンペーン要約（上位10個）
- データ範囲：対象月（前月1ヶ月）
- 集計単位：キャンペーン単位
- 出力形式：表のみ
- ソート順：ROAS降順（上位10キャンペーン）
- 指標：キャンペーン名 + 同シート1と同じ指標

### 計算式

クリック率（CTR）   = クリック数 ÷ 表示回数 × 100 (%)
クリック単価（CPC） = 広告費用 ÷ クリック数
転換率（CVR）      = CV数 ÷ クリック数 × 100 (%)
転換コスト（CPA）  = 広告費用 ÷ CV数
売上÷転換数        = 売上 ÷ CV数
ROAS              = 売上 ÷ 広告費用 × 100 (%)
掲載順位（平均）   = SUM(掲載順位 × 表示回数) ÷ SUM(表示回数)

---

## データモデル（JSON 形式）

### Client (data/clients.json)
{
id: string // "client-001"
name: string // "クライアントA"
accounts: string[] // ["account-001", "account-002"]
createdAt: string // ISO 8601
updatedAt: string // ISO 8601
}

### Account (data/accounts/{accountId}.json)
{
id: string // "account-001"
clientId: string // "client-001"
platform: string // "google_ads" | "yahoo_ads"
name: string // "Google Ads メインキャンペーン"
externalId: string // "1234567890" (Google/Yahoo アカウントID)
apiCredentials: {
// Google Ads の場合
clientId?: string
clientSecret?: string
refreshToken?: string
developerToken?: string

// Yahoo Ads の場合
appId?: string
appSecret?: string
refreshToken?: string
}
createdAt: string
updatedAt: string
}


### ReportData (data/reports/{YYYY-MM}.json)
{
month: string // "2025-11"
accountId: string // "account-001"
platform: string // "google_ads" | "yahoo_ads"
monthlyData: {
month: string
impressions: number
clicks: number
ctr: number
cpc: number
cost: number
averagePosition: number
conversions: number
conversionRate: number
cpa: number
revenuePerConversion: number
revenue: number
roas: number
}[]
deviceData: { device: string, ...metrics }[]
campaignData: { campaignName: string, ...metrics }[]
generatedAt: string
}

---

## プロジェクト構造

ads-report-generator/
├── .env.local # 環境変数（Git 無視）
├── .env.example # 環境変数テンプレート
├── .gitignore # Git 無視設定
├── next.config.js # Next.js 設定
├── tsconfig.json # TypeScript 設定
├── package.json # 依存関係
├── data/ # 📁 JSON ファイル（Git 無視推奨）
│ ├── clients.json # クライアント一覧
│ ├── accounts/ # アカウント管理
│ │ ├── account-001.json
│ │ ├── account-002.json
│ │ └── ...
│ ├── reports/ # レポートキャッシュ
│ │ ├── 2025-10.json
│ │ ├── 2025-11.json
│ │ └── ...
│ └── .gitkeep
├── src/
│ ├── app/
│ │ ├── layout.tsx # ルートレイアウト
│ │ ├── page.tsx # トップページ
│ │ ├── api/
│ │ │ ├── clients/
│ │ │ │ └── route.ts # クライアント管理
│ │ │ ├── accounts/
│ │ │ │ └── route.ts # アカウント管理
│ │ │ ├── google-ads/
│ │ │ │ ├── auth/route.ts # OAuth 認証
│ │ │ │ └── fetch/route.ts # データ取得
│ │ │ ├── yahoo-ads/
│ │ │ │ ├── auth/route.ts # OAuth 認証
│ │ │ │ └── fetch/route.ts # データ取得
│ │ │ └── reports/
│ │ │ └── generate/route.ts # レポート生成
│ │ └── dashboard/
│ │ └── page.tsx # 管理画面
│ ├── components/
│ │ ├── ClientSelector.tsx # クライアント選択
│ │ ├── AccountSelector.tsx # アカウント選択
│ │ ├── MonthPicker.tsx # 月選択
│ │ └── LoadingSpinner.tsx # ローディング表示
│ ├── lib/
│ │ ├── fileStore.ts # 📝 JSON ファイル操作
│ │ ├── googleAdsClient.ts # Google Ads API
│ │ ├── yahooAdsClient.ts # Yahoo Ads API
│ │ ├── excelGenerator.ts # Excel 生成
│ │ └── utils.ts # ユーティリティ関数
│ ├── services/
│ │ ├── reportService.ts # レポート生成サービス
│ │ ├── dataAggregation.ts # データ集計サービス
│ │ └── calculation.ts # 計算エンジン
│ ├── types/
│ │ ├── index.ts # 共通型定義
│ │ ├── google-ads.ts # Google Ads 型
│ │ └── yahoo-ads.ts # Yahoo Ads 型
│ └── styles/
│ └── globals.css # グローバルスタイル
├── public/ # 静的ファイル
└── README.md # プロジェクト説明

---

## JSON ファイル管理（fileStore.ts）

### コア実装

// src/lib/fileStore.ts

import fs from 'fs/promises';
import path from 'path';

// 型定義
export interface Client {
id: string;
name: string;
accounts: string[];
createdAt: string;
updatedAt: string;
}

export interface Account {
id: string;
clientId: string;
platform: 'google_ads' | 'yahoo_ads';
name: string;
externalId: string;
apiCredentials: Record<string, string>;
createdAt: string;
updatedAt: string;
}

export interface ReportData {
month: string;
accountId: string;
platform: string;
monthlyData: any[];
deviceData: any[];
campaignData: any[];
generatedAt: string;
}

// ファイルパス設定
const DATA_DIR = path.join(process.cwd(), 'data');
const CLIENTS_FILE = path.join(DATA_DIR, 'clients.json');
const ACCOUNTS_DIR = path.join(DATA_DIR, 'accounts');
const REPORTS_DIR = path.join(DATA_DIR, 'reports');

// ディレクトリ初期化
export async function initializeDataDirectories(): Promise<void> {
try {
await fs.mkdir(DATA_DIR, { recursive: true });
await fs.mkdir(ACCOUNTS_DIR, { recursive: true });
await fs.mkdir(REPORTS_DIR, { recursive: true });

// clients.json が存在しなければ作成
try {
  await fs.access(CLIENTS_FILE);
} catch {
  await fs.writeFile(CLIENTS_FILE, JSON.stringify([], null, 2));
}
} catch (error) {
console.error('[ERROR] Failed to initialize data directories:', error);
throw error;
}
}

// ===== Client 操作 =====

export async function getClients(): Promise<Client[]> {
try {
const data = await fs.readFile(CLIENTS_FILE, 'utf-8');
return JSON.parse(data) || [];
} catch (error) {
console.error('[ERROR] Failed to read clients:', error);
return [];
}
}

export async function getClient(clientId: string): Promise<Client | null> {
try {
const clients = await getClients();
return clients.find(c => c.id === clientId) || null;
} catch (error) {
console.error('[ERROR] Failed to get client:', error);
return null;
}
}

export async function addClient(client: Client): Promise<void> {
try {
const clients = await getClients();
clients.push(client);
await fs.writeFile(CLIENTS_FILE, JSON.stringify(clients, null, 2));
} catch (error) {
console.error('[ERROR] Failed to add client:', error);
throw error;
}
}

export async function updateClient(client: Client): Promise<void> {
try {
const clients = await getClients();
const index = clients.findIndex(c => c.id === client.id);
if (index === -1) throw new Error('Client not found');
clients[index] = client;
await fs.writeFile(CLIENTS_FILE, JSON.stringify(clients, null, 2));
} catch (error) {
console.error('[ERROR] Failed to update client:', error);
throw error;
}
}

// ===== Account 操作 =====

export async function getAccount(accountId: string): Promise<Account | null> {
try {
const accountFile = path.join(ACCOUNTS_DIR, ${accountId}.json);
const data = await fs.readFile(accountFile, 'utf-8');
return JSON.parse(data);
} catch (error) {
console.error([ERROR] Account ${accountId} not found:, error);
return null;
}
}

export async function saveAccount(account: Account): Promise<void> {
try {
const accountFile = path.join(ACCOUNTS_DIR, ${account.id}.json);
await fs.writeFile(accountFile, JSON.stringify(account, null, 2));
} catch (error) {
console.error('[ERROR] Failed to save account:', error);
throw error;
}
}

export async function getClientAccounts(clientId: string): Promise<Account[]> {
try {
const client = await getClient(clientId);
if (!client) return [];

text
const accounts = await Promise.all(
  client.accounts.map(accountId => getAccount(accountId))
);

return accounts.filter((account): account is Account => account !== null);
} catch (error) {
console.error('[ERROR] Failed to get client accounts:', error);
return [];
}
}

// ===== Report Data 操作 =====

export async function saveReportData(
month: string,
accountId: string,
data: any
): Promise<void> {
try {
const reportFile = path.join(REPORTS_DIR, ${month}-${accountId}.json);
await fs.writeFile(reportFile, JSON.stringify(data, null, 2));
} catch (error) {
console.error([ERROR] Failed to save report for ${month}:, error);
throw error;
}
}

export async function getReportData(
month: string,
accountId: string
): Promise<ReportData | null> {
try {
const reportFile = path.join(REPORTS_DIR, ${month}-${accountId}.json);
const data = await fs.readFile(reportFile, 'utf-8');
return JSON.parse(data);
} catch (error) {
console.error([ERROR] Report for ${month}-${accountId} not found:, error);
return null;
}
}

---

## 初期データセットアップ

### セットアップスクリプト

// scripts/setup-initial-data.ts

import { initializeDataDirectories, addClient, saveAccount } from '@/lib/fileStore';
import { v4 as uuidv4 } from 'uuid';

async function setupInitialData() {
try {
// ディレクトリ初期化
await initializeDataDirectories();
console.log('✅ Directories initialized');

text
// サンプルクライアント作成
const clientId = `client-${uuidv4()}`;
const googleAccountId = `account-${uuidv4()}`;
const yahooAccountId = `account-${uuidv4()}`;

const client = {
  id: clientId,
  name: 'サンプルクライアント',
  accounts: [googleAccountId, yahooAccountId],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

await addClient(client);
console.log('✅ Sample client created:', clientId);

// Google Ads アカウント作成
const googleAccount = {
  id: googleAccountId,
  clientId,
  platform: 'google_ads' as const,
  name: 'Google Ads メインキャンペーン',
  externalId: process.env.GOOGLE_ADS_CUSTOMER_ID || '1234567890',
  apiCredentials: {
    clientId: process.env.GOOGLE_ADS_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_ADS_CLIENT_SECRET || '',
    refreshToken: process.env.GOOGLE_ADS_REFRESH_TOKEN || '',
    developerToken: process.env.GOOGLE_ADS_DEVELOPER_TOKEN || ''
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

await saveAccount(googleAccount);
console.log('✅ Google Ads account created:', googleAccountId);

// Yahoo Ads アカウント作成
const yahooAccount = {
  id: yahooAccountId,
  clientId,
  platform: 'yahoo_ads' as const,
  name: 'Yahoo 広告',
  externalId: process.env.YAHOO_ADS_CUSTOMER_ID || '9876543210',
  apiCredentials: {
    appId: process.env.YAHOO_ADS_APP_ID || '',
    appSecret: process.env.YAHOO_ADS_APP_SECRET || '',
    refreshToken: process.env.YAHOO_ADS_REFRESH_TOKEN || ''
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

await saveAccount(yahooAccount);
console.log('✅ Yahoo Ads account created:', yahooAccountId);

console.log('\n📝 Created sample data files at data/');
console.log('💡 Update .env.local with your API credentials');
} catch (error) {
console.error('❌ Setup failed:', error);
process.exit(1);
}
}

// Run setup
if (require.main === module) {
setupInitialData();
}

export default setupInitialData;

使い方：
npx ts-node scripts/setup-initial-data.ts

---

## .env.example

Google Ads API
GOOGLE_ADS_CLIENT_ID="xxx.apps.googleusercontent.com"
GOOGLE_ADS_CLIENT_SECRET="your-client-secret"
GOOGLE_ADS_DEVELOPER_TOKEN="your-developer-token"
GOOGLE_ADS_CUSTOMER_ID="1234567890"
GOOGLE_ADS_REFRESH_TOKEN="your-refresh-token"

Yahoo Ads API
YAHOO_ADS_APP_ID="your-app-id"
YAHOO_ADS_APP_SECRET="your-app-secret"
YAHOO_ADS_CUSTOMER_ID="9876543210"
YAHOO_ADS_REFRESH_TOKEN="your-refresh-token"

Next.js
NEXT_PUBLIC_API_URL="http://localhost:3000"
NODE_ENV="development"

---

## .gitignore

Dependencies
node_modules/
.pnp
.pnp.js

Testing
coverage/

Production
.next/
out/

Misc
.DS_Store
*.log
.pem
.env
.env.local
.env..local

Data files（Git から除外）
/data/
!data/.gitkeep

IDEs
.vscode/
.idea/
*.swp
*.swo
*~

---

## 開発ガイドライン

### 初期化処理

すべてのページでアプリケーション起動時に初期化を実施

// src/app/layout.tsx

import { initializeDataDirectories } from '@/lib/fileStore';

export default async function RootLayout({
children,
}: {
children: React.ReactNode
}) {
// アプリケーション起動時に初期化
try {
await initializeDataDirectories();
} catch (error) {
console.error('Failed to initialize data store:', error);
}

return (
<html lang="ja">
<body>{children}</body>
</html>
);
}

### API Route 実装パターン

// src/app/api/clients/route.ts

import { getClients, addClient } from '@/lib/fileStore';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
try {
const clients = await getClients();
return Response.json(clients);
} catch (error) {
console.error('[ERROR]', error);
return Response.json(
{ error: 'Failed to fetch clients' },
{ status: 500 }
);
}
}

export async function POST(request: Request) {
try {
const body = await request.json();

const newClient = {
  id: `client-${uuidv4()}`,
  name: body.name,
  accounts: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

await addClient(newClient);
return Response.json(newClient, { status: 201 });
} catch (error) {
console.error('[ERROR]', error);
return Response.json(
{ error: 'Failed to create client' },
{ status: 500 }
);
}
}

---

## 修正版開発フェーズ

### ステップ 0：事前準備（今すぐ実施）

**所要時間**：2-3日

1. Google Ads API 認証設定
2. Yahoo Ads API 認証設定
3. Node.js v20 インストール確認

---

### ステップ 1：プロジェクト初期化（半日）

npx create-next-app@latest ads-report-generator
--typescript
--tailwind
--eslint
--app
--src-dir
--no-git

cd ads-report-generator

pnpm add
exceljs
recharts
uuid
date-fns
axios

---

### ステップ 2：JSON ファイルシステム実装（1日）

- fileStore.ts を実装
- 型定義を作成
- 初期化スクリプトを準備

---

### ステップ 3：Google Ads API 連携（2-3日）

- Google Ads Client 実装
- データ取得エンドポイント実装
- テストデータで動作確認

---

### ステップ 4：Yahoo Ads API 連携（2-3日）

- Yahoo Ads Client 実装
- データ取得エンドポイント実装

---

### ステップ 5：Excel 生成ロジック（2日）

- exceljs を使用した Excel 生成
- グラフ埋め込み（棒グラフ・円グラフ）
- 日本語テンプレート適用

---

### ステップ 6：UI 実装（2-3日）

- 管理画面
- レポート生成フロー

---

### ステップ 7：テスト・検証（2-3日）

- 各機能のテスト
- E2E テスト

**合計**：15-20営業日

---

## JSON ファイル版での注意点

### ⚠️ API 認証情報のセキュリティ

**データファイルに直接認証情報を保存しない**

❌ 危険：
{
"apiCredentials": {
"refreshToken": "actual-token-value"
}
}

✅ 安全：環境変数から読み込み
const account = {
apiCredentials: {
refreshToken: process.env.GOOGLE_REFRESH_TOKEN
}
};

### ⚠️ ファイル同時アクセス

JSON ファイルへの同時書き込みを避ける

### ⚠️ ローカル開発のみ

本番環境では PostgreSQL への移行が必須

---

## PostgreSQL 移行パス（後で対応可能）

将来的に PostgreSQL に移行する際は：

1. Prisma スキーマを作成
2. fileStore.ts と同じインターフェイスで prismaStore.ts を実装
3. import 文を切り替え

// Phase 1-2（JSON版）
import store from '@/lib/fileStore';

// Phase 3-4（PostgreSQL版に移行時）
// import store from '@/lib/prismaStore';

---

## ファイル構造イメージ（初期状態）

data/
├── clients.json
│ [
│ {
│ "id": "client-001",
│ "name": "サンプルクライアント",
│ "accounts": ["account-001", "account-002"],
│ "createdAt": "2025-11-07T...",
│ "updatedAt": "2025-11-07T..."
│ }
│ ]
├── accounts/
│ ├── account-001.json
│ │ {
│ │ "id": "account-001",
│ │ "clientId": "client-001",
│ │ "platform": "google_ads",
│ │ ...
│ │ }
│ └── account-002.json
├── reports/
│ ├── 2025-11-account-001.json
│ ├── 2025-10-account-001.json
│ └── ...
└── .gitkeep

---

## Claude との推奨対話方法

1. **プロジェクト作成**：claude.md全体を共有
2. **fileStore.ts 実装**：「src/lib/fileStore.ts を実装してください」
3. **Google API実装**：「データ取得機能を実装してください」
4. **Excel生成**：「Excel生成ロジックを実装してください」

---

## 今すぐ実施すべき事項

1. ✅ Google Ads API 認証設定
2. ✅ Yahoo Ads API 認証設定
3. ✅ Node.js 環境確認
4. ✅ 本ドキュメントをレビュー

完了したら、ステップ 1 から開始してください。

---

**最終更新**：2025年11月7日  
**バージョン**：2.0（JSON ファイル版）  
**対応状況**：開発準備完了✅

<!-- このバージョンの特徴：​

主な変更点
✅ PostgreSQL 削除：JSON ファイル中心に切り替え
✅ fileStore.ts 詳細実装：すぐに使用可能なコード
✅ 初期化スクリプト：セットアップ自動化
✅ .gitignore 設定：データファイルを除外
✅ 開発期間短縮：15-20日に削減
✅ 移行パス明記：後から PostgreSQL に移行可能

すぐに使える機能
JSON ファイル読み書き
Client・Account 管理
レポートデータ保存
エラーハンドリング
ログ出力

このファイルをプロジェクトルートに claude.md として保存し、Claude.aiに共有すれば、JSON ベースの開発がスムーズに進みます。 -->

<!-- 使用方法
プロジェクト作成時：Claude.aiにこのファイル全体をコピー&ペーストして共有
実装時：「claude.mdに基づいて、[機能名]を実装してください」と指示
バグ修正時：「claude.mdの仕様に基づいて、[問題]を修正してください」と指示
進捗確認時：「現在[ステップ]にいます。次の実装内容を教えてください」と指示 -->