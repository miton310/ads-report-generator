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
