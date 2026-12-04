import { ExcelReportData, ReportMetrics } from '@/types';
import { formatCompact, formatCompactCurrency, formatCurrency, formatDecimal, formatNumber, formatPercent } from '@/lib/format';
import ColumnChart from '@/components/charts/ColumnChart';
import SegmentedBar from '@/components/charts/SegmentedBar';
import { DEVICE_COLORS, SERIES } from '@/components/charts/theme';
import { Card, Column, ReportTable } from './ReportTable';

// Excel と同じ 12 指標（この順）
export function excelMetricColumns<T extends ReportMetrics>(): Column<T>[] {
  return [
    { header: '表示回数', render: (r) => formatNumber(r.impressions) },
    { header: 'クリック数', render: (r) => formatNumber(r.clicks) },
    { header: 'クリック率', render: (r) => formatPercent(r.ctr) },
    { header: 'クリック単価', render: (r) => formatCurrency(r.cpc) },
    { header: '広告費用', render: (r) => formatCurrency(r.cost) },
    { header: '上部表示率', render: (r) => formatPercent(r.topImpressionPercentage * 100) },
    { header: 'CV数', render: (r) => formatDecimal(r.conversions) },
    { header: '転換率', render: (r) => formatPercent(r.conversionRate) },
    { header: '転換コスト', render: (r) => formatCurrency(r.cpa) },
    { header: '売上÷転換数', render: (r) => formatCurrency(r.revenuePerConversion) },
    { header: '売上', render: (r) => formatCurrency(r.revenue) },
    { header: 'ROAS', render: (r) => formatPercent(r.roas) },
  ];
}

const monthLabel = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return { label: `${m}月`, fullLabel: `${y}年${m}月` };
};

// 月次画面の Excel 相当部分：月別要約（12ヶ月）・デバイス別・キャンペーン上位10件
// topCampaigns がないデータ（媒体合計）ではキャンペーンの表を出さない
type OverviewData = Pick<ExcelReportData, 'year' | 'month' | 'monthly' | 'monthlyTotal' | 'devices' | 'deviceTotal'> & {
  topCampaigns?: ExcelReportData['topCampaigns'];
};

export default function OverviewView({ data }: { data: OverviewData }) {
  const topCampaigns = data.topCampaigns ?? [];
  type MonthRow = ReportMetrics & { month: string };
  type DeviceRow = ReportMetrics & { device: string };
  type CampaignRow = ReportMetrics & { campaignId: string; campaignName: string };

  const monthColumns: Column<MonthRow>[] = [
    { header: '月', align: 'left', render: (r) => (r.month ? monthLabel(r.month).fullLabel : '合計') },
    ...excelMetricColumns<MonthRow>(),
  ];
  const deviceColumns: Column<DeviceRow>[] = [
    { header: 'デバイス', align: 'left', render: (r) => r.device },
    ...excelMetricColumns<DeviceRow>(),
  ];
  const campaignColumns: Column<CampaignRow>[] = [
    { header: '順位', render: (r) => topCampaigns.indexOf(r) + 1 },
    { header: 'キャンペーン名', align: 'left', render: (r) => r.campaignName },
    ...excelMetricColumns<CampaignRow>(),
  ];

  return (
    <div className="space-y-6">
      <Card
        title="月別要約（過去12ヶ月）"
        chart={
          <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-8">
            <ColumnChart
              title="広告費用"
              data={data.monthly.map((m) => ({ ...monthLabel(m.month), value: m.cost }))}
              format={formatCurrency}
              axisFormat={formatCompactCurrency}
              color={SERIES[0]}
            />
            <ColumnChart
              title="CV数"
              data={data.monthly.map((m) => ({ ...monthLabel(m.month), value: m.conversions }))}
              format={formatDecimal}
              axisFormat={formatCompact}
              color={SERIES[1]}
            />
          </div>
        }
      >
        <ReportTable
          columns={monthColumns}
          rows={data.monthly}
          rowKey={(r) => r.month}
          footer={{ ...data.monthlyTotal, month: '' }}
        />
      </Card>

      <Card
        title={`デバイス別（${data.year}年${data.month}月）`}
        chart={
          <div className="max-w-2xl">
            <SegmentedBar
              title="広告費用の構成比"
              segments={data.devices.map((d) => ({ label: d.device, value: d.cost, color: DEVICE_COLORS[d.device] }))}
              format={formatCurrency}
            />
          </div>
        }
      >
        <ReportTable
          columns={deviceColumns}
          rows={data.devices}
          rowKey={(r) => r.device}
          footer={{ ...data.deviceTotal, device: '合計' }}
        />
      </Card>

      {data.topCampaigns && (
        <Card title={`キャンペーン要約 上位10件（${data.year}年${data.month}月・ROAS順）`}>
          <ReportTable columns={campaignColumns} rows={topCampaigns} rowKey={(r) => r.campaignId} />
        </Card>
      )}
    </div>
  );
}
