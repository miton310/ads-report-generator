import { AdGroupMetrics, AdGroupReport } from '@/types';
import { Card, Column, ReportInfo, ReportTable, commonMetricColumns } from './ReportTable';

// 広告グループ別（広告費の多い順）
export default function AdGroupView({ report, media = 'google' }: { report: AdGroupReport; media?: 'google' | 'yahoo' }) {
  const columns: Column<AdGroupMetrics>[] = [
    { header: 'キャンペーン名', align: 'left', render: (r) => r.campaignName },
    { header: '広告グループ名', align: 'left', render: (r) => r.adGroupName },
    ...commonMetricColumns<AdGroupMetrics>(),
  ];

  return (
    <Card title="広告グループ別（広告費の多い順）">
      <ReportInfo report={report} countLabel="広告グループ数" count={report.adGroups.length} />
      <ReportTable columns={columns} rows={report.adGroups} rowKey={(r) => `${r.campaignId}-${r.adGroupId}`} />
      {media === 'google' && (
        <p className="text-xs text-gray-500 mt-2">※ P-MAX キャンペーンは広告グループがないため含みません</p>
      )}
    </Card>
  );
}
