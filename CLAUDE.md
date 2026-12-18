## プロジェクト概要

**プロジェクト名**：Ads Report Generator
**説明**：Google 広告・Yahoo!広告（検索広告）のクライアント別レポートを画面表示・Excel 出力する社内ツール（Yahoo は設定したクライアントのみ）
**技術スタック**：Next.js 16（App Router / Turbopack）+ React 19 + TypeScript + Tailwind CSS 4 + google-ads-api 26 + exceljs + jszip
**パッケージマネージャー**：**pnpm のみ**（npm / yarn で入れるとロックファイルが増えるので使わない）
**データ保存**：DB なし。クライアント設定は `data/clients.json`、API 取得結果は `.cache/reports/` に JSON キャッシュ

---

## システム仕様

### 機能概要

- **クライアント選択**：`data/clients.json` に登録したクライアント（Google 広告アカウント）を各画面のプルダウンで選ぶ（選択はブラウザに記憶）
- **画面表示**：月次・日別・デモグラフィック・検索クエリ・広告グループ別の各レポート
- **Excel 出力**：月次画面の「Excel ダウンロード」で 12 シート構成の Excel を生成（画面・まとめて PDF と同じ内容。下記）
- **まとめて PDF**：月次画面の「まとめてPDF」で `/report` を開き、1クライアント・1ヶ月分の全レポートを1ページに並べる。「PDFで保存」でブラウザの印刷（A4 横）から PDF にする（サーバー側で PDF は生成しない）
- **グラフ**：画面のグラフは自前の HTML/CSS 部品（`src/components/charts/`）。印刷にもそのまま出る
- **Yahoo!広告（検索広告のみ）**：`data/clients.json` に `yahooAccountId` があり、`.env.local` に Yahoo の認証情報があるクライアントだけ、各画面・まとめて PDF・Excel に「Google 広告」「Yahoo!広告」の媒体別セクションと、月次画面の先頭に**媒体合算**（媒体別の比較＋合計の12ヶ月推移・デバイス別）を出す。設定がなければ従来どおり Google のみ
  - Yahoo の検索広告には性別・年齢のレポートがないため、デモグラフィックは地域別のみ
  - キャンペーン・検索クエリ・広告グループは媒体ごとに表示（合算しない）

### 画面

| パス | 内容 |
|---|---|
| `/` | 月次レポート（全体サマリー〈前月比・前年同月比つき〉＋キャンペーン別）＋ Excel と同じ内容（12ヶ月推移・デバイス別・上位10件）＋ Excel ダウンロード |
| `/daily` | 日別・曜日別・時間帯別・デバイス別 |
| `/demographics` | 性別（性別ごとの表＋性別×デバイスの表）・年齢別・地域別（上位20件） |
| `/search-query` | 検索クエリ（広告費の多い順に上位50件）＋費用上位10クエリの横棒グラフ |
| `/ad-group` | 広告グループ別（広告費の多い順）＋費用上位10件の横棒グラフ |
| `/report?customerId&year&month` | まとめて PDF 用の印刷ページ（上記すべてを縦に並べる） |
| `/login` | ログイン（`APP_PASSWORD` を設定したときだけ使う） |

### API Route

| エンドポイント | 用途 |
|---|---|
| `POST /api/auth/login` `{password}` ・ `POST /api/auth/logout` ・ `GET /api/auth/session` | ログイン・ログアウト・ログイン機能の有無（ログアウトボタン用） |
| `GET /api/clients` | クライアント一覧（プルダウン用） |
| `GET /api/reports?customerId&year&month` | 月次レポート（JSON） |
| `POST /api/reports` `{customerId, year, month}` | Excel レポート（.xlsx、Google のみ 12 シート／Yahoo あり 25 シート） |
| `GET /api/yahoo-ads/auth` → `/api/yahoo-ads/callback` | Yahoo!広告 API の認可（初回のみ。リフレッシュトークンを HTML で表示。`{success}` 形式の例外） |
| `GET /api/reports/yahoo?customerId&year&month` | Yahoo!広告の全レポート（月次・12ヶ月・日別・検索クエリ・広告グループ・地域）。Yahoo 未設定のクライアントは `data: null` |
| `GET /api/reports/daily` `/demographic` `/search-query` `/ad-group` | 各画面のデータ（クエリは同じ） |
| `GET /api/reports/overview?customerId&year&month` | Excel と同じデータ（12ヶ月・デバイス別・上位10件）を JSON で |

