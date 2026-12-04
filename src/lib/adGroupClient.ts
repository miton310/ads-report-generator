import { GoogleAdsApi } from 'google-ads-api';
import { AdGroupMetrics } from '@/types';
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
 * 広告グループ別レポートデータの取得
 * 広告費で降順
 */
export async function getAdGroupReport(
  customerId: string,
  year: number,
  month: number
): Promise<AdGroupMetrics[]> {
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

    // 広告グループデータの取得
    const adGroupQuery = `
      SELECT
        campaign.id,
        campaign.name,
        ad_group.id,
        ad_group.name,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value
      FROM ad_group
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
        AND ad_group.status = 'ENABLED'
      ORDER BY metrics.cost_micros DESC
    `;

    const results = await customer.query(adGroupQuery);
    const adGroupMap = new Map<string, AdGroupMetrics>();

    for (const row of results) {
      const campaignId = String(row.campaign?.id || '');
      const campaignName = String(row.campaign?.name || '');
      const adGroupId = String(row.ad_group?.id || '');
      const adGroupName = String(row.ad_group?.name || '');
      const key = `${campaignId}_${adGroupId}`;

      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000;
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (!adGroupMap.has(key)) {
        adGroupMap.set(key, {
          campaignId,
          campaignName,
          adGroupId,
          adGroupName,
          impressions: 0,
          clicks: 0,
          ctr: 0,
          cpc: 0,
          cost: 0,
          conversions: 0,
          conversionRate: 0,
          cpa: 0,
          averageOrderValue: 0,
          roas: 0,
        });
      }

      const adGroupData = adGroupMap.get(key)!;
      adGroupData.impressions += impressions;
      adGroupData.clicks += clicks;
      adGroupData.cost += cost;
      adGroupData.conversions += conversions;
      adGroupData.averageOrderValue += conversionValue;
    }

    // メトリクスの計算
    const adGroups = Array.from(adGroupMap.values()).map((ag) => {
      ag.ctr = ag.impressions > 0 ? (ag.clicks / ag.impressions) * 100 : 0;
      ag.cpc = ag.clicks > 0 ? ag.cost / ag.clicks : 0;
      ag.conversionRate = ag.clicks > 0 ? (ag.conversions / ag.clicks) * 100 : 0;
      ag.cpa = ag.conversions > 0 ? ag.cost / ag.conversions : 0;
      const totalConvValue = ag.averageOrderValue;
      ag.averageOrderValue = ag.conversions > 0 ? totalConvValue / ag.conversions : 0;
      ag.roas = ag.cost > 0 ? (totalConvValue / ag.cost) * 100 : 0;
      return ag;
    });

    // 広告費で降順にソート
    adGroups.sort((a, b) => b.cost - a.cost);

    return adGroups;
  } catch (error) {
    console.error('Error fetching ad group report data:', error);
    throw new Error(
      `Failed to fetch ad group report data: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
