import ExcelJS from 'exceljs';
import {
  AdGroupReport,
  CommonMetrics,
  DailyReport,
  DemographicReport,
  ExcelReportData,
  LocationMetrics,
  ReportMetrics,
  SearchQueryReport,
  YahooReports,
} from '@/types';
import { combineOverview, CombinedOverview } from '@/services/combine';
import { addCharts, ChartSpec } from '@/lib/excelCharts';
import { AGE_ORDER, getAgeLabel, getDayOfWeekLabel, getMatchTypeLabel } from '@/lib/format';
import { ChangeKind, change, comparisonOf } from '@/services/comparison';
import { pivotGender } from '@/services/gender';

const YEN = '"¥"#,##0';
const PCT = '0.00%';

// 指標列の定義。% 指標は 100 倍値なので 1/100 して Excel の % 表示にする。
// 文字列を返したセル（比較できない「—」など）は表示形式を付けず右寄せ。format は行ごとに変えてもよい
interface MetricColumn<M> {
  header: string;
  get: (m: M) => number | string;
  format: string | ((m: M) => string);
}

// 月別要約・デバイス別・キャンペーン要約の 12 指標（CLAUDE.md の順）
const SUMMARY_COLUMNS: MetricColumn<ReportMetrics>[] = [
  { header: '表示回数', get: (m) => m.impressions, format: '#,##0' },
  { header: 'クリック数', get: (m) => m.clicks, format: '#,##0' },
  { header: 'クリック率', get: (m) => m.ctr / 100, format: PCT },
  { header: 'クリック単価', get: (m) => m.cpc, format: YEN },
  { header: '広告費用', get: (m) => m.cost, format: YEN },
  { header: '上部表示率', get: (m) => m.topImpressionPercentage, format: PCT },
  { header: 'CV数', get: (m) => m.conversions, format: '#,##0.00' },
  { header: '転換率', get: (m) => m.conversionRate / 100, format: PCT },
  { header: '転換コスト', get: (m) => m.cpa, format: YEN },
  { header: '売上÷転換数', get: (m) => m.revenuePerConversion, format: YEN },
  { header: '売上', get: (m) => m.revenue, format: YEN },
  { header: 'ROAS', get: (m) => m.roas / 100, format: PCT },
];

// 日別・デモグラフィック・検索クエリ・広告グループの 10 指標（画面と同じ）
const DETAIL_COLUMNS: MetricColumn<CommonMetrics>[] = [
  { header: '表示回数', get: (m) => m.impressions, format: '#,##0' },
  { header: 'クリック数', get: (m) => m.clicks, format: '#,##0' },
  { header: 'クリック率', get: (m) => m.ctr / 100, format: PCT },
  { header: 'クリック単価', get: (m) => m.cpc, format: YEN },
  { header: '広告費用', get: (m) => m.cost, format: YEN },
  { header: 'CV数', get: (m) => m.conversions, format: '#,##0.00' },
  { header: '転換率', get: (m) => m.conversionRate / 100, format: PCT },
  { header: '転換コスト', get: (m) => m.cpa, format: YEN },
  { header: '売上÷転換数', get: (m) => m.averageOrderValue, format: YEN },
  { header: 'ROAS', get: (m) => m.roas / 100, format: PCT },
];

const HEADER_ROW = 4;
const COLORS = {
  header: 'FF1F4E79',
  total: 'FFDDEBF7',
  border: 'FFBFBFBF',
  bar: '4472C4',
  line: 'ED7D31',
  slices: ['4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5'],
};

const NOTE_SCOPE = '※ 集計対象は全キャンペーン（停止中・削除済みを含む）';
const NOTE_TOP_IMPRESSION =
  '※ 上部表示率：検索結果の上部（自然検索結果より上）に表示された割合。掲載順位は Google 広告 API で提供終了のため代わりに掲載';
const NOTE_NO_PMAX = '※ P-MAX キャンペーンの実績は含まない（Google 広告 API の仕様）。そのためアカウント合計より小さくなる';

const colLetter = (n: number) => String.fromCharCode(64 + n); // 26 列以内

interface TableRow<M> {
  labels: string[]; // 先頭のラベル列（キャンペーン名＋広告グループ名など複数可）
  metrics: M;
  isTotal?: boolean;
}

