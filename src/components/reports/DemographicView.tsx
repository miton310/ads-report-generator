import { AgeMetrics, CommonMetrics, DemographicReport } from '@/types';
import {
  AGE_ORDER,
  formatCompactCurrency,
  formatCurrency,
  formatDecimal,
  getAgeLabel,
} from '@/lib/format';
import ColumnChart from '@/components/charts/ColumnChart';
import SegmentedBar from '@/components/charts/SegmentedBar';
import { GENDER_COLORS } from '@/components/charts/theme';
import { Card, Column, ReportTable, commonMetricColumns } from './ReportTable';
import LocationCard from './LocationCard';
import { pivotGender } from '@/services/gender';

// 性別・年齢別・地域別
export default function DemographicView({ report }: { report: DemographicReport }) {
  // 性別×デバイスの縦長の行を、性別ごと（デバイスを列）に組み替える
  const pivot = pivotGender(report.genderData);
  const genderSegments = pivot.genders.map((g) => ({ label: g.gender, value: g.cost, color: GENDER_COLORS[g.gender] }));

  // 年齢は年齢順に並べる
  const ages = [...report.ageData].sort(
    (a, b) => AGE_ORDER.indexOf(a.ageRange) - AGE_ORDER.indexOf(b.ageRange)
  );

  type GenderRow = CommonMetrics & { gender: string };
  const genderColumns: Column<GenderRow>[] = [
    { header: '性別', align: 'left', render: (r) => r.gender },
    ...commonMetricColumns<GenderRow>(),
  ];
  // 性別×デバイス：セルに広告費用と CV 数
  const costAndCv = (m: CommonMetrics | undefined) =>
    m ? (
      <>
        <div>{formatCurrency(m.cost)}</div>
        <div className="text-xs print:text-[7.5px] text-gray-500">CV {formatDecimal(m.conversions)}</div>
      </>
    ) : (
      <span className="text-gray-400">—</span>
    );
  const TOTAL = '合計';
  const crossColumns: Column<string>[] = [
    { header: '性別', align: 'left', render: (g) => g },
    ...pivot.devices.map((device) => ({
      header: device,
      render: (g: string) => costAndCv(g === TOTAL ? pivot.deviceTotal(device) : pivot.cell(g, device)),
    })),
    {
      header: '合計',
      render: (g: string) => costAndCv(g === TOTAL ? pivot.total : pivot.genders.find((x) => x.gender === g)),
    },
  ];
  const ageColumns: Column<AgeMetrics>[] = [
    { header: '年齢層', align: 'left', render: (r) => getAgeLabel(r.ageRange) },
    ...commonMetricColumns<AgeMetrics>(),
  ];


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
        <ReportTable
          columns={genderColumns}
          rows={pivot.genders}
          rowKey={(r) => r.gender}
          footer={{ ...pivot.total, gender: '合計' }}
        />
        <h3 className="text-sm font-semibold text-gray-900 mt-6 mb-2 print:mt-3 print:text-[9px]">
          性別×デバイス（広告費用・CV数）
        </h3>
        <ReportTable columns={crossColumns} rows={pivot.genders.map((g) => g.gender)} rowKey={(g) => g} footer={TOTAL} />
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

      <LocationCard locations={report.locationData} />

      <p className="text-xs text-gray-500">
        ※ 性別・年齢は P-MAX キャンペーンの実績を含みません（Google 広告 API の仕様）
      </p>
    </div>
  );
}
