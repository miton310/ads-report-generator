# Google Ads Monthly Report Generator

Google Ads APIを利用して、月間レポートを自動生成しExcelファイルとしてダウンロードできるWebアプリケーションです。

## 特徴

- 🎯 Google Ads APIからキャンペーンデータを自動取得
- 📊 月間パフォーマンスレポートの生成
- 📈 主要指標の可視化（インプレッション、クリック、コスト、コンバージョン、CTR、CPC、CPA、ROAS）
- 📥 Excel形式でのレポートエクスポート
- 🎨 モダンなUIデザイン（Tailwind CSS）
- ⚡ Next.js 16 + Turbopack による高速ビルド

## 技術スタック

- **フレームワーク**: Next.js 16.0.1 (App Router)
- **言語**: TypeScript
- **スタイリング**: Tailwind CSS 4
- **Google Ads API**: google-ads-api
- **Excel生成**: ExcelJS
- **日付操作**: date-fns
- **パッケージマネージャー**: pnpm

## セットアップ

### 必要な環境

- Node.js 20以上
- pnpm
- Google Ads APIアクセス権限

### インストール

```bash
# リポジトリのクローン
git clone <repository-url>
cd ads-report-generator

# 依存関係のインストール
pnpm install
```

### 環境変数の設定

`.env.local` ファイルをプロジェクトルートに作成し、以下の環境変数を設定してください：

```env
# Google Ads API
GOOGLE_ADS_CLIENT_ID="your-client-id.apps.googleusercontent.com"
GOOGLE_ADS_CLIENT_SECRET="your-client-secret"
GOOGLE_ADS_DEVELOPER_TOKEN="your-developer-token"
GOOGLE_ADS_REFRESH_TOKEN="your-refresh-token"
GOOGLE_ADS_CUSTOMER_IDS="1234567890,9876543210"

# Next.js
NEXT_PUBLIC_API_URL="http://localhost:3000"
NODE_ENV="development"
```

### Google Ads API認証情報の取得方法

