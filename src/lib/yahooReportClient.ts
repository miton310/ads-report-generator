import { format, endOfMonth, startOfMonth, subMonths, min as minDate } from 'date-fns';
import { runReport, toNumber, YahooReportRequest } from '@/lib/yahooAdsClient';
import { addBase, calculateMetrics, emptyBaseMetrics, hasActivity, sumBase } from '@/services/calculation';
import {
  AdGroupMetrics,
  BaseMetrics,
  CampaignData,
  CommonMetrics,
  DailyMetrics,
  DayOfWeekMetrics,
  DeviceMetrics,
  GoogleAdsMetrics,
  HourOfDayMetrics,
  LocationMetrics,
  ReportMetrics,
  SearchQueryMetrics,
  YahooReports,
} from '@/types';

/**
 * Yahoo!広告（検索広告）のレポートを取得し、Google 側と同じ型に変換する
 *
 * 1クライアント・1ヶ月あたり 5 本のレポートを並行して作成する：
 *   CAMPAIGN（12ヶ月 × 月 × デバイス）… 月別推移・デバイス別・キャンペーン別・サマリー
 *   ACCOUNT（対象月 × 日 × 時間 × デバイス）… 日別・曜日別・時間帯別・デバイス別
 *   SEARCH_QUERY / ADGROUP / GEO（対象月）
 * フィールド名：https://github.com/yahoojp-marketing/ads-search-api-documents/tree/master/reports
 */

const METRIC_FIELDS = ['IMPS', 'CLICKS', 'COST', 'CONVERSIONS', 'CONV_VALUE'] as const;

// Yahoo のデバイス表示値（reportLanguage: JA）→ Google 側の enum 名
const DEVICE_TO_GOOGLE: Record<string, string> = {
  PC: 'DESKTOP',
  スマートフォン: 'MOBILE',
  タブレット: 'TABLET',
};
// Excel / 月次画面のデバイス表示名（Google 側 excelReportClient と同じ並び）
const DEVICE_LABEL_ORDER = ['PC', 'モバイル', 'タブレット', 'テレビ', 'その他'];
const GOOGLE_DEVICE_LABEL: Record<string, string> = { DESKTOP: 'PC', MOBILE: 'モバイル', TABLET: 'タブレット' };

const DAYS_OF_WEEK = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

const yyyymmdd = (d: Date) => format(d, 'yyyyMMdd');

