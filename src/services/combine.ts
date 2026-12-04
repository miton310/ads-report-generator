import { addBase, calculateMetrics, emptyBaseMetrics, toBaseMetrics } from '@/services/calculation';
import { BaseMetrics, ExcelReportData, ReportMetrics } from '@/types';

// Google と Yahoo の合算（月別推移・デバイス別）。キャンペーンは媒体ごとに見るので合算しない
export interface CombinedOverview {
  year: number;
  month: number;
  monthly: (ReportMetrics & { month: string })[];
  monthlyTotal: ReportMetrics;
  devices: (ReportMetrics & { device: string })[];
  deviceTotal: ReportMetrics;
  sameMonthLastYear: ReportMetrics;
  // 対象月の媒体別（Google / Yahoo / 合計）
  byMedia: (ReportMetrics & { media: string })[];
}

const DEVICE_ORDER = ['PC', 'モバイル', 'タブレット', 'テレビ', 'その他'];

function sumByKey<T extends ReportMetrics>(lists: T[][], key: (row: T) => string): Map<string, BaseMetrics> {
  const map = new Map<string, BaseMetrics>();
  for (const row of lists.flat()) {
    const k = key(row);
    map.set(k, addBase(map.get(k) ?? emptyBaseMetrics(), toBaseMetrics(row)));
  }
  return map;
}

const add = (a: ReportMetrics, b: ReportMetrics) => calculateMetrics(addBase(toBaseMetrics(a), toBaseMetrics(b)));

export function combineOverview(google: ExcelReportData, yahoo: ExcelReportData): CombinedOverview {
  const months = sumByKey([google.monthly, yahoo.monthly], (r) => r.month);
  const devices = sumByKey([google.devices, yahoo.devices], (r) => r.device);
  const target = (d: ExcelReportData) => d.monthly[d.monthly.length - 1] ?? calculateMetrics(emptyBaseMetrics());
  const googleTarget = target(google);
  const yahooTarget = target(yahoo);

  return {
    year: google.year,
    month: google.month,
    monthly: google.monthly.map((m) => ({ month: m.month, ...calculateMetrics(months.get(m.month)!) })),
    monthlyTotal: add(google.monthlyTotal, yahoo.monthlyTotal),
    devices: DEVICE_ORDER.filter((d) => devices.has(d)).map((d) => ({ device: d, ...calculateMetrics(devices.get(d)!) })),
    deviceTotal: add(google.deviceTotal, yahoo.deviceTotal),
    sameMonthLastYear: add(google.sameMonthLastYear, yahoo.sameMonthLastYear),
    byMedia: [
      { media: 'Google 広告', ...googleTarget },
      { media: 'Yahoo!広告（検索）', ...yahooTarget },
      { media: '合計', ...add(googleTarget, yahooTarget) },
    ],
  };
}
