import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addBase, calculateMetrics, emptyBaseMetrics, hasActivity, sumBase, toBaseMetrics } from './calculation';
import { BaseMetrics } from '@/types';

const base = (over: Partial<BaseMetrics> = {}): BaseMetrics => ({ ...emptyBaseMetrics(), ...over });

describe('calculateMetrics（CLAUDE.md「計算式」）', () => {
  it('各指標を計算する', () => {
    const m = calculateMetrics(
      base({ impressions: 1000, clicks: 50, cost: 10000, conversions: 4, revenue: 30000, topImpressionPercentage: 0.5 })
    );
    assert.equal(m.ctr, 5); // 50 / 1000 × 100
    assert.equal(m.cpc, 200); // 10000 / 50
    assert.equal(m.conversionRate, 8); // 4 / 50 × 100
    assert.equal(m.cpa, 2500); // 10000 / 4
    assert.equal(m.revenuePerConversion, 7500); // 30000 / 4
    assert.equal(m.roas, 300); // 30000 / 10000 × 100
  });

  it('基礎値はそのまま残す（上部表示率は API の値のまま）', () => {
    const m = calculateMetrics(base({ impressions: 10, clicks: 1, cost: 5, conversions: 1, revenue: 9, topImpressionPercentage: 0.42 }));
    assert.deepEqual(toBaseMetrics(m), { impressions: 10, clicks: 1, cost: 5, conversions: 1, revenue: 9, topImpressionPercentage: 0.42 });
  });

  it('分母が 0 なら 0（NaN・Infinity にしない）', () => {
    const m = calculateMetrics(emptyBaseMetrics());
    for (const key of ['ctr', 'cpc', 'conversionRate', 'cpa', 'revenuePerConversion', 'roas'] as const) {
      assert.equal(m[key], 0, key);
    }
  });

  it('CV 0 で費用ありなら CPA・売上÷転換数は 0、ROAS は計算する', () => {
    const m = calculateMetrics(base({ impressions: 100, clicks: 10, cost: 1000, revenue: 500 }));
    assert.equal(m.cpa, 0);
    assert.equal(m.revenuePerConversion, 0);
    assert.equal(m.roas, 50);
  });

  it('小数の CV（Google のコンバージョンは小数になる）', () => {
    const m = calculateMetrics(base({ clicks: 3, cost: 900, conversions: 1.5 }));
    assert.equal(m.cpa, 600);
    assert.equal(m.conversionRate, 50);
  });
});

describe('addBase / sumBase', () => {
  it('件数・費用は足し、上部表示率は表示回数で加重平均する', () => {
    const sum = addBase(
      base({ impressions: 100, clicks: 10, cost: 1000, conversions: 1, revenue: 2000, topImpressionPercentage: 0.8 }),
      base({ impressions: 300, clicks: 20, cost: 3000, conversions: 2, revenue: 1000, topImpressionPercentage: 0.4 })
    );
    assert.equal(sum.impressions, 400);
    assert.equal(sum.clicks, 30);
    assert.equal(sum.cost, 4000);
    assert.equal(sum.conversions, 3);
    assert.equal(sum.revenue, 3000);
    assert.ok(Math.abs(sum.topImpressionPercentage - 0.5) < 1e-12); // (0.8×100 + 0.4×300) / 400
  });

  it('表示回数 0 同士なら上部表示率は 0', () => {
    assert.equal(addBase(base({ topImpressionPercentage: 0.9 }), base()).topImpressionPercentage, 0);
  });

  it('sumBase：空配列は 0、複数は順に合算', () => {
    assert.deepEqual(sumBase([]), emptyBaseMetrics());
    const s = sumBase([base({ cost: 1 }), base({ cost: 2 }), base({ cost: 3.5 })]);
    assert.equal(s.cost, 6.5);
  });
});

describe('hasActivity（実績ゼロの行の除外）', () => {
  it('表示・クリック・費用・CV のどれかがあれば true', () => {
    assert.equal(hasActivity(base()), false);
    assert.equal(hasActivity(base({ impressions: 1 })), true);
    assert.equal(hasActivity(base({ clicks: 1 })), true);
    assert.equal(hasActivity(base({ cost: 0.01 })), true);
    assert.equal(hasActivity(base({ conversions: 0.5 })), true);
  });

  it('売上だけでは実績とみなさない', () => {
    assert.equal(hasActivity(base({ revenue: 100 })), false);
  });
});