### 出力内容（Excel）

**Yahoo!広告があるクライアントのシート構成**（ない場合は下記の 12 シートのみで、接頭辞なし）
- `媒体別`：対象月の Google / Yahoo / 合計（表のみ。合計の上部表示率は表示回数で加重平均）
- `合計 月別要約`：両媒体を足した12ヶ月推移（表＋グラフ）
- `合計 前月比・前年同月比`：両媒体の合計で前月比・前年同月比
- `G 月別要約` 〜 `G 広告グループ`：Google 広告の 12 シート
- `Y 月別要約` 〜 `Y 広告グループ`：Yahoo!広告の 12 シートから性別・年齢別を除いた 10 シート

**共通ルール**
- 対象月：画面で指定した年月（既定は前月）
- 集計対象：**全キャンペーン**（停止中・削除済みでも期間内に実績があれば含める）。Google 広告管理画面の合計と一致させるため、ステータスで絞り込まない
- 指標（シート1〜3・この順）：表示回数, クリック数, クリック率, クリック単価, 広告費用, 上部表示率, CV数, 転換率, 転換コスト, 売上÷転換数, 売上, ROAS
- 指標（シート4〜11・画面と同じ）：表示回数, クリック数, クリック率, クリック単価, 広告費用, CV数, 転換率, 転換コスト, 売上÷転換数, ROAS（上部表示率・売上は元データにないため出さない）
- 「掲載順位」は Google Ads API で提供終了のため、**上部表示率**（`metrics.top_impression_percentage`）に置き換える
- 「売上」は Google 広告の「コンバージョン値」（`metrics.conversions_value`）
- グラフは画像ではなく Excel ネイティブのグラフ（Excel 上で編集可能）

#### シート1：月別要約
- データ範囲：対象月を含む過去12ヶ月（ローリングウィンドウ）。実績のない月も 0 で行を出す
- 集計単位：アカウント全体（月ごと）＋ 12ヶ月の合計行
- 出力形式：表 + 棒グラフ（広告費用＝棒・左軸、CV数＝折れ線・右軸）

#### 前月比・前年同月比（月別要約の次のシート）
- 行：シート1〜3 と同じ 12 指標。列：当月・前月・前月比・前年同月・前年同月比
- 前月比・前年同月比の考え方は画面と同じ（下記「前月比・前年同月比」）。セルは数値で、▲▼ と % / pt は表示形式で付ける。比較できないときだけ文字の「—」

#### シート2：デバイス別
- データ範囲：対象月
- 集計単位：デバイス別（PC / モバイル / タブレット / テレビ / その他）＋ 合計行
- 出力形式：表 + 円グラフ（広告費用の構成比）

#### シート3：キャンペーン要約（上位10件）
- データ範囲：対象月
- 集計単位：キャンペーン単位
- 出力形式：表のみ
- 抽出条件：広告費用 > 0 のキャンペーンのみ
- ソート順：ROAS 降順（同率は広告費用の多い順）で上位10件

#### シート4〜11：明細（対象月。画面と同じデータ・同じキャッシュを使う）
| シート | 内容 | グラフ |
|---|---|---|
| 日別 | 月の全日（実績のない日も 0）＋合計行 | 広告費用＝棒・CV数＝折れ線 |
| 曜日別 | 日〜土＋合計行 | 同上 |
| 時間帯別 | 0〜23時台＋合計行 | 同上 |
| 性別 | 画面と同じ：性別ごとの表（合計行つき）＋その下に性別×デバイス（広告費用・CV数）の表（P-MAX を含まない） | なし |
| 年齢別 | 年齢層順（P-MAX を含まない） | なし |
| 地域別 | 都道府県、広告費上位20件 | なし |
| 検索クエリ | 広告費上位50件（クエリ×マッチタイプ） | なし |
| 広告グループ | 広告費の多い順（P-MAX を含まない） | なし |

### 前月比・前年同月比（全体サマリー）

実装：`src/services/comparison.ts`・`src/components/reports/SummaryTiles.tsx`

- 前月＝12ヶ月推移の前月、前年同月＝別に取得（`ExcelReportData.sameMonthLastYear`。Google は customer の対象月−12ヶ月、Yahoo は月別レポートを13ヶ月分取る）
- 件数・金額（表示回数・クリック数・費用・CV・CPC・CPA・売上）は増減率（%）、率（クリック率・上部表示率・転換率・ROAS）はポイント差（pt）。増減率で比較先が 0 なら「—」
- 比較先の月に実績がない（広告を出していない）ときは比較しない（「—」）。率が 0% との差になって誤解を招くため
- 増減の良し悪しは指標で逆になる（費用・CPA は増えると悪い）ため、色は付けず ▲▼ で示す
- 媒体合計にも同じ形で出す。Excel は「前月比・前年同月比」シート（12 指標）

