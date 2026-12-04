import { LocationMetrics } from '@/types';
import { formatCurrency } from '@/lib/format';
import HBarChart from '@/components/charts/HBarChart';
import { Card, Column, ReportTable, commonMetricColumns } from './ReportTable';

// 地域別（都道府県、広告費の多い順に上位20件）。Google のデモグラフィックと Yahoo で共用
export default function LocationCard({ locations }: { locations: LocationMetrics[] }) {
  const byCost = [...locations].sort((a, b) => b.cost - a.cost);
  const columns: Column<LocationMetrics>[] = [
    { header: '地域', align: 'left', render: (r) => r.location },
    ...commonMetricColumns<LocationMetrics>(),
  ];

  return (
    <Card
      title="地域別（上位20件）"
      chart={
        <div className="max-w-3xl">
          <HBarChart
            title="広告費用（上位10地域）"
            data={byCost.slice(0, 10).map((l) => ({ label: l.location, value: l.cost }))}
            format={formatCurrency}
          />
        </div>
      }
    >
      <ReportTable columns={columns} rows={byCost} rowKey={(r) => r.location} />
    </Card>
  );
}
