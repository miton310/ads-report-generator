import { GoogleAdsApi, enums } from 'google-ads-api';
import { CampaignData, GoogleAdsMetrics, DailyMetrics, DayOfWeekMetrics, HourOfDayMetrics, DeviceMetrics, GenderMetrics, LocationMetrics, AgeMetrics } from '@/types';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { findClient, normalizeCustomerId } from '@/lib/clientConfig';

// Google Ads APIクライアントの初期化
export function createGoogleAdsClient() {
  const client = new GoogleAdsApi({
    client_id: process.env.GOOGLE_ADS_CLIENT_ID || '',
    client_secret: process.env.GOOGLE_ADS_CLIENT_SECRET || '',
    developer_token: process.env.GOOGLE_ADS_DEVELOPER_TOKEN || '',
  });

  return client;
}

/**
 * API が返す enum 値（数値または名前）を enum 名に変換する。
 * 例: enumName(enums.Device, 6) → "CONNECTED_TV"。数値の直書きは取り違えの原因になるため必ずこれを使う
 */
export function enumName(enumObj: object, raw: unknown): string {
  const table = enumObj as Record<string | number, string | number>;
  if (raw === null || raw === undefined || raw === '') return 'UNKNOWN';
  const key = typeof raw === 'number' || /^\d+$/.test(String(raw)) ? Number(raw) : String(raw);
  const name = typeof key === 'number' ? table[key] : key;
  return typeof name === 'string' ? name : String(raw);
}

/**
 * 顧客（広告アカウント）用の API クライアントを取得。
 * data/clients.json に loginCustomerId（MCC）があれば login-customer-id として付与する
 */
export async function getCustomer(customerId: string) {
  const id = normalizeCustomerId(customerId);
  const config = await findClient(id);
  return createGoogleAdsClient().Customer({
    customer_id: id,
    refresh_token: process.env.GOOGLE_ADS_REFRESH_TOKEN || '',
    ...(config?.loginCustomerId ? { login_customer_id: config.loginCustomerId } : {}),
  });
}