### 計算式

実装：`src/services/calculation.ts`

クリック率（CTR）   = クリック数 ÷ 表示回数 × 100 (%)
クリック単価（CPC） = 広告費用 ÷ クリック数
転換率（CVR）      = CV数 ÷ クリック数 × 100 (%)
転換コスト（CPA）  = 広告費用 ÷ CV数
売上÷転換数        = 売上 ÷ CV数
ROAS              = 売上 ÷ 広告費用 × 100 (%)
上部表示率         = API の top_impression_percentage をそのまま使用（合計行は合計期間で API から取得）
※ 分母が 0 の場合は 0
※ 広告費用は API の cost_micros ÷ 1,000,000

---

## セットアップ・運用

### 環境変数（`.env.local`、Git 管理外）

```
GOOGLE_ADS_CLIENT_ID="xxx.apps.googleusercontent.com"
GOOGLE_ADS_CLIENT_SECRET="..."
GOOGLE_ADS_DEVELOPER_TOKEN="..."
GOOGLE_ADS_REFRESH_TOKEN="1//..."
GOOGLE_ADS_CUSTOMER_IDS="1234567890"   # data/clients.json がない場合のみ使用（カンマ区切り）
CACHE_TTL=3600000                      # 任意。直近の月のキャッシュ有効期限（ミリ秒、既定 1 時間）
CACHE_TTL_SETTLED=604800000            # 任意。確定した月（末日から35日経過）の有効期限（ミリ秒、既定 7 日）

# Yahoo!広告（使う場合のみ。3 つそろっていないと Yahoo は出さない）
YAHOO_ADS_CLIENT_ID="..."
YAHOO_ADS_CLIENT_SECRET="..."
YAHOO_ADS_REFRESH_TOKEN="..."          # pnpm yahoo:auth で取得
YAHOO_ADS_API_VERSION="v20"            # 任意。既定 v20
YAHOO_ADS_REDIRECT_URI="..."          # 任意。アプリ登録時のリダイレクト URI（既定 http://localhost:3000/api/yahoo-ads/callback）

# ログイン（他の PC から使う場合は必須）
APP_PASSWORD="..."                     # 設定すると全画面・全 API にログインが必要。未設定なら localhost からのみ使える
AUTH_SECRET="..."                      # 任意。ログイン Cookie の署名鍵（未設定なら APP_PASSWORD から作る＝パスワードを変えると全員ログアウト）
```

- 認証情報は 1 組（1 つの Google ユーザー）で全クライアント共通。そのユーザーが各広告アカウントに直接、または MCC 経由でアクセスできる必要がある
- 環境変数は起動時に読み込まれるため、変更後は `pnpm dev` を再起動する

### クライアント設定（`data/clients.json`、Git 管理外）

```json
[
  { "customerId": "1234567890", "name": "クライアントA" },
  { "customerId": "2345678901", "name": "クライアントB", "loginCustomerId": "9876543210" },
  { "customerId": "3456789012", "name": "クライアントC", "yahooAccountId": "1234567" }
]
```

- `customerId`：Google 広告の顧客 ID（ハイフンあり・なしどちらでも可）
- `name`：プルダウンの表示名
- `loginCustomerId`：**MCC 経由でしかアクセスできない場合のみ** MCC の ID を書く。直接アクセスできるなら省略
- `yahooAccountId`：Yahoo!広告（検索広告）のアカウント ID。書いたクライアントだけ Yahoo を出す（`pnpm yahoo:auth accounts` で一覧を確認できる）
- `yahooBaseAccountId`：Yahoo を **MCC 経由でしかアクセスできない場合のみ** MCC のアカウント ID（API の `x-z-base-account-id`）
- 保存すれば再起動なしで反映される
- 実装：`src/lib/clientConfig.ts`

### リフレッシュトークン

- 失効すると全画面で `invalid_grant` になる。OAuth 2.0 Playground（スコープ `https://www.googleapis.com/auth/adwords`）で再発行し `.env.local` を更新する
- OAuth 同意画面（Google Auth Platform →「対象」）が「テスト中」だとトークンは 7 日で失効する。**「本番環境」に公開してから発行する**

