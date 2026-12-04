import { CampaignData, MonthlyReport } from '@/types';
import { formatCurrency, formatDecimal, formatNumber, formatPercent } from '@/lib/format';
import { Comparison } from '@/services/comparison';
import { Card, Column, ReportTable } from './ReportTable';
import SummaryTiles from './SummaryTiles';

// 月次レポート：全体サマリー（前月比・前年同月比つき）＋キャンペーン別（全件）
export default function MonthlyView({ report, comparison }: { report: MonthlyReport; comparison?: Comparison }) {
  const columns: Column<CampaignData>[] = [
    { header: 'キャンペーン名', align: 'left', render: (c) => c.campaignName },
    { header: '表示回数', render: (c) => formatNumber(c.impressions) },
    { header: 'クリック数', render: (c) => formatNumber(c.clicks) },
    { header: '広告費用', render: (c) => formatCurrency(c.cost) },
    { header: 'CV数', render: (c) => formatDecimal(c.conversions) },
    { header: 'クリック率', render: (c) => formatPercent(c.ctr) },
    { header: 'クリック単価', render: (c) => formatCurrency(c.cpc) },
    { header: '転換コスト', render: (c) => formatCurrency(c.cpa) },
    { header: 'ROAS', render: (c) => formatPercent(c.roas) },
  ];

  return (
    <div className="space-y-6">
      <SummaryTiles
        title={`全体サマリー - ${report.year}年${report.month}月`}
        current={report.summary}
        comparison={comparison}
      />

      <Card title="キャンペーン別詳細">
        <ReportTable columns={columns} rows={report.campaigns} rowKey={(c) => c.campaignId} />
      </Card>
    </div>
  );
}
