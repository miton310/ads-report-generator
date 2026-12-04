import { DailyMetrics, DailyReport, DayOfWeekMetrics, DeviceMetrics, HourOfDayMetrics } from '@/types';
import {
  formatCompact,
  formatCompactCurrency,
  formatCurrency,
  formatDecimal,
  getDayOfWeekLabel,
  getDeviceLabel,
} from '@/lib/format';
import ColumnChart, { ColumnDatum } from '@/components/charts/ColumnChart';
import SegmentedBar from '@/components/charts/SegmentedBar';
import { DEVICE_COLORS, SERIES } from '@/components/charts/theme';
import { Card, Column, ReportTable, commonMetricColumns } from './ReportTable';

// 広告費用と CV 数を左右に並べる（2軸グラフにしない）
function CostAndConversions({
  cost,
  conversions,
  labelEvery,
}: {
  cost: ColumnDatum[];
  conversions: ColumnDatum[];
  labelEvery?: number;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-8">
      <ColumnChart
        title="広告費用"
        data={cost}
        format={formatCurrency}
        axisFormat={formatCompactCurrency}
        color={SERIES[0]}
        labelEvery={labelEvery}
      />
      <ColumnChart
        title="CV数"
        data={conversions}
        format={formatDecimal}
        axisFormat={formatCompact}
        color={SERIES[1]}
        labelEvery={labelEvery}
      />
    </div>
  );
}

// 日別・曜日別・時間帯別・デバイス別
export default function DailyView({ report }: { report: DailyReport }) {
  const dayLabel = (date: string) => {
    const [, m, d] = date.split('-').map(Number);
    return { label: String(d), fullLabel: `${m}月${d}日` };
  };
  const hours = report.hourOfDayData;

  // 実績のない日も 0 で並べる（グラフの横軸を月の全日にする）
  const daysInMonth = new Date(report.year, report.month, 0).getDate();
  const byDate = new Map(report.dailyData.map((d) => [d.date, d]));
  const allDays = Array.from({ length: daysInMonth }, (_, i) => {
    const date = `${report.year}-${String(report.month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
    const d = byDate.get(date);
    return { ...dayLabel(date), cost: d?.cost ?? 0, conversions: d?.conversions ?? 0 };
  });

  const dailyColumns: Column<DailyMetrics>[] = [
    { header: '日付', align: 'left', render: (r) => r.date },
    ...commonMetricColumns<DailyMetrics>(),
  ];
  const dowColumns: Column<DayOfWeekMetrics>[] = [
    { header: '曜日', align: 'left', render: (r) => getDayOfWeekLabel(r.dayOfWeek) },
    ...commonMetricColumns<DayOfWeekMetrics>(),
  ];
  const hourColumns: Column<HourOfDayMetrics>[] = [
    { header: '時間帯', align: 'left', render: (r) => `${r.hour}時台` },
    ...commonMetricColumns<HourOfDayMetrics>(),
  ];
  const deviceColumns: Column<DeviceMetrics>[] = [
    { header: 'デバイス', align: 'left', render: (r) => getDeviceLabel(r.device) },
    ...commonMetricColumns<DeviceMetrics>(),
  ];

  return (
    <div className="space-y-6">
      <Card
        title={`日別（${report.year}年${report.month}月）`}
        chart={
          <CostAndConversions
            cost={allDays.map((d) => ({ ...d, value: d.cost }))}
            conversions={allDays.map((d) => ({ ...d, value: d.conversions }))}
            labelEvery={5}
          />
        }
      >
        <ReportTable columns={dailyColumns} rows={report.dailyData} rowKey={(r) => r.date} footer={{ ...report.summary, date: '合計' }} />
      </Card>

      <Card
        title="曜日別"
        chart={
          <CostAndConversions
            cost={report.dayOfWeekData.map((d) => ({ label: getDayOfWeekLabel(d.dayOfWeek), value: d.cost }))}
            conversions={report.dayOfWeekData.map((d) => ({ label: getDayOfWeekLabel(d.dayOfWeek), value: d.conversions }))}
          />
        }
      >
        <ReportTable columns={dowColumns} rows={report.dayOfWeekData} rowKey={(r) => r.dayOfWeek} />
      </Card>

      <Card
        title="時間帯別"
        chart={
          <CostAndConversions
            cost={hours.map((h) => ({ label: String(h.hour), fullLabel: `${h.hour}時台`, value: h.cost }))}
            conversions={hours.map((h) => ({ label: String(h.hour), fullLabel: `${h.hour}時台`, value: h.conversions }))}
            labelEvery={3}
          />
        }
      >
        <ReportTable
          columns={hourColumns}
          rows={hours.filter((h) => h.impressions > 0)}
          rowKey={(r) => String(r.hour)}
        />
      </Card>

      <Card
        title="デバイス別"
        chart={
          <div className="max-w-2xl">
            <SegmentedBar
              title="広告費用の構成比"
              segments={report.deviceData.map((d) => {
                const label = getDeviceLabel(d.device);
                return { label, value: d.cost, color: DEVICE_COLORS[label] };
              })}
              format={formatCurrency}
            />
          </div>
        }
      >
        <ReportTable columns={deviceColumns} rows={report.deviceData} rowKey={(r) => r.device} />
      </Card>
    </div>
  );
}
