import { AdGroupMetrics, AdGroupReport } from '@/types';
import { Card, Column, ReportTable, commonMetricColumns } from './ReportTable';

// 広告グループ別（広告費の多い順）
export default function AdGroupView({ report }: { report: AdGroupReport }) {
  const columns: Column<AdGroupMetrics>[] = [
    { header: 'キャンペーン名', align: 'left', render: (r) => r.campaignName },
    { header: '広告グループ名', align: 'left', render: (r) => r.adGroupName },
    ...commonMetricColumns<AdGroupMetrics>(),
  ];

  return (
    <Card title={`広告グループ別（${report.adGroups.length}件）`}>
      <ReportTable columns={columns} rows={report.adGroups} rowKey={(r) => `${r.campaignId}-${r.adGroupId}`} />
      <p className="text-xs text-gray-500 mt-2">※ P-MAX キャンペーンは広告グループがないため含みません</p>
    </Card>
  );
}
