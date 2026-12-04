import { AgeMetrics, DemographicReport, GenderMetrics, LocationMetrics } from '@/types';
import {
  AGE_ORDER,
  formatCompactCurrency,
  formatCurrency,
  getAgeLabel,
  getGenderLabel,
  splitGenderDevice,
} from '@/lib/format';
import ColumnChart from '@/components/charts/ColumnChart';
import HBarChart from '@/components/charts/HBarChart';
import SegmentedBar from '@/components/charts/SegmentedBar';
import { GENDER_COLORS } from '@/components/charts/theme';
import { Card, Column, ReportTable, commonMetricColumns } from './ReportTable';

// 性別・年齢別・地域別
export default function DemographicView({ report }: { report: DemographicReport }) {
  // 性別×デバイスの行を性別ごとに合算（グラフ用）
  const costByGender = new Map<string, number>();
  for (const g of report.genderData) {
    const { gender } = splitGenderDevice(g.gender);
    costByGender.set(gender, (costByGender.get(gender) ?? 0) + g.cost);
  }
  const genderOrder = Object.keys(GENDER_COLORS);
  const genderSegments = Array.from(costByGender, ([label, value]) => ({ label, value, color: GENDER_COLORS[label] }))
    .sort((a, b) => genderOrder.indexOf(a.label) - genderOrder.indexOf(b.label));

  // 年齢は年齢順に並べる
  const ages = [...report.ageData].sort(
    (a, b) => AGE_ORDER.indexOf(a.ageRange) - AGE_ORDER.indexOf(b.ageRange)
  );

  const genderColumns: Column<GenderMetrics>[] = [
    { header: '性別（デバイス）', align: 'left', render: (r) => getGenderLabel(r.gender) },
    ...commonMetricColumns<GenderMetrics>(),
  ];
  const ageColumns: Column<AgeMetrics>[] = [
    { header: '年齢層', align: 'left', render: (r) => getAgeLabel(r.ageRange) },
    ...commonMetricColumns<AgeMetrics>(),
  ];
  const locationColumns: Column<LocationMetrics>[] = [
    { header: '地域', align: 'left', render: (r) => r.location },
    ...commonMetricColumns<LocationMetrics>(),
  ];

  const locationsByCost = [...report.locationData].sort((a, b) => b.cost - a.cost);
  const topLocations = locationsByCost.slice(0, 10);

  return (
    <div className="space-y-6">
      <Card
        title="性別"
        chart={
          <div className="max-w-2xl">
            <SegmentedBar title="広告費用の構成比" segments={genderSegments} format={formatCurrency} />
          </div>
        }
      >
        <ReportTable columns={genderColumns} rows={report.genderData} rowKey={(r) => r.gender} />
      </Card>

      <Card
        title="年齢別"
        chart={
          <div className="max-w-3xl">
            <ColumnChart
              title="広告費用"
              data={ages.map((a) => ({ label: getAgeLabel(a.ageRange), value: a.cost }))}
              format={formatCurrency}
              axisFormat={formatCompactCurrency}
            />
          </div>
        }
      >
        <ReportTable columns={ageColumns} rows={ages} rowKey={(r) => r.ageRange} />
      </Card>

      <Card
        title="地域別（上位20件）"
        chart={
          <div className="max-w-3xl">
            <HBarChart
              title="広告費用（上位10地域）"
              data={topLocations.map((l) => ({ label: l.location, value: l.cost }))}
              format={formatCurrency}
            />
          </div>
        }
      >
        <ReportTable columns={locationColumns} rows={locationsByCost} rowKey={(r) => r.location} />
      </Card>

      <p className="text-xs text-gray-500">
        ※ 性別・年齢は P-MAX キャンペーンの実績を含みません（Google 広告 API の仕様）
      </p>
    </div>
  );
}
