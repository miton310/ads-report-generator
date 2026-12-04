import { enums } from 'google-ads-api';
import { getCustomer, enumName } from '@/lib/googleAdsClient';
import { SearchQueryMetrics } from '@/types';
import { format, startOfMonth, endOfMonth } from 'date-fns';

/**
 * 検索クエリレポートデータの取得
 * 広告費で降順、トップ50
 */

// 画面に出す件数（広告費の多い順）
const TOP_SEARCH_QUERIES = 50;
export async function getSearchQueryReport(
  customerId: string,
  year: number,
  month: number
): Promise<SearchQueryMetrics[]> {
  try {
    const customer = await getCustomer(customerId);

    // 月の開始日と終了日を計算
    const startDate = startOfMonth(new Date(year, month - 1));
    const endDate = endOfMonth(new Date(year, month - 1));
    const startDateStr = format(startDate, 'yyyy-MM-dd');
    const endDateStr = format(endDate, 'yyyy-MM-dd');

    // 検索クエリデータの取得
    // 同じクエリが広告グループごとに別の行で返るので、ここでは件数を絞らず、合算後に上位50件にする
    const searchQueryQuery = `
      SELECT
        search_term_view.search_term,
        segments.search_term_match_type,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.average_cpc,
        metrics.ctr,
        metrics.conversions,
        metrics.conversions_value
      FROM search_term_view
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
      ORDER BY metrics.cost_micros DESC
    `;

    const searchQueryResults = await customer.query(searchQueryQuery);
    const searchQueryMap = new Map<string, SearchQueryMetrics>();

    for (const row of searchQueryResults) {
      const searchTerm = String(row.search_term_view?.search_term || '');
      // BROAD / EXACT / PHRASE / NEAR_EXACT / NEAR_PHRASE / AI_MAX / PERFORMANCE_MAX など
      const matchType = enumName(enums.SearchTermMatchType, row.segments?.search_term_match_type);
      const key = `${searchTerm}_${matchType}`;

      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000;
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (!searchQueryMap.has(key)) {
        searchQueryMap.set(key, {
          searchTerm,
          matchType,
          impressions: 0,
          clicks: 0,
          ctr: 0,
          cpc: 0,
          cost: 0,
          averagePosition: 0,
          conversions: 0,
          conversionRate: 0,
          cpa: 0,
          averageOrderValue: 0,
          roas: 0,
        });
      }

      const searchQueryData = searchQueryMap.get(key)!;
      searchQueryData.impressions += impressions;
      searchQueryData.clicks += clicks;
      searchQueryData.cost += cost;
      searchQueryData.conversions += conversions;
      searchQueryData.averageOrderValue += conversionValue;
      // average_positionは非推奨のため0のまま
    }

    // メトリクスの計算
    const searchQueries = Array.from(searchQueryMap.values()).map((sq) => {
      sq.ctr = sq.impressions > 0 ? (sq.clicks / sq.impressions) * 100 : 0;
      sq.cpc = sq.clicks > 0 ? sq.cost / sq.clicks : 0;
      sq.conversionRate = sq.clicks > 0 ? (sq.conversions / sq.clicks) * 100 : 0;
      sq.cpa = sq.conversions > 0 ? sq.cost / sq.conversions : 0;
      const totalConvValue = sq.averageOrderValue;
      sq.averageOrderValue = sq.conversions > 0 ? totalConvValue / sq.conversions : 0;
      sq.roas = sq.cost > 0 ? (totalConvValue / sq.cost) * 100 : 0;
      return sq;
    });

    // 広告費で降順にソートして上位50件
    searchQueries.sort((a, b) => b.cost - a.cost);

    return searchQueries.slice(0, TOP_SEARCH_QUERIES);
  } catch (error) {
    console.error('Error fetching search query report data:', error);
    throw new Error(
      `Failed to fetch search query report data: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