1. **Google Cloud Console でプロジェクトを作成**
   - [Google Cloud Console](https://console.cloud.google.com/) にアクセス
   - 新しいプロジェクトを作成

2. **OAuth 2.0 認証情報を作成**
   - 「APIとサービス」 > 「認証情報」に移動
   - 「認証情報を作成」 > 「OAuthクライアントID」を選択
   - アプリケーションタイプ: Webアプリケーション
   - リダイレクトURIを設定
   - `GOOGLE_ADS_CLIENT_ID` と `GOOGLE_ADS_CLIENT_SECRET` を取得

3. **Developer Tokenを取得**
   - [Google Ads API Center](https://ads.google.com/aw/apicenter) にアクセス
   - Developer Tokenを申請・取得
   - `GOOGLE_ADS_DEVELOPER_TOKEN` として設定

4. **Refresh Tokenを取得**
   - OAuthフローを実行してRefresh Tokenを取得
   - `GOOGLE_ADS_REFRESH_TOKEN` として設定

5. **Customer IDを確認**
   - Google Ads管理画面右上に表示される10桁の数字（ハイフンなし）
   - `GOOGLE_ADS_CUSTOMER_IDS` として設定（複数の場合はカンマ区切り）

## 使用方法

### 開発サーバーの起動

```bash
pnpm dev
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開きます。

### レポート生成手順

1. **顧客IDを入力**
   - Google Ads Customer IDを入力（例: 6209689093）

2. **年月を選択**
   - レポート対象の年と月を選択

3. **レポート生成**
   - 「レポート生成」ボタンをクリック
   - ブラウザ上にレポートが表示されます
   - キャンペーン別の詳細データと全体サマリーを確認できます

4. **Excelダウンロード**
   - 「Excelダウンロード」ボタンをクリック
   - Excelファイルがダウンロードされます
   - ファイル名: `google_ads_report_YYYY_MM_CUSTOMERID.xlsx`

### 本番環境へのデプロイ

```bash
# ビルド
pnpm build

# 本番サーバー起動
pnpm start
```

## プロジェクト構成

```
ads-report-generator/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── reports/
│   │   │       └── route.ts          # APIルート（GET/POST）
│   │   ├── layout.tsx                # ルートレイアウト
│   │   ├── page.tsx                  # メインページ
│   │   └── globals.css               # グローバルスタイル
│   ├── lib/
│   │   ├── googleAdsClient.ts        # Google Ads API クライアント
│   │   ├── excelGenerator.ts        # Excel生成ロジック
│   │   ├── yahooAdsClient.ts         # Yahoo Ads用（将来的な拡張）
│   │   └── fileStore.ts              # ファイルストレージ
│   ├── services/
│   │   ├── reportService.ts          # レポート生成サービス
│   │   ├── dataAggregation.ts        # データ集計
│   │   └── calculation.ts            # 指標計算
│   └── types/
│       └── index.ts                  # TypeScript型定義
├── .env.local                        # 環境変数（Gitに含めない）
├── next.config.ts                    # Next.js設定
├── package.json                      # 依存関係
├── tsconfig.json                     # TypeScript設定
└── README.md                         # このファイル
```

## API エンドポイント

### GET `/api/reports`

月間レポートデータを取得します。

**クエリパラメータ:**
- `customerId` (required): Google Ads Customer ID
- `year` (required): 年 (例: 2024)
- `month` (required): 月 (1-12)

**レスポンス:**
```json
{
  "success": true,
  "data": {
    "year": 2024,
    "month": 11,
    "customerId": "6209689093",
    "customerName": "Example Company",
    "campaigns": [...],
    "summary": {
      "impressions": 100000,
      "clicks": 5000,
      "cost": 50000,
      "conversions": 100,
      "conversionValue": 500000,
      "ctr": 5.0,
      "cpc": 10,
      "cpa": 500,
      "roas": 10.0
    },
    "generatedAt": "2024-11-07T12:00:00.000Z"
  }
}
```

### POST `/api/reports`

月間レポートをExcel形式でダウンロードします。

**リクエストボディ:**
```json
{
  "customerId": "6209689093",
  "year": 2024,
  "month": 11
}
```

**レスポンス:**
- Excel形式のファイル（.xlsx）

## 主要な指標

レポートには以下の指標が含まれます：

- **Impressions（表示回数）**: 広告が表示された回数
- **Clicks（クリック数）**: 広告がクリックされた回数
- **Cost（コスト）**: 広告費用（円）
- **Conversions（コンバージョン数）**: 目標達成数
- **Conversion Value（コンバージョン値）**: コンバージョンの価値（円）
- **CTR（クリック率）**: クリック数 ÷ 表示回数 × 100 (%)
- **CPC（クリック単価）**: コスト ÷ クリック数（円）
- **CPA（コンバージョン単価）**: コスト ÷ コンバージョン数（円）
- **ROAS（広告費用対効果）**: コンバージョン値 ÷ コスト

## トラブルシューティング

### Google Ads API接続エラー

**エラー:** `Failed to fetch Google Ads data`

**原因と解決策:**
1. 環境変数が正しく設定されているか確認
2. Refresh Tokenが期限切れになっていないか確認
3. Customer IDが正しいか確認（ハイフンなしの10桁）
4. Developer Tokenが承認されているか確認

### ビルドエラー

**エラー:** `Reading source code for parsing failed`

**解決策:**
- ファイルのエンコーディングがUTF-8であることを確認
- キャッシュをクリア: `pnpm clean` （または `.next` フォルダを削除）

### データが表示されない

**原因と解決策:**
1. 指定した期間にキャンペーンデータが存在するか確認
2. キャンペーンが有効（ENABLED）になっているか確認
3. ブラウザの開発者ツールでネットワークエラーを確認

## 今後の拡張予定

- [ ] Yahoo Ads API対応
- [ ] 複数アカウントの一括レポート生成
- [ ] レポートテンプレートのカスタマイズ
- [ ] スケジュール実行機能（定期レポート自動生成）
- [ ] グラフ・チャート表示
- [ ] CSV形式のエクスポート
- [ ] レポート履歴の保存

## ライセンス

MIT

## サポート

問題が発生した場合は、Issueを作成してください。

## 貢献

プルリクエストを歓迎します。大きな変更の場合は、まずIssueを開いて変更内容を議論してください。
