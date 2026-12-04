import { SearchQueryMetrics, SearchQueryReport } from '@/types';
import { getMatchTypeLabel } from '@/lib/format';
import { Card, Column, ReportInfo, ReportTable, commonMetricColumns } from './ReportTable';

// 検索クエリ（広告費の多い順に上位50件）
export default function SearchQueryView({ report }: { report: SearchQueryReport }) {
  const columns: Column<SearchQueryMetrics>[] = [
    { header: '検索クエリ', align: 'left', render: (r) => r.searchTerm },
    { header: 'マッチタイプ', align: 'left', render: (r) => getMatchTypeLabel(r.matchType) },
    ...commonMetricColumns<SearchQueryMetrics>(),
  ];

  return (
    <Card title="検索クエリ（広告費の多い順に上位50件）">
      <ReportInfo report={report} countLabel="検索クエリ数" count={report.searchQueries.length} />
      <ReportTable columns={columns} rows={report.searchQueries} rowKey={(r, i) => `${i}-${r.searchTerm}`} />
    </Card>
  );
}
