import { CampaignData, MonthlyReport } from '@/types';
import { formatCurrency, formatDecimal, formatNumber, formatPercent } from '@/lib/format';
import { Card, Column, ReportTable } from './ReportTable';

// 月次レポート：全体サマリー＋キャンペーン別（全件）
export default function MonthlyView({ report }: { report: MonthlyReport }) {
  const s = report.summary;
  const tiles = [
    { label: '表示回数', value: formatNumber(s.impressions) },
    { label: 'クリック数', value: formatNumber(s.clicks) },
    { label: '広告費用', value: formatCurrency(s.cost) },
    { label: 'CV数', value: formatDecimal(s.conversions) },
    { label: 'クリック率', value: formatPercent(s.ctr) },
    { label: 'クリック単価', value: formatCurrency(s.cpc) },
    { label: '転換コスト', value: formatCurrency(s.cpa) },
    { label: 'ROAS', value: formatPercent(s.roas) },
  ];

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
      <Card title={`全体サマリー - ${report.year}年${report.month}月`}>
        <div className="grid grid-cols-2 md:grid-cols-4 print:grid-cols-8 gap-4 print:gap-2">
          {tiles.map((t) => (
            <div key={t.label} className="bg-gray-50 p-4 print:p-2 rounded border border-gray-200">
              <p className="text-sm print:text-[9px] text-gray-600">{t.label}</p>
              <p className="text-2xl print:text-sm font-semibold text-gray-900">{t.value}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="キャンペーン別詳細">
        <ReportTable columns={columns} rows={report.campaigns} rowKey={(c) => c.campaignId} />
      </Card>
    </div>
  );
}
