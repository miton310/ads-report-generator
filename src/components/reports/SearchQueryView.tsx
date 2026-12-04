import { SearchQueryMetrics, SearchQueryReport } from '@/types';
import { formatCurrency, getMatchTypeLabel } from '@/lib/format';
import HBarChart from '@/components/charts/HBarChart';
import { Card, Column, ReportInfo, ReportTable, commonMetricColumns } from './ReportTable';

// 同じクエリがマッチタイプ違いで複数行になるので、グラフはクエリごとに合算して上位10件
export function topQueriesByCost(rows: SearchQueryMetrics[], limit = 10) {
  const byTerm = new Map<string, number>();
  for (const r of rows) byTerm.set(r.searchTerm, (byTerm.get(r.searchTerm) ?? 0) + r.cost);
  return Array.from(byTerm, ([label, value]) => ({ label, value }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

// 検索クエリ（広告費の多い順に上位50件）
export default function SearchQueryView({ report }: { report: SearchQueryReport }) {
  const columns: Column<SearchQueryMetrics>[] = [
    { header: '検索クエリ', align: 'left', render: (r) => r.searchTerm },
    { header: 'マッチタイプ', align: 'left', render: (r) => getMatchTypeLabel(r.matchType) },
    ...commonMetricColumns<SearchQueryMetrics>(),
  ];
  const top = topQueriesByCost(report.searchQueries);

  return (
    <Card
      title="検索クエリ（広告費の多い順に上位50件）"
      chart={
        top.length > 0 && (
          <div className="max-w-3xl">
            <HBarChart title="広告費用（上位10クエリ・マッチタイプ合算）" data={top} format={formatCurrency} />
          </div>
        )
      }
    >
      <ReportInfo report={report} countLabel="検索クエリ数" count={report.searchQueries.length} />
      <ReportTable columns={columns} rows={report.searchQueries} rowKey={(r, i) => `${i}-${r.searchTerm}`} />
    </Card>
  );
}
