import { GoogleAdsApi } from 'google-ads-api';
import { HourlyData } from '@/types';
import { format, subDays } from 'date-fns';

/**
 * Create Google Ads API client
 */
function createGoogleAdsClient() {
  const client = new GoogleAdsApi({
    client_id: process.env.GOOGLE_ADS_CLIENT_ID || '',
    client_secret: process.env.GOOGLE_ADS_CLIENT_SECRET || '',
    developer_token: process.env.GOOGLE_ADS_DEVELOPER_TOKEN || '',
  });

  return client;
}

/**
 * Get hourly report for past 30 days
 * @param customerId - Google Ads Customer ID
 * @returns Array of hourly data (0-23 hours)
 */
export async function getHourlyReport(customerId: string): Promise<HourlyData[]> {
  try {
    const client = createGoogleAdsClient();
    const customer = client.Customer({
      customer_id: customerId,
      refresh_token: process.env.GOOGLE_ADS_REFRESH_TOKEN || '',
    });

    // Calculate date range: past 30 days
    const endDate = new Date();
    const startDate = subDays(endDate, 30);
    const startDateStr = format(startDate, 'yyyy-MM-dd');
    const endDateStr = format(endDate, 'yyyy-MM-dd');

    // Google Ads API query with segments.hour
    const query = `
      SELECT
        segments.hour,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions
      FROM campaign
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
      ORDER BY segments.hour
    `;

    const results = await customer.query(query);

    // Initialize hourly data map (0-23 hours)
    const hourlyMap = new Map<number, HourlyData>();
    for (let hour = 0; hour < 24; hour++) {
      hourlyMap.set(hour, {
        hour,
        impressions: 0,
        clicks: 0,
        ctr: 0,
        cpc: 0,
        cost: 0,
        conversions: 0,
      });
    }

    // Aggregate data by hour
    for (const row of results) {
      const hour = Number(row.segments?.hour) || 0;
      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000; // Convert from micro units
      const conversions = Number(row.metrics?.conversions) || 0;

      if (hourlyMap.has(hour)) {
        const hourData = hourlyMap.get(hour)!;
        hourData.impressions += impressions;
        hourData.clicks += clicks;
        hourData.cost += cost;
        hourData.conversions += conversions;
      }
    }

    // Calculate CTR and CPC for each hour
    const hourlyData = Array.from(hourlyMap.values()).map((data) => {
      data.ctr = data.impressions > 0 ? (data.clicks / data.impressions) * 100 : 0;
      data.cpc = data.clicks > 0 ? data.cost / data.clicks : 0;
      return data;
    });

    // Sort by hour
    hourlyData.sort((a, b) => a.hour - b.hour);

    return hourlyData;
  } catch (error) {
    console.error('Error fetching hourly report:', error);
    throw new Error(
      `Failed to fetch hourly report: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
