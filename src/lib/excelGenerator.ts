import ExcelJS from 'exceljs';
import { ExcelReportData, ReportMetrics } from '@/types';
import { addCharts, ChartSpec } from '@/lib/excelCharts';

const YEN = '"¥"#,##0';
const PCT = '0.00%';

// 指標列（全シート共通・CLAUDE.md の順）。percent: true は 100 倍値を Excel の % 表示用に 1/100 する
const METRIC_COLUMNS: { header: string; key: keyof ReportMetrics; format: string; percent?: boolean }[] = [
  { header: '表示回数', key: 'impressions', format: '#,##0' },
  { header: 'クリック数', key: 'clicks', format: '#,##0' },
  { header: 'クリック率', key: 'ctr', format: PCT, percent: true },
  { header: 'クリック単価', key: 'cpc', format: YEN },
  { header: '広告費用', key: 'cost', format: YEN },
  { header: '上部表示率', key: 'topImpressionPercentage', format: PCT },
  { header: 'CV数', key: 'conversions', format: '#,##0.00' },
  { header: '転換率', key: 'conversionRate', format: PCT, percent: true },
  { header: '転換コスト', key: 'cpa', format: YEN },
  { header: '売上÷転換数', key: 'revenuePerConversion', format: YEN },
  { header: '売上', key: 'revenue', format: YEN },
  { header: 'ROAS', key: 'roas', format: PCT, percent: true },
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

// 指標名 → 列番号（1 始まり。A 列はラベル）
const metricCol = (key: keyof ReportMetrics) => METRIC_COLUMNS.findIndex((c) => c.key === key) + 2;
const colLetter = (n: number) => String.fromCharCode(64 + n); // 26 列以内

interface TableRow {
  label: string;
  metrics: ReportMetrics;
  isTotal?: boolean;
}

/**
 * タイトル・見出し・表・注記を書き込み、データ行の範囲と次の空き行を返す
 */
function writeTableSheet(
  ws: ExcelJS.Worksheet,
  opts: { title: string; subtitle: string; labelHeader: string; labelWidth: number; rows: TableRow[]; notes: string[] }
): { firstDataRow: number; lastDataRow: number; nextRow: number } {
  ws.getCell('A1').value = opts.title;
  ws.getCell('A1').font = { bold: true, size: 14 };
  ws.getCell('A2').value = opts.subtitle;
  ws.getCell('A2').font = { color: { argb: 'FF595959' } };

  // 見出し
  const header = ws.getRow(HEADER_ROW);
  header.values = [opts.labelHeader, ...METRIC_COLUMNS.map((c) => c.header)];
  header.height = 30;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.header } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });

  // データ
  let r = HEADER_ROW + 1;
  for (const row of opts.rows) {
    const excelRow = ws.getRow(r);
    excelRow.getCell(1).value = row.label;
    METRIC_COLUMNS.forEach((c, i) => {
      const cell = excelRow.getCell(i + 2);
      const v = row.metrics[c.key];
      cell.value = c.percent ? v / 100 : v;
      cell.numFmt = c.format;
    });
    if (row.isTotal) {
      excelRow.font = { bold: true };
      excelRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.total } };
      });
    }
    r++;
  }
  if (opts.rows.length === 0) {
    ws.getCell(`A${r}`).value = 'データがありません';
    r++;
  }
  const lastTableRow = r - 1;

  // 罫線
  for (let i = HEADER_ROW; i <= lastTableRow; i++) {
    for (let c = 1; c <= METRIC_COLUMNS.length + 1; c++) {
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

  ws.getColumn(1).width = opts.labelWidth;
  METRIC_COLUMNS.forEach((_, i) => (ws.getColumn(i + 2).width = 13));
  ws.views = [{ state: 'frozen', xSplit: 1, ySplit: HEADER_ROW }];

  const dataRowCount = opts.rows.filter((row) => !row.isTotal).length;
  return { firstDataRow: HEADER_ROW + 1, lastDataRow: HEADER_ROW + dataRowCount, nextRow: r };
}

/**
 * Excel レポート（月別要約・デバイス別・キャンペーン要約）を生成
 */
export async function generateExcelReport(data: ExcelReportData): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Ads Report Generator';
  workbook.created = new Date(data.generatedAt);

  const target = `${data.year}年${data.month}月`;
  const customer = data.customerName ? `${data.customerName}（${data.customerId}）` : data.customerId;
  const subtitle = (period: string) =>
    `${customer}　対象期間：${period}　作成：${new Date(data.generatedAt).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' })}`;
  const charts: ChartSpec[] = [];

  // ===== シート1：月別要約 =====
  const ws1 = workbook.addWorksheet('月別要約');
  const first = data.monthly[0]?.month.replace('-', '/') ?? '';
  const last = data.monthly[data.monthly.length - 1]?.month.replace('-', '/') ?? '';
  const monthLabels = data.monthly.map((m) => m.month.replace('-', '/'));
  const t1 = writeTableSheet(ws1, {
    title: 'Google 広告 月別要約（直近12ヶ月）',
    subtitle: subtitle(`${first}〜${last}`),
    labelHeader: '月',
    labelWidth: 12,
    rows: [
      ...data.monthly.map((m, i) => ({ label: monthLabels[i], metrics: m })),
      { label: '合計', metrics: data.monthlyTotal, isTotal: true },
    ],
    notes: [NOTE_SCOPE, NOTE_TOP_IMPRESSION],
  });
  const costCol = colLetter(metricCol('cost'));
  const cvCol = colLetter(metricCol('conversions'));
  charts.push({
    type: 'barLine',
    sheetId: ws1.id,
    sheetName: ws1.name,
    title: '広告費用・CV数の推移',
    categoriesRef: `A${t1.firstDataRow}:A${t1.lastDataRow}`,
    categories: monthLabels,
    bar: {
      name: '広告費用',
      nameRef: `${costCol}${HEADER_ROW}`,
      valuesRef: `${costCol}${t1.firstDataRow}:${costCol}${t1.lastDataRow}`,
      values: data.monthly.map((m) => Math.round(m.cost)),
      color: COLORS.bar,
      numFormat: YEN,
    },
    line: {
      name: 'CV数',
      nameRef: `${cvCol}${HEADER_ROW}`,
      valuesRef: `${cvCol}${t1.firstDataRow}:${cvCol}${t1.lastDataRow}`,
      values: data.monthly.map((m) => m.conversions),
      color: COLORS.line,
      numFormat: '#,##0',
    },
    anchor: { fromCol: 0, fromRow: t1.nextRow, toCol: 10, toRow: t1.nextRow + 20 },
  });

  // ===== シート2：デバイス別 =====
  const ws2 = workbook.addWorksheet('デバイス別');
  const t2 = writeTableSheet(ws2, {
    title: 'Google 広告 デバイス別',
    subtitle: subtitle(target),
    labelHeader: 'デバイス',
    labelWidth: 12,
    rows: [
      ...data.devices.map((d) => ({ label: d.device, metrics: d })),
      ...(data.devices.length > 0 ? [{ label: '合計', metrics: data.deviceTotal, isTotal: true }] : []),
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
        nameRef: `${costCol}${HEADER_ROW}`,
        valuesRef: `${costCol}${t2.firstDataRow}:${costCol}${t2.lastDataRow}`,
        values: data.devices.map((d) => Math.round(d.cost)),
        color: COLORS.bar,
      },
      sliceColors: COLORS.slices,
      anchor: { fromCol: 0, fromRow: t2.nextRow, toCol: 7, toRow: t2.nextRow + 18 },
    });
  }

  // ===== シート3：キャンペーン要約 =====
  const ws3 = workbook.addWorksheet('キャンペーン要約');
  writeTableSheet(ws3, {
    title: 'Google 広告 キャンペーン要約（ROAS 上位10件）',
    subtitle: subtitle(target),
    labelHeader: 'キャンペーン名',
    labelWidth: 40,
    rows: data.topCampaigns.map((c) => ({ label: c.campaignName, metrics: c })),
    notes: ['※ 広告費用が発生したキャンペーンのうち ROAS の高い順に上位10件（同率は広告費用の多い順）', NOTE_SCOPE, NOTE_TOP_IMPRESSION],
  });

  const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
  return addCharts(buffer, charts);
}