interface TableResult {
  firstDataRow: number;
  lastDataRow: number;
  nextRow: number;
  col: (header: string) => string; // 指標名 → 列記号
}

/**
 * タイトル・見出し・表・注記を書き込み、データ行の範囲と次の空き行を返す
 */
function writeTableSheet<M>(
  ws: ExcelJS.Worksheet,
  opts: {
    title: string;
    subtitle: string;
    // 2つ目以降の表を同じシートに書くとき：見出し行の位置（その1行上に title を小見出しとして書く）
    headerRow?: number;
    labelHeaders: string[];
    labelWidths: number[];
    columns: MetricColumn<M>[];
    rows: TableRow<M>[];
    notes: string[];
  }
): TableResult {
  const labelCount = opts.labelHeaders.length;
  const totalCols = labelCount + opts.columns.length;

  const headerRow = opts.headerRow ?? HEADER_ROW;
  const isFirstTable = headerRow === HEADER_ROW;
  if (isFirstTable) {
    ws.getCell('A1').value = opts.title;
    ws.getCell('A1').font = { bold: true, size: 14 };
    ws.getCell('A2').value = opts.subtitle;
    ws.getCell('A2').font = { color: { argb: 'FF595959' } };
  } else {
    ws.getCell(`A${headerRow - 1}`).value = opts.title;
    ws.getCell(`A${headerRow - 1}`).font = { bold: true, size: 12 };
  }

  // 見出し
  const header = ws.getRow(headerRow);
  header.values = [...opts.labelHeaders, ...opts.columns.map((c) => c.header)];
  header.height = 30;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.header } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });

  // データ
  let r = headerRow + 1;
  for (const row of opts.rows) {
    const excelRow = ws.getRow(r);
    row.labels.forEach((label, i) => (excelRow.getCell(i + 1).value = label));
    opts.columns.forEach((c, i) => {
      const cell = excelRow.getCell(labelCount + i + 1);
      const value = c.get(row.metrics);
      cell.value = value;
      if (typeof value === 'number') {
        cell.numFmt = typeof c.format === 'function' ? c.format(row.metrics) : c.format;
      } else {
        cell.alignment = { horizontal: 'right' };
      }
    });
    if (row.isTotal) {
      excelRow.font = { bold: true };
      for (let c = 1; c <= totalCols; c++) {
        excelRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.total } };
      }
    }
    r++;
  }
  if (opts.rows.length === 0) {
    ws.getCell(`A${r}`).value = 'データがありません';
    r++;
  }
  const lastTableRow = r - 1;

  // 罫線
  for (let i = headerRow; i <= lastTableRow; i++) {
    for (let c = 1; c <= totalCols; c++) {
      ws.getRow(i).getCell(c).border = {
        top: { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left: { style: 'thin', color: { argb: COLORS.border } },
        right: { style: 'thin', color: { argb: COLORS.border } },
      };
    }
  }

  // 注記
  r++;
  for (const note of opts.notes) {
    ws.getCell(`A${r}`).value = note;
    ws.getCell(`A${r}`).font = { size: 9, color: { argb: 'FF7F7F7F' } };
    r++;
  }

  opts.labelWidths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  opts.columns.forEach((_, i) => (ws.getColumn(labelCount + i + 1).width = 13));
  if (isFirstTable) ws.views = [{ state: 'frozen', xSplit: labelCount, ySplit: HEADER_ROW }];

  const dataRowCount = opts.rows.filter((row) => !row.isTotal).length;
  return {
    firstDataRow: headerRow + 1,
    lastDataRow: headerRow + dataRowCount,
    nextRow: r,
    col: (h) => colLetter(labelCount + opts.columns.findIndex((c) => c.header === h) + 1),
  };
}

