import { enums, services } from 'google-ads-api';
import { format, endOfMonth } from 'date-fns';
import { getCustomer } from '@/lib/googleAdsClient';
import { calculateMetrics, emptyBaseMetrics } from '@/services/calculation';
import { BaseMetrics, ExcelReportData } from '@/types';

// 全シート共通の取得指標。ステータスでは絞り込まない（管理画面の合計と一致させるため）
const METRICS = `
  metrics.impressions,
  metrics.clicks,
  metrics.cost_micros,
  metrics.conversions,
  metrics.conversions_value,
  metrics.top_impression_percentage`;

// デバイス表示名（この順で並べる）。ここにないものは「その他」
const DEVICE_LABELS: [string, string][] = [
  [enums.Device[enums.Device.DESKTOP], 'PC'],
  [enums.Device[enums.Device.MOBILE], 'モバイル'],
  [enums.Device[enums.Device.TABLET], 'タブレット'],
  [enums.Device[enums.Device.CONNECTED_TV], 'テレビ'],
];
const DEVICE_OTHER = 'その他';

function toBase(row: services.IGoogleAdsRow): BaseMetrics {
  const m = row.metrics ?? {};
  return {
    impressions: Number(m.impressions) || 0,
    clicks: Number(m.clicks) || 0,
    cost: (Number(m.cost_micros) || 0) / 1_000_000,
    conversions: Number(m.conversions) || 0,
    revenue: Number(m.conversions_value) || 0,
    topImpressionPercentage: Number(m.top_impression_percentage) || 0,
  };
}

// 2つの基礎値を合算（上部表示率は表示回数で加重平均）
function addBase(a: BaseMetrics, b: BaseMetrics): BaseMetrics {
  const impressions = a.impressions + b.impressions;
  return {
    impressions,
    clicks: a.clicks + b.clicks,
    cost: a.cost + b.cost,
    conversions: a.conversions + b.conversions,
    revenue: a.revenue + b.revenue,
    topImpressionPercentage:
      impressions > 0
        ? (a.topImpressionPercentage * a.impressions + b.topImpressionPercentage * b.impressions) / impressions
        : 0,
  };
}

function sumRows(rows: services.IGoogleAdsRow[]): BaseMetrics {
  return rows.map(toBase).reduce(addBase, emptyBaseMetrics());
}

function deviceLabel(raw: unknown): string {
  const name = typeof raw === 'number' ? enums.Device[raw] : String(raw);
  return DEVICE_LABELS.find(([key]) => key === name)?.[1] ?? DEVICE_OTHER;
}

/**
 * Excel レポート（月別要約・デバイス別・キャンペーン要約）用データを取得
 */
export async function getExcelReportData(
  customerId: string,
  year: number,
  month: number
): Promise<Omit<ExcelReportData, 'customerName' | 'generatedAt'>> {
  const customer = await getCustomer(customerId);

  // 対象月 と 対象月を含む過去12ヶ月
  const monthStart = format(new Date(year, month - 1, 1), 'yyyy-MM-dd');
  const monthEnd = format(endOfMonth(new Date(year, month - 1, 1)), 'yyyy-MM-dd');
  const yearStart = format(new Date(year, month - 12, 1), 'yyyy-MM-dd');
  const monthKeys = Array.from({ length: 12 }, (_, i) =>
    format(new Date(year, month - 12 + i, 1), 'yyyy-MM')
  );

  const [monthlyRows, monthlyTotalRows, deviceRows, deviceTotalRows, campaignRows] = await Promise.all([
    customer.query(`
      SELECT segments.month, ${METRICS}
      FROM customer
      WHERE segments.date BETWEEN '${yearStart}' AND '${monthEnd}'`),
    customer.query(`
      SELECT ${METRICS}
      FROM customer
      WHERE segments.date BETWEEN '${yearStart}' AND '${monthEnd}'`),
    customer.query(`
      SELECT segments.device, ${METRICS}
      FROM customer
      WHERE segments.date BETWEEN '${monthStart}' AND '${monthEnd}'`),
    customer.query(`
      SELECT ${METRICS}
      FROM customer
      WHERE segments.date BETWEEN '${monthStart}' AND '${monthEnd}'`),
    customer.query(`
      SELECT campaign.id, campaign.name, ${METRICS}
      FROM campaign
      WHERE segments.date BETWEEN '${monthStart}' AND '${monthEnd}'`),
  ]);

  // シート1：月別（実績のない月も 0 で出す）
  const byMonth = new Map<string, BaseMetrics>();
  for (const row of monthlyRows) {
    const key = String(row.segments?.month ?? '').slice(0, 7); // "2025-11-01" → "2025-11"
    byMonth.set(key, addBase(byMonth.get(key) ?? emptyBaseMetrics(), toBase(row)));
  }
  const monthly = monthKeys.map((key) => ({
    month: key,
    ...calculateMetrics(byMonth.get(key) ?? emptyBaseMetrics()),
  }));

  // シート2：デバイス別
  const byDevice = new Map<string, BaseMetrics>();
  for (const row of deviceRows) {
    const label = deviceLabel(row.segments?.device);
    byDevice.set(label, addBase(byDevice.get(label) ?? emptyBaseMetrics(), toBase(row)));
  }
  const deviceOrder = [...DEVICE_LABELS.map(([, label]) => label), DEVICE_OTHER];
  const devices = deviceOrder
    .filter((label) => byDevice.has(label))
    .map((label) => ({ device: label, ...calculateMetrics(byDevice.get(label)!) }));

  // シート3：費用 > 0 のキャンペーンを ROAS 降順（同率は費用の多い順）で上位10件
  const topCampaigns = campaignRows
    .map((row) => ({
      campaignId: String(row.campaign?.id ?? ''),
      campaignName: String(row.campaign?.name ?? ''),
      ...calculateMetrics(toBase(row)),
    }))
    .filter((c) => c.cost > 0)
    .sort((a, b) => b.roas - a.roas || b.cost - a.cost)
    .slice(0, 10);

  return {
    year,
    month,
    customerId,
    monthly,
    monthlyTotal: calculateMetrics(sumRows(monthlyTotalRows)),
    devices,
    deviceTotal: calculateMetrics(sumRows(deviceTotalRows)),
    topCampaigns,
  };
}
