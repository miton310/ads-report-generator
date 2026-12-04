import { AdGroupMetrics, AdGroupReport } from '@/types';
import { formatCurrency } from '@/lib/format';
import HBarChart from '@/components/charts/HBarChart';
import { Card, Column, ReportInfo, ReportTable, commonMetricColumns } from './ReportTable';

// 費用上位10件。広告グループ名はキャンペーンをまたいで重複しうるので、重複時だけキャンペーン名を前に付ける
export function topAdGroupsByCost(rows: AdGroupMetrics[], limit = 10) {
  const top = [...rows]
    .filter((r) => r.cost > 0)
    .sort((a, b) => b.cost - a.cost)
    .slice(0, limit);
  const count = new Map<string, number>();
  for (const r of top) count.set(r.adGroupName, (count.get(r.adGroupName) ?? 0) + 1);
  return top.map((r) => ({
    label: (count.get(r.adGroupName) ?? 0) > 1 ? `${r.campaignName} / ${r.adGroupName}` : r.adGroupName,
    value: r.cost,
  }));
}

// 広告グループ別（広告費の多い順）
export default function AdGroupView({ report, media = 'google' }: { report: AdGroupReport; media?: 'google' | 'yahoo' }) {
  const columns: Column<AdGroupMetrics>[] = [
    { header: 'キャンペーン名', align: 'left', render: (r) => r.campaignName },
    { header: '広告グループ名', align: 'left', render: (r) => r.adGroupName },
    ...commonMetricColumns<AdGroupMetrics>(),
  ];
  const top = topAdGroupsByCost(report.adGroups);

  return (
    <Card
      title="広告グループ別（広告費の多い順）"
      chart={
        top.length > 0 && (
          <div className="max-w-3xl">
            <HBarChart title="広告費用（上位10広告グループ）" data={top} format={formatCurrency} />
          </div>
        )
      }
    >
      <ReportInfo report={report} countLabel="広告グループ数" count={report.adGroups.length} />
      <ReportTable columns={columns} rows={report.adGroups} rowKey={(r) => `${r.campaignId}-${r.adGroupId}`} />
      {media === 'google' && (
        <p className="text-xs text-gray-500 mt-2">※ P-MAX キャンペーンは広告グループがないため含みません</p>
      )}
    </Card>
  );
}