// 広告費用（棒・左軸）と CV 数（折れ線・右軸）のグラフ
function costAndConversionsChart(
  ws: ExcelJS.Worksheet,
  t: TableResult,
  title: string,
  categories: string[],
  costs: number[],
  conversions: number[],
  width = 10
): ChartSpec {
  return {
    type: 'barLine',
    sheetId: ws.id,
    sheetName: ws.name,
    title,
    categoriesRef: `A${t.firstDataRow}:A${t.lastDataRow}`,
    categories,
    bar: {
      name: '広告費用',
      nameRef: `${t.col('広告費用')}${HEADER_ROW}`,
      valuesRef: `${t.col('広告費用')}${t.firstDataRow}:${t.col('広告費用')}${t.lastDataRow}`,
      values: costs.map(Math.round),
      color: COLORS.bar,
      numFormat: YEN,
    },
    line: {
      name: 'CV数',
      nameRef: `${t.col('CV数')}${HEADER_ROW}`,
      valuesRef: `${t.col('CV数')}${t.firstDataRow}:${t.col('CV数')}${t.lastDataRow}`,
      values: conversions,
      color: COLORS.line,
      numFormat: '#,##0',
    },
    anchor: { fromCol: 0, fromRow: t.nextRow, toCol: width, toRow: t.nextRow + 20 },
  };
}

const ZERO: CommonMetrics = {
  impressions: 0,
  clicks: 0,
  ctr: 0,
  cpc: 0,
  cost: 0,
  conversions: 0,
  conversionRate: 0,
  cpa: 0,
  averageOrderValue: 0,
  roas: 0,
};

// 1媒体分のシート（月別要約〜広告グループ）を作るための入力
interface MediaSheetsInput {
  name: string; // シートのタイトルに入れる媒体名
  prefix: string; // シート名の頭（Yahoo があるときは "G " / "Y "）
  data: ExcelReportData; // 月別要約・デバイス別・キャンペーン要約
  daily: DailyReport;
  demographic?: DemographicReport; // 性別・年齢（Yahoo 検索広告にはない）
  locations: LocationMetrics[];
  searchQuery: SearchQueryReport;
  adGroup: AdGroupReport;
  isGoogle: boolean; // P-MAX の注記を出すか
}

// 月次画面・まとめて PDF と同じ明細（日別・デモグラフィック・検索クエリ・広告グループ）
export interface ExcelDetailData {
  daily: DailyReport;
  demographic: DemographicReport;
  searchQuery: SearchQueryReport;
  adGroup: AdGroupReport;
}

/**
 * Excel レポートを生成
 * Google：月別要約・デバイス別・キャンペーン要約・日別・曜日別・時間帯別・性別・年齢別・地域別・検索クエリ・広告グループ
 * Yahoo があれば、先頭に媒体合計（媒体別・合計の月別要約）、末尾に Yahoo の各シート（性別・年齢別を除く）を追加
 */
export async function generateExcelReport(
  data: ExcelReportData,
  details: ExcelDetailData,
  yahoo?: YahooReports | null
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Ads Report Generator';
  workbook.created = new Date(data.generatedAt);

  const customer = data.customerName ? `${data.customerName}（${data.customerId}）` : data.customerId;
  const subtitle = (period: string) =>
    `${customer}　対象期間：${period}　作成：${new Date(data.generatedAt).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })}`;
  const charts: ChartSpec[] = [];

  if (yahoo) addCombinedSheets(workbook, charts, subtitle, combineOverview(data, yahoo.overview));

  addMediaSheets(workbook, charts, subtitle, {
    name: 'Google 広告',
    prefix: yahoo ? 'G ' : '',
    data,
    daily: details.daily,
    demographic: details.demographic,
    locations: details.demographic.locationData,
    searchQuery: details.searchQuery,
    adGroup: details.adGroup,
    isGoogle: true,
  });

  if (yahoo) {
    addMediaSheets(workbook, charts, subtitle, {
      name: 'Yahoo!広告（検索）',
      prefix: 'Y ',
      data: yahoo.overview,
      daily: yahoo.daily,
      locations: yahoo.locations,
      searchQuery: yahoo.searchQuery,
      adGroup: yahoo.adGroup,
      isGoogle: false,
    });
  }


  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  return addCharts(buffer, charts);
}

// ===== 前月比・前年同月比 =====
// 率の指標はポイント差（pt）、それ以外は増減率。画面（src/services/comparison.ts）と同じ考え方
const POINT_METRICS = new Set(['クリック率', '上部表示率', '転換率', 'ROAS']);
const CHANGE_FORMAT: Record<ChangeKind, string> = {
  ratio: '"▲"0.0%;"▼"0.0%;"±"0.0%',
  point: '"▲"0.00"pt";"▼"0.00"pt";"±"0.00"pt"',
};