### Google Ads API のバージョン更新（年 1 回程度必要）

- Google Ads API は各バージョンが約 1 年で提供終了する。終了すると全クエリが `Parser cannot parse input: expected a value` や `UNIMPLEMENTED: GRPC target method can't be resolved` で失敗する
- 対処：`pnpm add google-ads-api@latest` → `pnpm exec tsc --noEmit` → 各画面と Excel を実データで確認
- 2026-12 時点：google-ads-api 26.1.0（API v26）

### ログイン認証・他の PC から使う

- 実装：`src/proxy.ts`（Next.js 16 の Proxy＝旧 middleware。全画面・全 API の入口）、`src/lib/auth.ts`
- `APP_PASSWORD` **なし**：`localhost` / `127.0.0.1` からのアクセスだけ許可（それ以外の Host は 403）。`pnpm dev` は 127.0.0.1 でしか待ち受けない
- `APP_PASSWORD` **あり**：未ログインの画面は `/login` へ、API は 401。ログインは共通パスワード 1 つ、署名付き Cookie（httpOnly・30日）。失敗は 1 秒待たせ、15 分に 20 回失敗したら一時停止
- 他の PC から使う手順：`.env.local` に `APP_PASSWORD` を書く → `pnpm build` → `pnpm start`（全インターフェースの 3000 番で待ち受ける）→ 他の PC から `http://<このPCのIP>:3000`
  - 社内 LAN 以外に公開する場合は HTTPS（リバースプロキシなど）を前に置く。HTTP だとパスワードが平文で流れる
  - Yahoo!広告 API の認可（`/api/yahoo-ads/auth`）はリダイレクト URI が localhost なので、サーバーの PC で行う
- 画面はビルド時に静的に作られるため、ログアウトボタン（`src/components/LogoutButton.tsx`）は `/api/auth/session` に問い合わせてから出す

### Yahoo!広告 API（検索広告 API）

- 準備：
  1. 広告管理ツールの「ツール」→「LINEヤフー広告 API 利用申請」から申請する（MCC の管理者権限があるビジネス ID）
  2. 「アプリケーション管理」（https://connect-business.yahoo.co.jp/cooperation ）でアプリを登録し、リダイレクト URI を `http://localhost:3000/api/yahoo-ads/callback` にする（認可 URL の値と完全一致しないと認可画面が「システムエラー」になる）
  3. 表示されたクライアント ID・シークレットを `.env.local` に書き、`pnpm dev` を起動してブラウザで `http://localhost:3000/api/yahoo-ads/auth` を開く → 同意すると `/api/yahoo-ads/callback` にリフレッシュトークンとアカウント一覧が表示される
- リフレッシュトークンは期限なし（認可を取り消すまで有効）。アクセストークン（1時間）は自動で取り直す
- クライアント ID は**6ヶ月 API を使わないと失効**することがある
- API は約半年ごとに新バージョン、各バージョンは約1年で終了。終了したら `YAHOO_ADS_API_VERSION` を上げてフィールド名の変更がないか確認する（2026-12 時点：v20）
- レポートは ReportDefinitionService の add → get（完了待ち）→ download（CSV）→ remove。1回の取得で 5 本のレポートを並列で作る（実装：`src/lib/yahooAdsClient.ts`・`src/lib/yahooReportClient.ts`）
- 仕様：https://ads-developers.yahoo.co.jp/developercenter/ja/ ／ https://github.com/yahoojp-marketing/ads-search-api-documents

### 依存パッケージの脆弱性
- `pnpm audit --prod` で確認し、`pnpm audit --fix` で間接依存の修正版を `pnpm-workspace.yaml` の `overrides` に追加する（google-ads-api・exceljs が古い axios・brace-expansion などを使っているため）
- override で大きなバージョンをまたぐもの（例：exceljs の uuid 8 → 11）は、Excel 出力など実際に動かして確認する
- 2026-12-04 時点：next 16.5.0 / react 19.3.1、脆弱性 0 件

### コマンド

```
pnpm install       # 依存関係のインストール
pnpm dev           # 開発サーバー（http://localhost:3000。127.0.0.1 のみで待ち受け、他の PC からは接続できない）
pnpm build         # 本番ビルド
pnpm lint          # ESLint
pnpm test          # 単体テスト（node:test + tsx。src/**/*.test.ts）
pnpm exec tsc --noEmit   # 型チェック
pnpm yahoo:auth    # Yahoo!広告 API の認可手順の表示・アカウント一覧（accounts）（scripts/yahoo-auth.ts）
```