// 月間レポートデータの取得
export async function getMonthlyReport(
  customerId: string,
  year: number,
  month: number
): Promise<{ campaigns: CampaignData[]; summary: GoogleAdsMetrics }> {
  try {
    const customer = await getCustomer(customerId);

    // 月の開始日と終了日を計算
    const startDate = startOfMonth(new Date(year, month - 1));
    const endDate = endOfMonth(new Date(year, month - 1));
    const startDateStr = format(startDate, 'yyyy-MM-dd');
    const endDateStr = format(endDate, 'yyyy-MM-dd');

    // Google Ads APIクエリ
    const query = `
      SELECT
        campaign.id,
        campaign.name,
        segments.date,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value,
        metrics.ctr,
        metrics.average_cpc
      FROM campaign
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
      ORDER BY campaign.name
    `;

    const results = await customer.query(query);

    // キャンペーンごとにデータを集計
    const campaignMap = new Map<string, CampaignData>();

    for (const row of results) {
      const campaignId = row.campaign?.id?.toString() || '';
      const campaignName = row.campaign?.name || '';
      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000; // マイクロ単位から通常単位に変換
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (!campaignMap.has(campaignId)) {
        campaignMap.set(campaignId, {
          campaignId,
          campaignName,
          date: '',
          impressions: 0,
          clicks: 0,
          cost: 0,
          conversions: 0,
          conversionValue: 0,
          ctr: 0,
          cpc: 0,
          cpa: 0,
          roas: 0,
        });
      }

      const campaign = campaignMap.get(campaignId)!;
      campaign.impressions += impressions;
      campaign.clicks += clicks;
      campaign.cost += cost;
      campaign.conversions += conversions;
      campaign.conversionValue += conversionValue;
    }

    // 計算指標の算出
    const campaigns = Array.from(campaignMap.values()).map((campaign) => {
      campaign.ctr = campaign.impressions > 0 ? (campaign.clicks / campaign.impressions) * 100 : 0;
      campaign.cpc = campaign.clicks > 0 ? campaign.cost / campaign.clicks : 0;
      campaign.cpa = campaign.conversions > 0 ? campaign.cost / campaign.conversions : 0;
      campaign.roas = campaign.cost > 0 ? (campaign.conversionValue / campaign.cost) * 100 : 0;
      return campaign;
    });

    // サマリーデータの計算
    const summary: GoogleAdsMetrics = campaigns.reduce(
      (acc, campaign) => ({
        date: `${year}-${String(month).padStart(2, '0')}`,
        impressions: acc.impressions + campaign.impressions,
        clicks: acc.clicks + campaign.clicks,
        cost: acc.cost + campaign.cost,
        conversions: acc.conversions + campaign.conversions,
        conversionValue: acc.conversionValue + campaign.conversionValue,
        ctr: 0,
        cpc: 0,
        cpa: 0,
        roas: 0,
      }),
      {
        date: '',
        impressions: 0,
        clicks: 0,
        cost: 0,
        conversions: 0,
        conversionValue: 0,
        ctr: 0,
        cpc: 0,
        cpa: 0,
        roas: 0,
      }
    );

    // サマリーの計算指標
    summary.ctr = summary.impressions > 0 ? (summary.clicks / summary.impressions) * 100 : 0;
    summary.cpc = summary.clicks > 0 ? summary.cost / summary.clicks : 0;
    summary.cpa = summary.conversions > 0 ? summary.cost / summary.conversions : 0;
    summary.roas = summary.cost > 0 ? (summary.conversionValue / summary.cost) * 100 : 0;

    return { campaigns, summary };
  } catch (error) {
    console.error('Error fetching Google Ads data:', error);
    throw new Error(
      `Failed to fetch Google Ads data: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

// 顧客情報の取得
export async function getCustomerInfo(customerId: string): Promise<{ name: string }> {
  try {
    const customer = await getCustomer(customerId);

    const query = `
      SELECT
        customer.descriptive_name
      FROM customer
      LIMIT 1
    `;

    const results = await customer.query(query);
    const name = results[0]?.customer?.descriptive_name || customerId;

    return { name };
  } catch (error) {
    console.error('Error fetching customer info:', error);
    return { name: customerId };
  }
}

// 日次レポートデータの取得
export async function getDailyReport(
  customerId: string,
  year: number,
  month: number
): Promise<{
  dailyData: DailyMetrics[];
  dayOfWeekData: DayOfWeekMetrics[];
  hourOfDayData: HourOfDayMetrics[];
  deviceData: DeviceMetrics[];
  summary: DailyMetrics
}> {
  try {
    const customer = await getCustomer(customerId);

    // Calculate start and end dates for the month
    const startDate = startOfMonth(new Date(year, month - 1));
    const endDate = endOfMonth(new Date(year, month - 1));
    const startDateStr = format(startDate, 'yyyy-MM-dd');
    const endDateStr = format(endDate, 'yyyy-MM-dd');

    // Google Ads API query
    // Note: average_position was deprecated by Google Ads API
    const query = `
      SELECT
        segments.date,
        metrics.impressions,
        metrics.clicks,
        metrics.ctr,
        metrics.average_cpc,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value
      FROM campaign
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
      ORDER BY segments.date
    `;

    const results = await customer.query(query);

    // Aggregate data by date
    const dailyMap = new Map<string, DailyMetrics>();

    for (const row of results) {
      const date = row.segments?.date || '';
      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000;
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (!dailyMap.has(date)) {
        dailyMap.set(date, {
          date,
          impressions: 0,
          clicks: 0,
          ctr: 0,
          cpc: 0,
          cost: 0,
          averagePosition: 0, // Not available from Google Ads API (deprecated)
          conversions: 0,
          conversionRate: 0,
          cpa: 0,
          averageOrderValue: 0,
          roas: 0,
        });
      }

      const daily = dailyMap.get(date)!;
      daily.impressions += impressions;
      daily.clicks += clicks;
      daily.cost += cost;
      daily.conversions += conversions;

      // Track conversion value for later calculation
      if (!daily.averageOrderValue) {
        daily.averageOrderValue = conversionValue;
      } else {
        daily.averageOrderValue += conversionValue;
      }
    }

    // Calculate metrics for each day
    const dailyData = Array.from(dailyMap.values()).map((daily) => {
      daily.ctr = daily.impressions > 0 ? (daily.clicks / daily.impressions) * 100 : 0;
      daily.cpc = daily.clicks > 0 ? daily.cost / daily.clicks : 0;
      daily.conversionRate = daily.clicks > 0 ? (daily.conversions / daily.clicks) * 100 : 0;
      daily.cpa = daily.conversions > 0 ? daily.cost / daily.conversions : 0;

      // Calculate conversion value metrics
      const totalConversionValue = daily.averageOrderValue;
      daily.averageOrderValue = daily.conversions > 0 ? totalConversionValue / daily.conversions : 0;
      daily.roas = daily.cost > 0 ? (totalConversionValue / daily.cost) * 100 : 0;

      return daily;
    });

    // Calculate summary data
    const summary: DailyMetrics = dailyData.reduce(
      (acc, daily) => ({
        date: `${year}-${String(month).padStart(2, '0')}`,
        impressions: acc.impressions + daily.impressions,
        clicks: acc.clicks + daily.clicks,
        ctr: 0,
        cpc: 0,
        cost: acc.cost + daily.cost,
        averagePosition: 0,
        conversions: acc.conversions + daily.conversions,
        conversionRate: 0,
        cpa: 0,
        averageOrderValue: acc.averageOrderValue + (daily.averageOrderValue * daily.conversions),
        roas: 0,
      }),
      {
        date: '',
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
      }
    );

    // Calculate summary metrics
    summary.ctr = summary.impressions > 0 ? (summary.clicks / summary.impressions) * 100 : 0;
    summary.cpc = summary.clicks > 0 ? summary.cost / summary.clicks : 0;
    summary.conversionRate = summary.clicks > 0 ? (summary.conversions / summary.clicks) * 100 : 0;
    summary.cpa = summary.conversions > 0 ? summary.cost / summary.conversions : 0;
    summary.averageOrderValue = summary.conversions > 0 ? summary.averageOrderValue / summary.conversions : 0;

    // Calculate total conversion value for ROAS
    const totalConversionValue = summary.averageOrderValue * summary.conversions;
    summary.roas = summary.cost > 0 ? (totalConversionValue / summary.cost) * 100 : 0;

    // Average position is not available (deprecated by Google Ads API)
    summary.averagePosition = 0;

    // Aggregate data by day of week
    const dayOfWeekMap = new Map<string, DayOfWeekMetrics>();
    const daysOfWeek = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

    for (const daily of dailyData) {
      const date = new Date(daily.date);
      const dayOfWeek = daysOfWeek[date.getDay()];

      if (!dayOfWeekMap.has(dayOfWeek)) {
        dayOfWeekMap.set(dayOfWeek, {
          dayOfWeek,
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

      const dow = dayOfWeekMap.get(dayOfWeek)!;
      dow.impressions += daily.impressions;
      dow.clicks += daily.clicks;
      dow.cost += daily.cost;
      dow.conversions += daily.conversions;
      dow.averageOrderValue += daily.averageOrderValue * daily.conversions;
    }

    // Calculate metrics for day of week
    const dayOfWeekData = Array.from(dayOfWeekMap.values()).map((dow) => {
      dow.ctr = dow.impressions > 0 ? (dow.clicks / dow.impressions) * 100 : 0;
      dow.cpc = dow.clicks > 0 ? dow.cost / dow.clicks : 0;
      dow.conversionRate = dow.clicks > 0 ? (dow.conversions / dow.clicks) * 100 : 0;
      dow.cpa = dow.conversions > 0 ? dow.cost / dow.conversions : 0;
      const totalConvValue = dow.averageOrderValue;
      dow.averageOrderValue = dow.conversions > 0 ? totalConvValue / dow.conversions : 0;
      dow.roas = dow.cost > 0 ? (totalConvValue / dow.cost) * 100 : 0;
      return dow;
    });

    // Sort by day of week order
    dayOfWeekData.sort((a, b) => daysOfWeek.indexOf(a.dayOfWeek) - daysOfWeek.indexOf(b.dayOfWeek));

    // Retrieve hour of day data using segments.hour
    const hourQuery = `
      SELECT
        segments.hour,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value
      FROM campaign
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
      ORDER BY segments.hour
    `;

    const hourResults = await customer.query(hourQuery);

    // Initialize hour of day data (0-23 hours)
    const hourOfDayMap = new Map<number, HourOfDayMetrics>();
    for (let hour = 0; hour < 24; hour++) {
      hourOfDayMap.set(hour, {
        hour,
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

    // Aggregate data by hour
    for (const row of hourResults) {
      const hour = Number(row.segments?.hour) || 0;
      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000;
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (hourOfDayMap.has(hour)) {
        const hourData = hourOfDayMap.get(hour)!;
        hourData.impressions += impressions;
        hourData.clicks += clicks;
        hourData.cost += cost;
        hourData.conversions += conversions;
        hourData.averageOrderValue += conversionValue;
      }
    }

    // Calculate metrics for each hour
    const hourOfDayData = Array.from(hourOfDayMap.values()).map((hourData) => {
      hourData.ctr = hourData.impressions > 0 ? (hourData.clicks / hourData.impressions) * 100 : 0;
      hourData.cpc = hourData.clicks > 0 ? hourData.cost / hourData.clicks : 0;
      hourData.conversionRate = hourData.clicks > 0 ? (hourData.conversions / hourData.clicks) * 100 : 0;
      hourData.cpa = hourData.conversions > 0 ? hourData.cost / hourData.conversions : 0;

      const totalConvValue = hourData.averageOrderValue;
      hourData.averageOrderValue = hourData.conversions > 0 ? totalConvValue / hourData.conversions : 0;
      hourData.roas = hourData.cost > 0 ? (totalConvValue / hourData.cost) * 100 : 0;

      return hourData;
    });

    // Sort by hour
    hourOfDayData.sort((a, b) => a.hour - b.hour);

    // デバイス別データの取得（segments.deviceを使用）
    const deviceQuery = `
      SELECT
        segments.device,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value
      FROM campaign
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
      ORDER BY segments.device
    `;

    const deviceResults = await customer.query(deviceQuery);

    // デバイス別データマップの初期化
    const deviceMap = new Map<string, DeviceMetrics>();

    // デバイス別にデータを集計
    for (const row of deviceResults) {
      const device = enumName(enums.Device, row.segments?.device);
      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000;
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (!deviceMap.has(device)) {
        deviceMap.set(device, {
          device,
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

      const deviceData = deviceMap.get(device)!;
      deviceData.impressions += impressions;
      deviceData.clicks += clicks;
      deviceData.cost += cost;
      deviceData.conversions += conversions;
      deviceData.averageOrderValue += conversionValue;
    }

    // 各デバイスのメトリクスを計算
    const deviceData = Array.from(deviceMap.values()).map((device) => {
      device.ctr = device.impressions > 0 ? (device.clicks / device.impressions) * 100 : 0;
      device.cpc = device.clicks > 0 ? device.cost / device.clicks : 0;
      device.conversionRate = device.clicks > 0 ? (device.conversions / device.clicks) * 100 : 0;
      device.cpa = device.conversions > 0 ? device.cost / device.conversions : 0;

      const totalConvValue = device.averageOrderValue;
      device.averageOrderValue = device.conversions > 0 ? totalConvValue / device.conversions : 0;
      device.roas = device.cost > 0 ? (totalConvValue / device.cost) * 100 : 0;

      return device;
    });

    // デバイス順でソート
    const deviceOrder = ['MOBILE', 'DESKTOP', 'TABLET', 'CONNECTED_TV', 'OTHER', 'UNKNOWN'];
    deviceData.sort((a, b) => {
      const indexA = deviceOrder.indexOf(a.device);
      const indexB = deviceOrder.indexOf(b.device);
      const orderA = indexA === -1 ? deviceOrder.length : indexA;
      const orderB = indexB === -1 ? deviceOrder.length : indexB;
      return orderA - orderB;
    });

    return { dailyData, dayOfWeekData, hourOfDayData, deviceData, summary };
  } catch (error) {
    console.error('Error fetching daily report data:', error);
    throw new Error(
      `Failed to fetch daily report data: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
