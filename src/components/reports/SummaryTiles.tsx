import { ReportMetrics } from '@/types';
import { formatCurrency, formatDecimal, formatNumber, formatPercent } from '@/lib/format';
import { ChangeKind, Comparison, change, formatChange } from '@/services/comparison';
import { Card } from './ReportTable';

type TileMetrics = Pick<ReportMetrics, 'impressions' | 'clicks' | 'cost' | 'conversions' | 'ctr' | 'cpc' | 'cpa' | 'roas'>;

const TILES: { label: string; key: keyof TileMetrics; format: (v: number) => string; kind: ChangeKind }[] = [
  { label: '表示回数', key: 'impressions', format: formatNumber, kind: 'ratio' },
  { label: 'クリック数', key: 'clicks', format: formatNumber, kind: 'ratio' },
  { label: '広告費用', key: 'cost', format: formatCurrency, kind: 'ratio' },
  { label: 'CV数', key: 'conversions', format: formatDecimal, kind: 'ratio' },
  { label: 'クリック率', key: 'ctr', format: formatPercent, kind: 'point' },
  { label: 'クリック単価', key: 'cpc', format: formatCurrency, kind: 'ratio' },
  { label: '転換コスト', key: 'cpa', format: formatCurrency, kind: 'ratio' },
  { label: 'ROAS', key: 'roas', format: formatPercent, kind: 'point' },
];

/**
 * 全体サマリー（主要 8 指標）。comparison があれば前月比・前年同月比を添える。
 * 増減は良し悪しが指標で逆になる（費用・CPA は増えると悪い）ため、色は付けず ▲▼ で示す
 */
export default function SummaryTiles({
  title,
  current,
  comparison,
}: {
  title: string;
  current: TileMetrics;
  comparison?: Comparison;
}) {
  return (
    <Card title={title}>
      <div className="grid grid-cols-2 md:grid-cols-4 print:grid-cols-8 gap-4 print:gap-2">
        {TILES.map((t) => (
          <div key={t.label} className="bg-gray-50 p-4 print:p-2 rounded border border-gray-200">
            <p className="text-sm print:text-[9px] text-gray-600">{t.label}</p>
            <p className="text-2xl print:text-sm font-semibold text-gray-900 tabular-nums">{t.format(current[t.key])}</p>
            {comparison && (
              <dl className="mt-1 text-xs print:text-[8px] text-gray-600 tabular-nums grid grid-cols-[auto_1fr] gap-x-2">
                <dt>前月比</dt>
                <dd className="text-right">
                  {formatChange(change(current[t.key], comparison.previousMonth?.[t.key], t.kind), t.kind)}
                </dd>
                <dt>前年同月比</dt>
                <dd className="text-right">
                  {formatChange(change(current[t.key], comparison.sameMonthLastYear?.[t.key], t.kind), t.kind)}
                </dd>
              </dl>
            )}
          </div>
        ))}
      </div>
      {comparison && (
        <p className="text-xs text-gray-500 mt-2">
          ※ 前月比・前年同月比：件数・金額は増減率、クリック率・ROAS はポイント差（pt）。比較先の月に実績がない場合・比較先が 0 の場合は「—」
        </p>
      )}
    </Card>
  );
}