function addComparisonSheet(
  ws: ExcelJS.Worksheet,
  title: string,
  subtitle: (period: string) => string,
  data: Pick<ExcelReportData, 'monthly' | 'sameMonthLastYear'>
) {
  const current = data.monthly[data.monthly.length - 1];
  const { previousMonth, sameMonthLastYear } = comparisonOf(data);
  const [y, m] = current.month.split('-').map(Number);
  const label = (ym: string) => ym.replace('-', '/');
  const lastYearLabel = `${y - 1}/${String(m).padStart(2, '0')}`;
  const previousLabel = data.monthly.length >= 2 ? label(data.monthly[data.monthly.length - 2].month) : '—';

  type Row = { col: MetricColumn<ReportMetrics>; kind: ChangeKind };
  const formatOf = (r: Row) => (typeof r.col.format === 'string' ? r.col.format : r.col.format(current));
  const value = (r: Row, metrics: ReportMetrics | undefined) => (metrics ? r.col.get(metrics) : '—');
  // Excel 用の値は % 指標が 1/100 なので、ポイント差は 100 倍して pt にする
  const diff = (r: Row, base: ReportMetrics | undefined): number | string => {
    if (!base) return '—';
    const a = Number(r.col.get(current));
    const b = Number(r.col.get(base));
    const v = r.kind === 'point' ? change(a * 100, b * 100, 'point') : change(a, b, 'ratio');
    if (v === null) return '—';
    return r.kind === 'point' ? v : v / 100;
  };

  writeTableSheet<Row>(ws, {
    title,
    subtitle: subtitle(`${label(current.month)}（前月 ${previousLabel}・前年同月 ${lastYearLabel}）`),
    labelHeaders: ['指標'],
    labelWidths: [14],
    columns: [
      { header: `当月（${label(current.month)}）`, get: (r) => value(r, current), format: formatOf },
      { header: `前月（${previousLabel}）`, get: (r) => value(r, previousMonth), format: formatOf },
      { header: '前月比', get: (r) => diff(r, previousMonth), format: (r) => CHANGE_FORMAT[r.kind] },
      { header: `前年同月（${lastYearLabel}）`, get: (r) => value(r, sameMonthLastYear), format: formatOf },
      { header: '前年同月比', get: (r) => diff(r, sameMonthLastYear), format: (r) => CHANGE_FORMAT[r.kind] },
    ],
    rows: SUMMARY_COLUMNS.map((col) => ({
      labels: [col.header],
      metrics: { col, kind: POINT_METRICS.has(col.header) ? 'point' : 'ratio' },
    })),
    notes: [
      '※ 件数・金額は増減率、クリック率・上部表示率・転換率・ROAS はポイント差（pt）。比較先の月に実績がない場合・比較先が 0 の場合は「—」',
      NOTE_SCOPE,
    ],
  });
}

// 媒体合計：対象月の媒体別（Google / Yahoo / 合計）と、合算の月別要約
function addCombinedSheets(
  workbook: ExcelJS.Workbook,
  charts: ChartSpec[],
  subtitle: (period: string) => string,
  combined: CombinedOverview
) {
  const target = `${combined.year}年${combined.month}月`;
  const [google, yahoo, total] = combined.byMedia;
  writeTableSheet(workbook.addWorksheet('媒体別'), {
    title: '媒体別（Google 広告 ＋ Yahoo!広告）',
    subtitle: subtitle(target),
    labelHeaders: ['媒体'],
    labelWidths: [20],
    columns: SUMMARY_COLUMNS,
    rows: [
      { labels: [google.media], metrics: google },
      { labels: [yahoo.media], metrics: yahoo },
      { labels: ['合計'], metrics: total, isTotal: true },
    ],
    notes: [NOTE_SCOPE, NOTE_TOP_IMPRESSION, '※ 合計の上部表示率は両媒体の表示回数で加重平均'],
  });

  const ws = workbook.addWorksheet('合計 月別要約');
  const labels = combined.monthly.map((m) => m.month.replace('-', '/'));
  const t = writeTableSheet(ws, {
    title: '媒体合計 月別要約（直近12ヶ月）',
    subtitle: subtitle(`${labels[0]}〜${labels[labels.length - 1]}`),
    labelHeaders: ['月'],
    labelWidths: [12],
    columns: SUMMARY_COLUMNS,
    rows: [
      ...combined.monthly.map((m, i) => ({ labels: [labels[i]], metrics: m })),
      { labels: ['合計'], metrics: combined.monthlyTotal, isTotal: true },
    ],
    notes: ['※ Google 広告と Yahoo!広告（検索）の合計', NOTE_SCOPE],
  });
  charts.push(
    costAndConversionsChart(
      ws,
      t,
      '媒体合計 広告費用・CV数の推移',
      labels,
      combined.monthly.map((m) => m.cost),
      combined.monthly.map((m) => m.conversions)
    )
  );

  addComparisonSheet(workbook.addWorksheet('合計 前月比・前年同月比'), '媒体合計 前月比・前年同月比', subtitle, combined);
}

