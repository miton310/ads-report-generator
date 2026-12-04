import { BaseMetrics, ReportMetrics } from '@/types';

const safeDiv = (a: number, b: number) => (b > 0 ? a / b : 0);

/**
 * 基礎値から計算指標を算出する（CLAUDE.md「計算式」参照）
 */
export function calculateMetrics(base: BaseMetrics): ReportMetrics {
  return {
    ...base,
    ctr: safeDiv(base.clicks, base.impressions) * 100,
    cpc: safeDiv(base.cost, base.clicks),
    conversionRate: safeDiv(base.conversions, base.clicks) * 100,
    cpa: safeDiv(base.cost, base.conversions),
    revenuePerConversion: safeDiv(base.revenue, base.conversions),
    roas: safeDiv(base.revenue, base.cost) * 100,
  };
}

/**
 * 期間内に実績（表示・クリック・費用・CV のいずれか）があるか。
 * ステータスで絞り込まずに取得すると実績ゼロの行も返るため、表示前にこれで除外する
 */
export function hasActivity(m: { impressions: number; clicks: number; cost: number; conversions: number }): boolean {
  return m.impressions > 0 || m.clicks > 0 || m.cost > 0 || m.conversions > 0;
}

export function emptyBaseMetrics(): BaseMetrics {
  return { impressions: 0, clicks: 0, cost: 0, conversions: 0, revenue: 0, topImpressionPercentage: 0 };
}

// 2つの基礎値を合算（上部表示率は表示回数で加重平均）
export function addBase(a: BaseMetrics, b: BaseMetrics): BaseMetrics {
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

export function sumBase(items: BaseMetrics[]): BaseMetrics {
  return items.reduce(addBase, emptyBaseMetrics());
}

// 計算指標付きの値から基礎値だけを取り出す
export function toBaseMetrics(m: BaseMetrics): BaseMetrics {
  return {
    impressions: m.impressions,
    clicks: m.clicks,
    cost: m.cost,
    conversions: m.conversions,
    revenue: m.revenue,
    topImpressionPercentage: m.topImpressionPercentage,
  };
}
