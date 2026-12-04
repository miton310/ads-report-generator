import { BaseMetrics, CommonMetrics, GenderMetrics } from '@/types';
import { splitGenderDevice } from '@/lib/format';
import { addBase, calculateMetrics, emptyBaseMetrics } from './calculation';

const GENDER_ORDER = ['男性', '女性', '不明', '未設定'];
const DEVICE_ORDER = ['PC', 'モバイル', 'タブレット', 'テレビ', 'その他'];

// GenderMetrics は売上を持たないので ROAS（売上 ÷ 費用 × 100）から戻す
function toBase(r: GenderMetrics): BaseMetrics {
  const revenue = r.cost > 0 ? (r.roas * r.cost) / 100 : r.averageOrderValue * r.conversions;
  return { impressions: r.impressions, clicks: r.clicks, cost: r.cost, conversions: r.conversions, revenue, topImpressionPercentage: 0 };
}

function toCommon(b: BaseMetrics): CommonMetrics {
  const m = calculateMetrics(b);
  return {
    impressions: m.impressions,
    clicks: m.clicks,
    ctr: m.ctr,
    cpc: m.cpc,
    cost: m.cost,
    conversions: m.conversions,
    conversionRate: m.conversionRate,
    cpa: m.cpa,
    averageOrderValue: m.revenuePerConversion,
    roas: m.roas,
  };
}

const orderBy = (order: string[]) => (a: string, b: string) =>
  (order.indexOf(a) + 1 || order.length + 1) - (order.indexOf(b) + 1 || order.length + 1);

export interface GenderPivot {
  genders: (CommonMetrics & { gender: string })[]; // 性別ごとの合計（男性・女性・不明・未設定の順）
  total: CommonMetrics;
  devices: string[]; // 実績のあるデバイス（PC・モバイル・タブレット・テレビ・その他の順）
  cell: (gender: string, device: string) => CommonMetrics | undefined; // 性別×デバイス
  deviceTotal: (device: string) => CommonMetrics;
}

/**
 * 「性別_デバイス」の縦長の行を、性別ごと（デバイスを列）の形にする
 */
export function pivotGender(rows: GenderMetrics[]): GenderPivot {
  const byGender = new Map<string, BaseMetrics>();
  const byDevice = new Map<string, BaseMetrics>();
  const byCell = new Map<string, BaseMetrics>();
  let total = emptyBaseMetrics();

  for (const r of rows) {
    const { gender, device } = splitGenderDevice(r.gender);
    const b = toBase(r);
    byGender.set(gender, addBase(byGender.get(gender) ?? emptyBaseMetrics(), b));
    byDevice.set(device, addBase(byDevice.get(device) ?? emptyBaseMetrics(), b));
    const key = `${gender}\u0000${device}`;
    byCell.set(key, addBase(byCell.get(key) ?? emptyBaseMetrics(), b));
    total = addBase(total, b);
  }

  return {
    genders: Array.from(byGender.keys())
      .sort(orderBy(GENDER_ORDER))
      .map((gender) => ({ gender, ...toCommon(byGender.get(gender)!) })),
    total: toCommon(total),
    devices: Array.from(byDevice.keys()).sort(orderBy(DEVICE_ORDER)),
    cell: (gender, device) => {
      const b = byCell.get(`${gender}\u0000${device}`);
      return b ? toCommon(b) : undefined;
    },
    deviceTotal: (device) => toCommon(byDevice.get(device) ?? emptyBaseMetrics()),
  };
}