---

## プロジェクト構造

```
ads-report-generator/
├── .env.local                  # 認証情報（Git 管理外）
├── data/clients.json           # クライアント設定（Git 管理外）
├── .cache/reports/             # API 取得結果のキャッシュ（Git 管理外）
├── pnpm-workspace.yaml         # pnpm のビルドスクリプト許可設定 + overrides（脆弱性のある間接依存の修正版を強制）
├── scripts/yahoo-auth.ts       # Yahoo!広告 API の認可（pnpm yahoo:auth）
└── src/
    ├── proxy.ts                        # 全リクエストの入口：ログイン確認（APP_PASSWORD なしなら localhost のみ許可）
    ├── app/
    │   ├── page.tsx                    # 月次レポート + Excel ダウンロード
    │   ├── login/page.tsx              # ログイン
    │   ├── daily/ demographics/ search-query/ ad-group/   # 各レポート画面
    │   ├── report/page.tsx             # まとめて PDF（全レポートを1ページに）
    │   └── api/
    │       ├── auth/login/ logout/ session/   # ログイン・ログアウト・ログイン機能の有無
    │       ├── clients/route.ts        # クライアント一覧
    │       ├── reports/
    │       │   ├── route.ts            # 月次（GET）/ Excel（POST）
    │       │   └── daily/ demographic/ search-query/ ad-group/ overview/ yahoo/
    │       └── yahoo-ads/auth/ callback/   # Yahoo!広告 API の認可（初回のみ）
    ├── components/
    │   ├── ClientSelector.tsx          # クライアント選択プルダウン
    │   ├── LogoutButton.tsx            # ログアウト（ログインを使っているときだけ右下に表示）
    │   ├── charts/                     # 縦棒・横棒・構成比の帯グラフ（theme.ts に配色）
    │   └── reports/                    # 各レポートの表示部品（各画面と /report で共用）
    │                                   #   CombinedView（媒体合算）・YahooSection / useYahooReports（Yahoo の表示と取得）
    ├── lib/
    │   ├── auth.ts                     # ログイン認証（パスワード照合・署名付き Cookie・総当たり対策）
    │   ├── safeNextPath.ts             # ログイン後の戻り先の検証（画面とサーバーで共用）
    │   ├── clientConfig.ts             # data/clients.json の読み込み
    │   ├── format.ts                   # 画面表示の書式・日本語ラベル（デバイス・曜日・性別・年齢・マッチタイプ）
    │   ├── googleAdsClient.ts          # API クライアント生成（getCustomer）+ 月次・日別
    │   ├── demographicClient.ts        # デモグラフィック
    │   ├── searchQueryClient.ts        # 検索クエリ
    │   ├── adGroupClient.ts            # 広告グループ
    │   ├── excelReportClient.ts        # Excel シート1〜3 用のデータ取得（シート4〜11 は各画面と同じ取得処理）
    │   ├── excelGenerator.ts           # Excel 生成（exceljs）
    │   ├── excelCharts.ts              # xlsx にネイティブグラフを追記（jszip + DrawingML）
    │   ├── yahooAdsClient.ts           # Yahoo!広告 API（OAuth・レポートの作成→ダウンロード・CSV 解析）
    │   ├── errorMessage.ts             # 例外 → 画面に出すメッセージ（google-ads-api のエラーにも対応）
    │   ├── yahooReportClient.ts        # Yahoo の CSV を Google と同じ型（月次・12ヶ月・日別など）に変換
    │   └── cache.ts                    # JSON ファイルキャッシュ
    ├── services/
    │   ├── reportService.ts            # キャッシュ確認 → API 取得 → 保存（Yahoo は generateYahooReports、キャッシュ種別 yahoo）
    │   ├── calculation.ts              # 計算式
    │   └── combine.ts                  # Google ＋ Yahoo の合算（媒体別・12ヶ月・デバイス別）
    └── types/index.ts                  # 型定義
```

### 処理の流れ

```
画面 ──fetch──▶ API Route ──▶ services/reportService.ts
                                   │ .cache/reports/{種別}_{顧客ID}_{年}_{月}.json が有効期限内ならそれを返す
                                   │ （有効期限は対象月で変わる：末日から35日以内は 1 時間、それ以降は 7 日。コンバージョンが後から計上されるため）
                                   ▼
                              lib/*Client.ts ──GAQL──▶ Google Ads API
                              lib/yahooReportClient.ts ──レポート CSV──▶ Yahoo!広告 検索広告 API
```