// 1媒体分のシート
function addMediaSheets(
  workbook: ExcelJS.Workbook,
  charts: ChartSpec[],
  subtitle: (period: string) => string,
  media: MediaSheetsInput
) {
  const { data } = media;
  const target = `${data.year}年${data.month}月`;
  const sheet = (name: string) => workbook.addWorksheet(media.prefix + name);

  // ===== 月別要約 =====
  const ws1 = sheet('月別要約');
  const first = data.monthly[0]?.month.replace('-', '/') ?? '';
  const last = data.monthly[data.monthly.length - 1]?.month.replace('-', '/') ?? '';
  const monthLabels = data.monthly.map((m) => m.month.replace('-', '/'));
  const t1 = writeTableSheet(ws1, {
    title: `${media.name} 月別要約（直近12ヶ月）`,
    subtitle: subtitle(`${first}〜${last}`),
    labelHeaders: ['月'],
    labelWidths: [12],
    columns: SUMMARY_COLUMNS,
    rows: [
      ...data.monthly.map((m, i) => ({ labels: [monthLabels[i]], metrics: m })),
      { labels: ['合計'], metrics: data.monthlyTotal, isTotal: true },
    ],
    notes: [NOTE_SCOPE, NOTE_TOP_IMPRESSION],
  });
  charts.push(
    costAndConversionsChart(
      ws1,
      t1,
      '広告費用・CV数の推移',
      monthLabels,
      data.monthly.map((m) => m.cost),
      data.monthly.map((m) => m.conversions)
    )
  );

  // ===== 前月比・前年同月比 =====
  addComparisonSheet(sheet('前月比・前年同月比'), `${media.name} 前月比・前年同月比`, subtitle, data);

  // ===== デバイス別 =====
  const ws2 = sheet('デバイス別');
  const t2 = writeTableSheet(ws2, {
    title: `${media.name} デバイス別`,
    subtitle: subtitle(target),
    labelHeaders: ['デバイス'],
    labelWidths: [12],
    columns: SUMMARY_COLUMNS,
    rows: [
      ...data.devices.map((d) => ({ labels: [d.device], metrics: d })),
      ...(data.devices.length > 0 ? [{ labels: ['合計'], metrics: data.deviceTotal, isTotal: true }] : []),
    ],
    notes: [NOTE_SCOPE, NOTE_TOP_IMPRESSION],
  });
  if (data.deviceTotal.cost > 0) {
    charts.push({
      type: 'pie',
      sheetId: ws2.id,
      sheetName: ws2.name,
      title: '広告費用の構成比',
      categoriesRef: `A${t2.firstDataRow}:A${t2.lastDataRow}`,
      categories: data.devices.map((d) => d.device),
      series: {
        name: '広告費用',
        nameRef: `${t2.col('広告費用')}${HEADER_ROW}`,
        valuesRef: `${t2.col('広告費用')}${t2.firstDataRow}:${t2.col('広告費用')}${t2.lastDataRow}`,
        values: data.devices.map((d) => Math.round(d.cost)),
        color: COLORS.bar,
      },
      sliceColors: COLORS.slices,
      anchor: { fromCol: 0, fromRow: t2.nextRow, toCol: 7, toRow: t2.nextRow + 18 },
    });
  }

  // ===== キャンペーン要約 =====
  const ws3 = sheet('キャンペーン要約');
  writeTableSheet(ws3, {
    title: `${media.name} キャンペーン要約（ROAS 上位10件）`,
    subtitle: subtitle(target),
    labelHeaders: ['キャンペーン名'],
    labelWidths: [40],
    columns: SUMMARY_COLUMNS,
    rows: data.topCampaigns.map((c) => ({ labels: [c.campaignName], metrics: c })),
    notes: ['※ 広告費用が発生したキャンペーンのうち ROAS の高い順に上位10件（同率は広告費用の多い順）', NOTE_SCOPE, NOTE_TOP_IMPRESSION],
  });

  // ===== 日別（実績のない日も 0 で出す） =====
  const { daily } = media;
  const ws4 = sheet('日別');
  const daysInMonth = new Date(data.year, data.month, 0).getDate();
  const byDate = new Map(daily.dailyData.map((d) => [d.date, d]));
  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const date = `${data.year}-${String(data.month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
    const dow = getDayOfWeekLabel(['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'][new Date(data.year, data.month - 1, i + 1).getDay()]);
    return { label: `${data.month}/${i + 1}（${dow}）`, metrics: byDate.get(date) ?? ZERO };
  });
  const t4 = writeTableSheet(ws4, {
    title: `${media.name} 日別`,
    subtitle: subtitle(target),
    labelHeaders: ['日付'],
    labelWidths: [14],
    columns: DETAIL_COLUMNS,
    rows: [...days.map((d) => ({ labels: [d.label], metrics: d.metrics })), { labels: ['合計'], metrics: daily.summary, isTotal: true }],
    notes: [NOTE_SCOPE],
  });
  charts.push(
    costAndConversionsChart(
      ws4,
      t4,
      '日別 広告費用・CV数',
      days.map((d) => d.label),
      days.map((d) => d.metrics.cost),
      days.map((d) => d.metrics.conversions),
      12
    )
  );

  // ===== 曜日別 =====
  const ws5 = sheet('曜日別');
  const t5 = writeTableSheet(ws5, {
    title: `${media.name} 曜日別`,
    subtitle: subtitle(target),
    labelHeaders: ['曜日'],
    labelWidths: [10],
    columns: DETAIL_COLUMNS,
    rows: [
      ...daily.dayOfWeekData.map((d) => ({ labels: [getDayOfWeekLabel(d.dayOfWeek)], metrics: d })),
      { labels: ['合計'], metrics: daily.summary, isTotal: true },
    ],
    notes: [NOTE_SCOPE],
  });
  charts.push(
    costAndConversionsChart(
      ws5,
      t5,
      '曜日別 広告費用・CV数',
      daily.dayOfWeekData.map((d) => getDayOfWeekLabel(d.dayOfWeek)),
      daily.dayOfWeekData.map((d) => d.cost),
      daily.dayOfWeekData.map((d) => d.conversions)
    )
  );

  // ===== 時間帯別（0〜23 時をすべて出す） =====
  const ws6 = sheet('時間帯別');
  const hourLabels = daily.hourOfDayData.map((h) => `${h.hour}時台`);
  const t6 = writeTableSheet(ws6, {
    title: `${media.name} 時間帯別`,
    subtitle: subtitle(target),
    labelHeaders: ['時間帯'],
    labelWidths: [10],
    columns: DETAIL_COLUMNS,
    rows: [
      ...daily.hourOfDayData.map((h, i) => ({ labels: [hourLabels[i]], metrics: h })),
      { labels: ['合計'], metrics: daily.summary, isTotal: true },
    ],
    notes: [NOTE_SCOPE],
  });
  charts.push(
    costAndConversionsChart(
      ws6,
      t6,
      '時間帯別 広告費用・CV数',
      hourLabels,
      daily.hourOfDayData.map((h) => h.cost),
      daily.hourOfDayData.map((h) => h.conversions),
      12
    )
  );

  // ===== 性別・年齢別（Google のみ）・地域別 =====
  const { demographic } = media;
  if (demographic) {
    // 画面と同じ：性別ごとの表（合計行つき）＋ 性別×デバイス（広告費用・CV数）のクロス表
    const pivot = pivotGender(demographic.genderData);
    const wsGender = sheet('性別');
    const tGender = writeTableSheet(wsGender, {
      title: `${media.name} 性別`,
      subtitle: subtitle(target),
      labelHeaders: ['性別'],
      labelWidths: [14],
      columns: DETAIL_COLUMNS,
      rows: [
        ...pivot.genders.map((g) => ({ labels: [g.gender], metrics: g })),
        { labels: ['合計'], metrics: pivot.total, isTotal: true },
      ],
      notes: [],
    });
    const TOTAL = '合計';
    const cellOf = (gender: string, device: string) =>
      gender === TOTAL ? pivot.deviceTotal(device) : pivot.cell(gender, device);
    const totalOf = (gender: string) => (gender === TOTAL ? pivot.total : pivot.genders.find((g) => g.gender === gender));
    writeTableSheet<string>(wsGender, {
      title: '性別×デバイス（広告費用・CV数）',
      subtitle: '',
      headerRow: tGender.nextRow + 1,
      labelHeaders: ['性別'],
      labelWidths: [14],
      columns: [
        ...pivot.devices.flatMap((device): MetricColumn<string>[] => [
          { header: `${device} 広告費用`, get: (g) => cellOf(g, device)?.cost ?? 0, format: YEN },
          { header: `${device} CV数`, get: (g) => cellOf(g, device)?.conversions ?? 0, format: '#,##0.00' },
        ]),
        { header: '合計 広告費用', get: (g) => totalOf(g)?.cost ?? 0, format: YEN },
        { header: '合計 CV数', get: (g) => totalOf(g)?.conversions ?? 0, format: '#,##0.00' },
      ],
      rows: [
        ...pivot.genders.map((g) => ({ labels: [g.gender], metrics: g.gender })),
        { labels: [TOTAL], metrics: TOTAL, isTotal: true },
      ],
      notes: [NOTE_NO_PMAX, NOTE_SCOPE],
    });

    const ages = [...demographic.ageData].sort((a, b) => AGE_ORDER.indexOf(a.ageRange) - AGE_ORDER.indexOf(b.ageRange));
    writeTableSheet(sheet('年齢別'), {
      title: `${media.name} 年齢別`,
      subtitle: subtitle(target),
      labelHeaders: ['年齢層'],
      labelWidths: [12],
      columns: DETAIL_COLUMNS,
      rows: ages.map((a) => ({ labels: [getAgeLabel(a.ageRange)], metrics: a })),
      notes: [NOTE_NO_PMAX, NOTE_SCOPE],
    });
  }

  writeTableSheet(sheet('地域別'), {
    title: `${media.name} 地域別（広告費上位20件）`,
    subtitle: subtitle(target),
    labelHeaders: ['地域'],
    labelWidths: [12],
    columns: DETAIL_COLUMNS,
    rows: media.locations.map((l) => ({ labels: [l.location], metrics: l })),
    notes: ['※ ユーザーの所在地（都道府県）別。広告費の多い順に上位20件', NOTE_SCOPE],
  });

  // ===== 検索クエリ =====
  writeTableSheet(sheet('検索クエリ'), {
    title: `${media.name} 検索クエリ（広告費上位50件）`,
    subtitle: subtitle(target),
    labelHeaders: ['検索クエリ', 'マッチタイプ'],
    labelWidths: [36, 14],
    columns: DETAIL_COLUMNS,
    rows: media.searchQuery.searchQueries.map((q) => ({
      labels: [q.searchTerm, getMatchTypeLabel(q.matchType)],
      metrics: q,
    })),
    notes: ['※ 同じクエリでもマッチタイプが違えば別の行', NOTE_SCOPE],
  });

  // ===== 広告グループ =====
  writeTableSheet(sheet('広告グループ'), {
    title: `${media.name} 広告グループ別（広告費の多い順）`,
    subtitle: subtitle(target),
    labelHeaders: ['キャンペーン名', '広告グループ名'],
    labelWidths: [30, 30],
    columns: DETAIL_COLUMNS,
    rows: media.adGroup.adGroups.map((g) => ({ labels: [g.campaignName, g.adGroupName], metrics: g })),
    notes: media.isGoogle ? ['※ P-MAX キャンペーンは広告グループがないため含まない', NOTE_SCOPE] : [NOTE_SCOPE],
  });

}