// "2026/11/01" "20261101" "2026-11-01" などを "2026-11-01" に
function normalizeDate(v: string): string {
  const m = v.match(/(\d{4})\D?(\d{1,2})\D?(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : v;
}

// "2026/11" "2026年11月" "202611" などを "2026-11" に
function normalizeMonth(v: string): string {
  const m = v.match(/(\d{4})\D?(\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}` : v;
}

/**
 * レポートの行を「フィールド名 → 値」で読めるようにする
 */
function reader(fields: readonly string[]) {
  const index = new Map(fields.map((f, i) => [f, i]));
  return (row: string[], field: string) => row[index.get(field)!] ?? '';
}

function toBase(get: (field: string) => string, topImpression = 0): BaseMetrics {
  return {
    impressions: toNumber(get('IMPS')),
    clicks: toNumber(get('CLICKS')),
    cost: toNumber(get('COST')),
    conversions: toNumber(get('CONVERSIONS')),
    revenue: toNumber(get('CONV_VALUE')),
    topImpressionPercentage: topImpression,
  };
}

// 計算指標を画面用の共通形式に（売上÷転換数 = averageOrderValue）
function toCommon(m: ReportMetrics): CommonMetrics {
  return {
    impressions: m.impressions,
    clicks: m.clicks,
    ctr: m.ctr,
    cpc: m.cpc,
    cost: m.cost,
    conversions: m.conversions,
    conversionRate: m.conversionRate,
    cpa: m.cpa,
    averageOrderValue: m.revenuePerConversion,
    roas: m.roas,
  };
}

const common = (b: BaseMetrics) => toCommon(calculateMetrics(b));

// キー → 基礎値の合算
class Totals {
  private map = new Map<string, BaseMetrics>();
  add(key: string, b: BaseMetrics) {
    this.map.set(key, addBase(this.map.get(key) ?? emptyBaseMetrics(), b));
  }
  get(key: string) {
    return this.map.get(key) ?? emptyBaseMetrics();
  }
  has(key: string) {
    return this.map.has(key);
  }
  entries() {
    return Array.from(this.map.entries());
  }
}

export async function getYahooReports(
  customerId: string,
  accountId: string,
  baseAccountId: string | undefined,
  year: number,
  month: number
): Promise<Omit<YahooReports, 'generatedAt'>> {
  const target = new Date(year, month - 1, 1);
  const today = new Date();
  const monthStart = startOfMonth(target);
  const monthEnd = minDate([endOfMonth(target), today]); // 未来の日付は指定できない
  const trendStart = startOfMonth(subMonths(target, 11));

  const request = (r: Omit<YahooReportRequest, 'accountId' | 'baseAccountId'>) =>
    runReport({ ...r, accountId, baseAccountId });

  const CAMPAIGN_FIELDS = ['MONTH', 'DEVICE', 'CAMPAIGN_ID', 'CAMPAIGN_NAME', 'TOP_IMPRESSION_PERCENTAGE', ...METRIC_FIELDS];
  const ACCOUNT_FIELDS = ['DAY', 'HOUR_OF_DAY', 'DEVICE', ...METRIC_FIELDS];
  const QUERY_FIELDS = ['SEARCH_QUERY', 'SEARCH_QUERY_MATCH_TYPE', ...METRIC_FIELDS];
  const ADGROUP_FIELDS = ['CAMPAIGN_ID', 'CAMPAIGN_NAME', 'ADGROUP_ID', 'ADGROUP_NAME', ...METRIC_FIELDS];
  const GEO_FIELDS = ['PREFECTURE', ...METRIC_FIELDS];

  // 上部表示率は分母が表示回数そのものではないため、細かく分けた行を表示回数で加重平均すると
  // 管理画面の値とずれる（実測 58.61% → 60.6%）。アカウント単位のレポートにはこの項目がないので、
  // デバイスで分けないキャンペーン単位の値を月別・12ヶ月合計で別に取る
  const TOP_MONTH_FIELDS = ['MONTH', 'CAMPAIGN_ID', 'IMPS', 'TOP_IMPRESSION_PERCENTAGE'];
  const TOP_TOTAL_FIELDS = ['CAMPAIGN_ID', 'IMPS', 'TOP_IMPRESSION_PERCENTAGE'];

  const range = { startDate: yyyymmdd(monthStart), endDate: yyyymmdd(monthEnd) };
  const trendRange = { startDate: yyyymmdd(trendStart), endDate: range.endDate };
  // 月別は前年同月（13ヶ月前）から取る（前年同月比用）
  const monthlyRange = { startDate: yyyymmdd(startOfMonth(subMonths(target, 12))), endDate: range.endDate };
  const [campaignRows, accountRows, queryRows, adGroupRows, geoRows, topMonthRows, topTotalRows] = await Promise.all([
    request({ reportType: 'CAMPAIGN', fields: CAMPAIGN_FIELDS, ...monthlyRange }),
    request({ reportType: 'ACCOUNT', fields: ACCOUNT_FIELDS, ...range }),
    request({ reportType: 'SEARCH_QUERY', fields: QUERY_FIELDS, ...range }),
    request({ reportType: 'ADGROUP', fields: ADGROUP_FIELDS, ...range }),
    request({ reportType: 'GEO', fields: GEO_FIELDS, ...range }),
    request({ reportType: 'CAMPAIGN', fields: TOP_MONTH_FIELDS, ...monthlyRange }),
    request({ reportType: 'CAMPAIGN', fields: TOP_TOTAL_FIELDS, ...trendRange }),
  ]);

  const targetKey = format(target, 'yyyy-MM');
  const lastYearKey = format(subMonths(target, 12), 'yyyy-MM');

  // ===== CAMPAIGN：月別・デバイス別・キャンペーン別 =====
  const c = reader(CAMPAIGN_FIELDS);
  // 上部表示率は 0〜1 の小数で返る（実データで確認）。念のため 1 を超える値があれば % とみなす
  const topValues = campaignRows.map((r) => toNumber(c(r, 'TOP_IMPRESSION_PERCENTAGE')));
  const topScale = topValues.some((v) => v > 1) ? 100 : 1;

  // キャンペーン単位の上部表示率を key ごとに表示回数で加重平均（キャンペーンが1つなら管理画面と一致。
  // 複数あるときは近似値）
  const weightedTop = (rows: string[][], fields: string[], key: (get: (f: string) => string) => string) => {
    const read = reader(fields);
    const acc = new Map<string, { imps: number; weighted: number }>();
    for (const r of rows) {
      const get = (f: string) => read(r, f);
      const k = key(get);
      const imps = toNumber(get('IMPS'));
      const cur = acc.get(k) ?? { imps: 0, weighted: 0 };
      cur.imps += imps;
      cur.weighted += imps * (toNumber(get('TOP_IMPRESSION_PERCENTAGE')) / topScale);
      acc.set(k, cur);
    }
    return (k: string) => {
      const v = acc.get(k);
      return v && v.imps > 0 ? v.weighted / v.imps : 0;
    };
  };
  const topOfMonth = weightedTop(topMonthRows, TOP_MONTH_FIELDS, (get) => normalizeMonth(get('MONTH')));
  const topOfCampaign = weightedTop(
    topMonthRows.filter((r) => normalizeMonth(reader(TOP_MONTH_FIELDS)(r, 'MONTH')) === targetKey),
    TOP_MONTH_FIELDS,
    (get) => get('CAMPAIGN_ID')
  );
  const topOfTotal = weightedTop(topTotalRows, TOP_TOTAL_FIELDS, () => 'all')('all');

  const byMonth = new Totals();
  const byDevice = new Totals();
  const byCampaign = new Totals();
  const campaignNames = new Map<string, string>();
  for (const r of campaignRows) {
    const get = (f: string) => c(r, f);
    const base = toBase(get, toNumber(get('TOP_IMPRESSION_PERCENTAGE')) / topScale);
    const monthKey = normalizeMonth(get('MONTH'));
    byMonth.add(monthKey, base);
    if (monthKey !== targetKey) continue;
    const google = DEVICE_TO_GOOGLE[get('DEVICE')] ?? 'OTHER';
    byDevice.add(GOOGLE_DEVICE_LABEL[google] ?? 'その他', base);
    byCampaign.add(get('CAMPAIGN_ID'), base);
    campaignNames.set(get('CAMPAIGN_ID'), get('CAMPAIGN_NAME'));
  }

  const monthKeys = Array.from({ length: 12 }, (_, i) => format(subMonths(target, 11 - i), 'yyyy-MM'));
  const monthly = monthKeys.map((key) => ({
    month: key,
    ...calculateMetrics(byMonth.get(key)),
    topImpressionPercentage: topOfMonth(key),
  }));
  const monthlyTotal = {
    ...calculateMetrics(sumBase(monthKeys.map((k) => byMonth.get(k)))),
    topImpressionPercentage: topOfTotal,
  };
  const devices = DEVICE_LABEL_ORDER.filter((l) => byDevice.has(l) && hasActivity(byDevice.get(l))).map((label) => ({
    device: label,
    ...calculateMetrics(byDevice.get(label)),
  }));
  const targetBase = byMonth.get(targetKey);

  const campaigns = byCampaign
    .entries()
    .filter(([, b]) => hasActivity(b))
    .map(([id, b]) => ({
      campaignId: id,
      campaignName: campaignNames.get(id) ?? id,
      ...calculateMetrics(b),
      topImpressionPercentage: topOfCampaign(id),
    }));
  const topCampaigns = campaigns
    .filter((x) => x.cost > 0)
    .sort((a, b) => b.roas - a.roas || b.cost - a.cost)
    .slice(0, 10);

  const toAdsMetrics = (m: ReportMetrics): GoogleAdsMetrics => ({
    date: targetKey,
    impressions: m.impressions,
    clicks: m.clicks,
    cost: m.cost,
    conversions: m.conversions,
    conversionValue: m.revenue,
    ctr: m.ctr,
    cpc: m.cpc,
    cpa: m.cpa,
    roas: m.roas,
  });
  const toCampaignData = (id: string, name: string, m: ReportMetrics): CampaignData => ({
    campaignId: id,
    campaignName: name,
    ...toAdsMetrics(m),
  });
  const summaryMetrics = { ...calculateMetrics(targetBase), topImpressionPercentage: topOfMonth(targetKey) };
  const summary = toAdsMetrics(summaryMetrics);

  // ===== ACCOUNT：日別・曜日別・時間帯別・デバイス別 =====
  const a = reader(ACCOUNT_FIELDS);
  const byDay = new Totals();
  const byDow = new Totals();
  const byHour = new Totals();
  const byDailyDevice = new Totals();
  for (const r of accountRows) {
    const get = (f: string) => a(r, f);
    const base = toBase(get);
    const date = normalizeDate(get('DAY'));
    byDay.add(date, base);
    const [y, m, d] = date.split('-').map(Number);
    byDow.add(DAYS_OF_WEEK[new Date(y, m - 1, d).getDay()], base);
    byHour.add(String(toNumber(get('HOUR_OF_DAY'))), base);
    byDailyDevice.add(DEVICE_TO_GOOGLE[get('DEVICE')] ?? 'OTHER', base);
  }
  const dailyData: DailyMetrics[] = byDay
    .entries()
    .filter(([, b]) => hasActivity(b))
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([date, b]) => ({ date, averagePosition: 0, ...common(b) }));
  const dailySummary: DailyMetrics = { date: targetKey, averagePosition: 0, ...common(sumBase(byDay.entries().map(([, b]) => b))) };
  const dayOfWeekData: DayOfWeekMetrics[] = DAYS_OF_WEEK.map((dow) => ({ dayOfWeek: dow, ...common(byDow.get(dow)) }));
  const hourOfDayData: HourOfDayMetrics[] = Array.from({ length: 24 }, (_, h) => ({ hour: h, ...common(byHour.get(String(h))) }));
  const deviceData: DeviceMetrics[] = ['MOBILE', 'DESKTOP', 'TABLET', 'OTHER']
    .filter((d) => hasActivity(byDailyDevice.get(d)))
    .map((d) => ({ device: d, ...common(byDailyDevice.get(d)) }));

  // ===== SEARCH_QUERY：クエリ×マッチタイプで合算し、広告費順に上位50件 =====
  const q = reader(QUERY_FIELDS);
  const byQuery = new Totals();
  for (const r of queryRows) byQuery.add(`${q(r, 'SEARCH_QUERY')}\u0000${q(r, 'SEARCH_QUERY_MATCH_TYPE')}`, toBase((f) => q(r, f)));
  const searchQueries: SearchQueryMetrics[] = byQuery
    .entries()
    .filter(([, b]) => hasActivity(b))
    .map(([key, b]) => {
      const [searchTerm, matchType] = key.split('\u0000');
      return { searchTerm, matchType, averagePosition: 0, ...common(b) };
    })
    .sort((x, y) => y.cost - x.cost)
    .slice(0, 50);

  // ===== ADGROUP：広告費の多い順 =====
  const g = reader(ADGROUP_FIELDS);
  const byAdGroup = new Totals();
  const adGroupInfo = new Map<string, { campaignId: string; campaignName: string; adGroupId: string; adGroupName: string }>();
  for (const r of adGroupRows) {
    const key = `${g(r, 'CAMPAIGN_ID')}-${g(r, 'ADGROUP_ID')}`;
    byAdGroup.add(key, toBase((f) => g(r, f)));
    adGroupInfo.set(key, {
      campaignId: g(r, 'CAMPAIGN_ID'),
      campaignName: g(r, 'CAMPAIGN_NAME'),
      adGroupId: g(r, 'ADGROUP_ID'),
      adGroupName: g(r, 'ADGROUP_NAME'),
    });
  }
  const adGroups: AdGroupMetrics[] = byAdGroup
    .entries()
    .filter(([, b]) => hasActivity(b))
    .map(([key, b]) => ({ ...adGroupInfo.get(key)!, ...common(b) }))
    .sort((x, y) => y.cost - x.cost);

  // ===== GEO：都道府県別（広告費順に上位20件） =====
  const geo = reader(GEO_FIELDS);
  const byPref = new Totals();
  for (const r of geoRows) byPref.add(geo(r, 'PREFECTURE') || '不明', toBase((f) => geo(r, f)));
  const locations: LocationMetrics[] = byPref
    .entries()
    .filter(([, b]) => hasActivity(b))
    .map(([location, b]) => ({ location, ...common(b) }))
    .sort((x, y) => y.cost - x.cost)
    .slice(0, 20);

  const generatedAt = new Date().toISOString();
  return {
    year,
    month,
    customerId,
    accountId,
    monthly: {
      year,
      month,
      customerId,
      campaigns: campaigns
        .sort((x, y) => y.cost - x.cost)
        .map((x) => toCampaignData(x.campaignId, x.campaignName, x)),
      summary,
      generatedAt,
    },
    overview: {
      year,
      month,
      customerId,
      monthly,
      monthlyTotal,
      devices,
      deviceTotal: summaryMetrics,
      topCampaigns,
      sameMonthLastYear: {
        ...calculateMetrics(byMonth.get(lastYearKey)),
        topImpressionPercentage: topOfMonth(lastYearKey),
      },
      generatedAt,
    },
    daily: {
      year,
      month,
      customerId,
      dailyData,
      dayOfWeekData,
      hourOfDayData,
      deviceData,
      summary: dailySummary,
      generatedAt,
    },
    searchQuery: { year, month, customerId, searchQueries, generatedAt },
    adGroup: { year, month, customerId, adGroups, generatedAt },
    locations,
  };
}
