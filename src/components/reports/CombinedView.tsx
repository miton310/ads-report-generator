import { ReportMetrics } from '@/types';
import { CombinedOverview } from '@/services/combine';
import { formatCurrency } from '@/lib/format';
import SegmentedBar from '@/components/charts/SegmentedBar';
import { SERIES } from '@/components/charts/theme';
import { Card, Column, ReportTable } from './ReportTable';
import OverviewView, { excelMetricColumns } from './OverviewView';
import SummaryTiles from './SummaryTiles';
import { comparisonOf } from '@/services/comparison';

const MEDIA_COLORS: Record<string, string> = {
  'Google 広告': SERIES[0],
  'Yahoo!広告（検索）': SERIES[1],
};

// 媒体合計：対象月の媒体別比較＋ 12ヶ月推移・デバイス別の合算
export default function CombinedView({ data }: { data: CombinedOverview }) {
  type MediaRow = ReportMetrics & { media: string };
  const columns: Column<MediaRow>[] = [
    { header: '媒体', align: 'left', render: (r) => r.media },
    ...excelMetricColumns<MediaRow>(),
  ];
  const [google, yahoo, total] = data.byMedia;

  return (
    <div className="space-y-6">
      <SummaryTiles
        title={`媒体合計サマリー - ${data.year}年${data.month}月`}
        current={total}
        comparison={comparisonOf(data)}
      />
      <Card
        title={`媒体別（${data.year}年${data.month}月）`}
        chart={
          <div className="max-w-2xl">
            <SegmentedBar
              title="広告費用の媒体別構成比"
              segments={[google, yahoo].map((m) => ({ label: m.media, value: m.cost, color: MEDIA_COLORS[m.media] }))}
              format={formatCurrency}
            />
          </div>
        }
      >
        <ReportTable columns={columns} rows={[google, yahoo]} rowKey={(r) => r.media} footer={total} />
      </Card>
      <OverviewView data={data} />
    </div>
  );
}
