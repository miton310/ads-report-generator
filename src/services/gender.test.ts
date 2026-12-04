import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pivotGender } from './gender';
import { GenderMetrics } from '@/types';

const row = (gender: string, cost: number, conversions: number, roas: number): GenderMetrics => ({
  gender,
  impressions: cost * 10,
  clicks: cost / 10,
  ctr: 0,
  cpc: 0,
  cost,
  conversions,
  conversionRate: 0,
  cpa: 0,
  averageOrderValue: 0,
  roas,
});

describe('pivotGender（性別ごと・デバイスを列に）', () => {
  const p = pivotGender([
    row('Female_mobile', 300, 1, 100),
    row('Male_desktop', 100, 0, 0),
    row('Male_mobile', 200, 2, 50),
    row('Undetermined_tablet', 50, 0, 0),
  ]);

  it('性別は男性・女性・不明の順で、デバイスを合算する', () => {
    assert.deepEqual(
      p.genders.map((g) => [g.gender, g.cost, g.conversions]),
      [
        ['男性', 300, 2],
        ['女性', 300, 1],
        ['不明', 50, 0],
      ]
    );
  });

  it('売上を ROAS から戻して合算し、指標を計算し直す', () => {
    // 男性：売上 = 100×0% + 200×50% = 100 → ROAS = 100 / 300
    const male = p.genders[0];
    assert.ok(Math.abs(male.roas - (100 / 300) * 100) < 1e-9);
    assert.equal(male.cpa, 150); // 300 / 2
  });

  it('デバイスは PC・モバイル・タブレットの順（実績のあるものだけ）', () => {
    assert.deepEqual(p.devices, ['PC', 'モバイル', 'タブレット']);
  });

  it('性別×デバイスのセル・デバイス合計・総合計', () => {
    assert.equal(p.cell('男性', 'モバイル')?.cost, 200);
    assert.equal(p.cell('女性', 'PC'), undefined);
    assert.equal(p.deviceTotal('モバイル').cost, 500);
    assert.equal(p.total.cost, 650);
    assert.equal(p.total.conversions, 3);
  });
});
