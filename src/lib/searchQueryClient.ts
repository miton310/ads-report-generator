import { GoogleAdsApi } from 'google-ads-api';
import { SearchQueryMetrics } from '@/types';
import { format, startOfMonth, endOfMonth } from 'date-fns';

// Google Ads APIクライアントの初期化
function createGoogleAdsClient() {
  const client = new GoogleAdsApi({
    client_id: process.env.GOOGLE_ADS_CLIENT_ID || '',
    client_secret: process.env.GOOGLE_ADS_CLIENT_SECRET || '',
    developer_token: process.env.GOOGLE_ADS_DEVELOPER_TOKEN || '',
  });
  return client;
}

/**
 * 検索クエリレポートデータの取得
 * 広告費で降順、トップ50
 */
export async function getSearchQueryReport(
  customerId: string,
  year: number,
  month: number
): Promise<SearchQueryMetrics[]> {
  try {
    const client = createGoogleAdsClient();
    const customer = client.Customer({
      customer_id: customerId,
      refresh_token: process.env.GOOGLE_ADS_REFRESH_TOKEN || '',
    });

    // 月の開始日と終了日を計算
    const startDate = startOfMonth(new Date(year, month - 1));
    const endDate = endOfMonth(new Date(year, month - 1));
    const startDateStr = format(startDate, 'yyyy-MM-dd');
    const endDateStr = format(endDate, 'yyyy-MM-dd');

    // 検索クエリデータの取得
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
        AND campaign.status = 'ENABLED'
      ORDER BY metrics.cost_micros DESC
      LIMIT 50
    `;

    const searchQueryResults = await customer.query(searchQueryQuery);
    const searchQueryMap = new Map<string, SearchQueryMetrics>();

    // マッチタイプのマッピング
    const matchTypeMap: { [key: string]: string } = {
      '2': 'EXACT',          // 完全一致
      '3': 'PHRASE',         // フレーズ一致
      '4': 'BROAD',          // 部分一致
      '5': 'NEAR_EXACT',     // 近似一致（完全一致の拡張）
      '6': 'NEAR_PHRASE',    // 近似フレーズ
      '0': 'UNSPECIFIED',    // 未指定
      '1': 'UNKNOWN',        // 不明
    };

    for (const row of searchQueryResults) {
      const searchTerm = String(row.search_term_view?.search_term || '');
      const matchTypeRaw = String(row.segments?.search_term_match_type || '0');
      const matchType = matchTypeMap[matchTypeRaw] || 'UNKNOWN';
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

    // 広告費で降順にソート
    searchQueries.sort((a, b) => b.cost - a.cost);

    return searchQueries;
  } catch (error) {
    console.error('Error fetching search query report data:', error);
    throw new Error(
      `Failed to fetch search query report data: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
