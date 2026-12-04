import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { combineOverview } from './combine';
import { calculateMetrics, emptyBaseMetrics } from './calculation';
import { BaseMetrics, ExcelReportData } from '@/types';

const m = (over: Partial<BaseMetrics>) => calculateMetrics({ ...emptyBaseMetrics(), ...over });

function overview(
  monthly: [string, Partial<BaseMetrics>][],
  devices: [string, Partial<BaseMetrics>][],
  total: Partial<BaseMetrics>
): ExcelReportData {
  return {
    year: 2026,
    month: 11,
    customerId: '0',
    monthly: monthly.map(([month, b]) => ({ month, ...m(b) })),
    monthlyTotal: m(total),
    devices: devices.map(([device, b]) => ({ device, ...m(b) })),
    deviceTotal: m(monthly[monthly.length - 1][1]),
    topCampaigns: [],
    sameMonthLastYear: m({ cost: monthly.length * 100 }),
    generatedAt: '',
  };
}

describe('combineOverview（Google ＋ Yahoo の合算）', () => {
  const google = overview(
    [
      ['2026-10', { impressions: 100, clicks: 10, cost: 1000, conversions: 1, revenue: 500, topImpressionPercentage: 0.8 }],
      ['2026-11', { impressions: 200, clicks: 20, cost: 2000, conversions: 2, revenue: 1000, topImpressionPercentage: 0.6 }],
    ],
    [
      ['PC', { impressions: 50, cost: 500 }],
      ['テレビ', { impressions: 150, cost: 1500 }],
    ],
    { impressions: 300, clicks: 30, cost: 3000, conversions: 3, revenue: 1500, topImpressionPercentage: 0.7 }
  );
  const yahoo = overview(
    [
      ['2026-10', { impressions: 0 }],
      ['2026-11', { impressions: 200, clicks: 10, cost: 1000, conversions: 0, revenue: 3000, topImpressionPercentage: 0.4 }],
    ],
    [
      ['モバイル', { impressions: 120, cost: 600 }],
      ['PC', { impressions: 80, cost: 400 }],
    ],
    { impressions: 200, clicks: 10, cost: 1000, revenue: 3000, topImpressionPercentage: 0.4 }
  );
  const c = combineOverview(google, yahoo);

  it('月ごとに両媒体を足し、指標は合計から計算し直す', () => {
    assert.deepEqual(c.monthly.map((x) => x.month), ['2026-10', '2026-11']);
    const nov = c.monthly[1];
    assert.equal(nov.cost, 3000);
    assert.equal(nov.clicks, 30);
    assert.equal(nov.cpc, 100); // 3000 / 30（各媒体の CPC の平均ではない）
    assert.equal(nov.roas, (4000 / 3000) * 100);
    assert.ok(Math.abs(nov.topImpressionPercentage - 0.5) < 1e-12); // (0.6×200 + 0.4×200) / 400
  });

  it('デバイスは決まった順（PC・モバイル・タブレット・テレビ・その他）で、ある分だけ', () => {
    assert.deepEqual(
      c.devices.map((d) => [d.device, d.cost]),
      [
        ['PC', 900],
        ['モバイル', 600],
        ['テレビ', 1500],
      ]
    );
  });

  it('媒体別は対象月の Google・Yahoo・合計', () => {
    assert.deepEqual(
      c.byMedia.map((x) => [x.media, x.cost]),
      [
        ['Google 広告', 2000],
        ['Yahoo!広告（検索）', 1000],
        ['合計', 3000],
      ]
    );
  });

  it('前年同月も両媒体の合計', () => {
    assert.equal(c.sameMonthLastYear.cost, 400);
  });

  it('12ヶ月合計も両媒体の合計', () => {
    assert.equal(c.monthlyTotal.cost, 4000);
    assert.equal(c.monthlyTotal.conversions, 3);
  });
});