Yahoo は画面ごとに別の fetch（`/api/reports/yahoo`）で取得し、Google の表示を待たせない。1 回の取得で全画面分をまとめてキャッシュする。

---

## 開発ガイドライン

- **Google Ads API への接続は必ず `getCustomer(customerId)`（`src/lib/googleAdsClient.ts`）を使う**。MCC の login-customer-id 付与と、`data/clients.json` 未登録の顧客 ID の拒否（`requireClient()`）をここで一元管理している。キャッシュのパスも `reportService.ts` の `cachePath()` で登録確認してから作る。`new GoogleAdsApi()` を各ファイルで作らない
- **enum は数値を直書きせず `enumName(enums.Xxx, 値)`（`src/lib/googleAdsClient.ts`）で名前に変換する**。API の数値と名前の対応は直感と一致しない（例：Device は OTHER=5・CONNECTED_TV=6、SearchTermMatchType は BROAD=2・EXACT=3・PHRASE=4）。過去に直書きで取り違えが起きている
- **クエリはキャンペーン・広告グループのステータスで絞り込まない**（管理画面の合計と一致させるため）。代わりに集計後 `hasActivity()`（`src/services/calculation.ts`）で実績ゼロの行を除外する
- 新しい指標計算は `src/services/calculation.ts` の `calculateMetrics()` を使う
- 単体テストは対象ファイルの隣に `*.test.ts` で置く（`node:test` と `node:assert/strict`。追加の依存は入れない）。計算式・enum 変換・CSV 解析・合算を変えたらテストも直して `pnpm test` を通す
- Excel のセルには文字列ではなく数値を入れ、表示形式（`numFmt`）で整える（% 指標は 1/100 して `0.00%`）
- `.env.local`・`data/`・`.cache/` に認証情報やクライアント情報がある。これらをコミットしない。CLAUDE.md などリポジトリ内の文書にもクライアント名・顧客 ID を書かない
- 新しい画面・API Route は `src/proxy.ts` で自動的にログイン必須になる。ログインなしで開く必要があるものだけ `PUBLIC_PATHS` に足す
- 新しい API Route は既存と同じ `{ success, data?, error? }` 形式で返す。エラーメッセージは日本語で、例外からは `errorMessage()`（`src/lib/errorMessage.ts`）で取り出す（サーバーのログは英語のままでよい）
- 画面の表示は `src/components/reports/*View.tsx` に書く（各画面と `/report` の両方に反映される）。書式・ラベルは `src/lib/format.ts` を使う
- グラフは 2 軸にしない（費用と CV 数は別のグラフに分けて並べる）。色は `src/components/charts/theme.ts` の順で、項目ごとに固定（例：デバイス・性別）

---

## 既知の課題・未実装（TODO）

2026-12-04 に洗い出し。上から優先度が高い順。

### 追加機能（候補）
- **PDF を直接ダウンロード**：今はブラウザの印刷画面で保存する。サーバー側でヘッドレスブラウザ（Playwright など）を使い `/report` を PDF にして返す
- PDF に入れる**所見・コメント欄**
- 毎月初めに全クライアント分の PDF・Excel を自動作成
- 複数クライアントの Excel 一括ダウンロード

### Yahoo!広告：実データで未確認の点（2026-12-04 に1アカウント・1ヶ月分で管理画面の合計・広告グループ別の値と一致を確認済み）
- 上部表示率（管理画面の「インプレッションにおけるページ上部の割合」）：アカウント単位のレポートにないため、キャンペーン単位の値を表示回数で加重平均している。キャンペーンが1つなら管理画面と一致（確認済み）、複数あると近似値になる。細かく分けた行（デバイス別など）を加重平均すると分母が違うためずれる
- 検索クエリが「成田 空港 駐 車場」のように語の途中で区切られて返る（Google も同じ。API の値のまま表示）
- 検索広告のみ。ディスプレイ広告は未対応

### 仕様上の制約
- 性別・年齢・広告グループは P-MAX キャンペーンの実績を含まない（API の gender_view / age_range_view / ad_group に P-MAX が出ないため）。アカウント合計より小さくなるのは仕様
- Yahoo!広告の検索広告には性別・年齢のレポートがない
