import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { topQueriesByCost } from './SearchQueryView';
import { topAdGroupsByCost } from './AdGroupView';
import { AdGroupMetrics, SearchQueryMetrics } from '@/types';

const metrics = (cost: number) => ({
  impressions: 0, clicks: 0, ctr: 0, cpc: 0, cost, conversions: 0, conversionRate: 0, cpa: 0, averageOrderValue: 0, roas: 0,
});

describe('費用上位10件（横棒グラフ用）', () => {
  it('検索クエリはマッチタイプ違いを合算して費用順、0 円は除く', () => {
    const rows = [
      { searchTerm: 'a', matchType: 'EXACT', ...metrics(10) },
      { searchTerm: 'b', matchType: 'EXACT', ...metrics(15) },
      { searchTerm: 'a', matchType: 'PHRASE', ...metrics(10) },
      { searchTerm: 'c', matchType: 'EXACT', ...metrics(0) },
    ] as SearchQueryMetrics[];
    assert.deepEqual(topQueriesByCost(rows), [
      { label: 'a', value: 20 },
      { label: 'b', value: 15 },
    ]);
  });

  it('検索クエリは最大10件', () => {
    const rows = Array.from({ length: 15 }, (_, i) => ({ searchTerm: `q${i}`, matchType: 'EXACT', ...metrics(i + 1) })) as SearchQueryMetrics[];
    const top = topQueriesByCost(rows);
    assert.equal(top.length, 10);
    assert.equal(top[0].label, 'q14');
  });

  it('広告グループ名が重複したときだけキャンペーン名を付ける', () => {
    const rows = [
      { campaignId: '1', campaignName: 'A', adGroupId: '1', adGroupName: 'メイン', ...metrics(30) },
      { campaignId: '2', campaignName: 'B', adGroupId: '2', adGroupName: 'メイン', ...metrics(20) },
      { campaignId: '1', campaignName: 'A', adGroupId: '3', adGroupName: '指名', ...metrics(10) },
    ] as AdGroupMetrics[];
    assert.deepEqual(
      topAdGroupsByCost(rows).map((d) => d.label),
      ['A / メイン', 'B / メイン', '指名']
    );
  });
});
