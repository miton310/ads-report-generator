import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { change, comparisonOf, formatChange } from './comparison';
import { calculateMetrics, emptyBaseMetrics } from './calculation';

describe('change / formatChange（前月比・前年同月比）', () => {
  it('件数・金額は増減率', () => {
    assert.equal(change(120, 100, 'ratio'), 20);
    assert.equal(formatChange(change(120, 100, 'ratio'), 'ratio'), '▲20.0%');
    assert.equal(formatChange(change(75, 100, 'ratio'), 'ratio'), '▼25.0%');
  });

  it('率はポイント差', () => {
    assert.ok(Math.abs(change(6.13, 6.44, 'point')! - -0.31) < 1e-9);
    assert.equal(formatChange(change(6.13, 6.44, 'point'), 'point'), '▼0.31pt');
  });

  it('比較先が 0 の増減率・比較先なしは「—」', () => {
    assert.equal(change(100, 0, 'ratio'), null);
    assert.equal(change(100, undefined, 'point'), null);
    assert.equal(formatChange(null, 'ratio'), '—');
  });

  it('変化なし（四捨五入で 0）は ±0', () => {
    assert.equal(formatChange(0.01, 'ratio'), '±0%');
    assert.equal(formatChange(0, 'point'), '±0pt');
  });
});

describe('comparisonOf', () => {
  it('前月は12ヶ月推移の最後から2番目、前年同月は別に持つ値', () => {
    const m = (cost: number) => calculateMetrics({ ...emptyBaseMetrics(), cost });
    const c = comparisonOf({
      monthly: [
        { month: '2026-09', ...m(1) },
        { month: '2026-10', ...m(2) },
        { month: '2026-11', ...m(3) },
      ],
      sameMonthLastYear: m(9),
    });
    assert.equal(c.previousMonth?.cost, 2);
    assert.equal(c.sameMonthLastYear?.cost, 9);
  });

  it('比較先の月に実績がなければ比較しない（0% とのポイント差を出さない）', () => {
    const m = (cost: number) => calculateMetrics({ ...emptyBaseMetrics(), cost });
    const c = comparisonOf({
      monthly: [
        { month: '2026-10', ...m(0) },
        { month: '2026-11', ...m(3) },
      ],
      sameMonthLastYear: m(0),
    });
    assert.equal(c.previousMonth, undefined);
    assert.equal(c.sameMonthLastYear, undefined);
  });
});
