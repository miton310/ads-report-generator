import { ExcelReportData, ReportMetrics } from '@/types';
import { hasActivity } from './calculation';

// 前月比・前年同月比
// - 件数・金額（表示回数・費用・CPA など）：増減率（%）
// - 率（クリック率・ROAS など、もともと %）：ポイント差（pt）。率の増減率は読み違えやすいため
export type ChangeKind = 'ratio' | 'point';

export interface Comparison {
  previousMonth?: ReportMetrics;
  sameMonthLastYear?: ReportMetrics;
}

// 12ヶ月推移（古い順）と前年同月から、比較対象を取り出す。
// 比較先の月に実績がない（広告を出していない）ときは比較しない（率が 0% との差になって誤解を招くため）
export function comparisonOf(overview: Pick<ExcelReportData, 'monthly' | 'sameMonthLastYear'>): Comparison {
  const usable = (m: ReportMetrics | undefined) => (m && hasActivity(m) ? m : undefined);
  return {
    previousMonth: usable(overview.monthly[overview.monthly.length - 2]),
    sameMonthLastYear: usable(overview.sameMonthLastYear),
  };
}

/**
 * 比較できないとき（比較先がない・増減率で比較先が 0）は null
 */
export function change(current: number, base: number | undefined, kind: ChangeKind): number | null {
  if (base === undefined) return null;
  if (kind === 'point') return current - base;
  return base > 0 ? ((current - base) / base) * 100 : null;
}

export function formatChange(value: number | null, kind: ChangeKind): string {
  if (value === null) return '—';
  const unit = kind === 'point' ? 'pt' : '%';
  const abs = Math.abs(value).toFixed(kind === 'point' ? 2 : 1);
  if (Number(abs) === 0) return `±0${unit}`;
  return `${value > 0 ? '▲' : '▼'}${abs}${unit}`;
}
