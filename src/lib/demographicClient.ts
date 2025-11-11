import { GoogleAdsApi } from 'google-ads-api';
import { GenderMetrics, LocationMetrics, AgeMetrics } from '@/types';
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
 * デモグラフィックレポートデータの取得
 */
export async function getDemographicReport(
  customerId: string,
  year: number,
  month: number
): Promise<{
  genderData: GenderMetrics[];
  locationData: LocationMetrics[];
  ageData: AgeMetrics[];
}> {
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

    // 性別×デバイスデータの取得
    const genderQuery = `
      SELECT
        ad_group_criterion.gender.type,
        segments.device,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value
      FROM gender_view
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
      ORDER BY ad_group_criterion.gender.type, segments.device
    `;

    const genderResults = await customer.query(genderQuery);
    const genderMap = new Map<string, GenderMetrics>();

    // 性別タイプのマッピング
    const genderTypeMap: { [key: string]: string } = {
      '10': 'Male',
      '11': 'Female',
      '20': 'Undetermined',
      '0': 'Unknown',
    };

    // デバイスタイプのマッピング
    const deviceTypeMap: { [key: string]: string } = {
      '2': 'mobile',
      '3': 'tablet',
      '4': 'desktop',
      '5': 'connected_tv',
      '6': 'other',
    };

    for (const row of genderResults) {
      const genderRaw = String(row.ad_group_criterion?.gender?.type || '0');
      const deviceRaw = String(row.segments?.device || '6');
      const gender = genderTypeMap[genderRaw] || 'Unknown';
      const device = deviceTypeMap[deviceRaw] || 'other';
      const genderDevice = `${gender}_${device}`;

      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000;
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (!genderMap.has(genderDevice)) {
        genderMap.set(genderDevice, {
          gender: genderDevice,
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

      const genderData = genderMap.get(genderDevice)!;
      genderData.impressions += impressions;
      genderData.clicks += clicks;
      genderData.cost += cost;
      genderData.conversions += conversions;
      genderData.averageOrderValue += conversionValue;
    }

    const genderData = Array.from(genderMap.values()).map((g) => {
      g.ctr = g.impressions > 0 ? (g.clicks / g.impressions) * 100 : 0;
      g.cpc = g.clicks > 0 ? g.cost / g.clicks : 0;
      g.conversionRate = g.clicks > 0 ? (g.conversions / g.clicks) * 100 : 0;
      g.cpa = g.conversions > 0 ? g.cost / g.conversions : 0;
      const totalConvValue = g.averageOrderValue;
      g.averageOrderValue = g.conversions > 0 ? totalConvValue / g.conversions : 0;
      g.roas = g.cost > 0 ? (totalConvValue / g.cost) * 100 : 0;
      return g;
    });

    // 地域データの取得
    const locationQuery = `
      SELECT
        segments.geo_target_region,
        campaign.status,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value
      FROM geographic_view
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
    `;

    const locationResults = await customer.query(locationQuery);
    const locationMap = new Map<string, LocationMetrics>();

    // 地域コードから都道府県名へのマッピング
    const locationCodeMap: { [key: string]: string } = {
      '20630': '福島県',
      '20632': '栃木県',
      '20636': '東京都',
      '20643': '長野県',
      '20635': '千葉県',
      '20645': '静岡県',
      '20637': '神奈川県',
      '20638': '新潟県',
      '20642': '山梨県',
      '20634': '埼玉県',
      '20633': '群馬県',
      '20631': '茨城県',
    };

    for (const row of locationResults) {
      // geo_target_regionは "geoTargetConstants/20636" のような形式
      const geoTargetRegion = String(row.segments?.geo_target_region || '');
      const locationCode = geoTargetRegion.split('/').pop() || '';
      const location = locationCodeMap[locationCode] || locationCode || '不明';

      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000;
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (!locationMap.has(location)) {
        locationMap.set(location, {
          location,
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

      const locationData = locationMap.get(location)!;
      locationData.impressions += impressions;
      locationData.clicks += clicks;
      locationData.cost += cost;
      locationData.conversions += conversions;
      locationData.averageOrderValue += conversionValue;
    }

    const locationData = Array.from(locationMap.values()).map((l) => {
      l.ctr = l.impressions > 0 ? (l.clicks / l.impressions) * 100 : 0;
      l.cpc = l.clicks > 0 ? l.cost / l.clicks : 0;
      l.conversionRate = l.clicks > 0 ? (l.conversions / l.clicks) * 100 : 0;
      l.cpa = l.conversions > 0 ? l.cost / l.conversions : 0;
      const totalConvValue = l.averageOrderValue;
      l.averageOrderValue = l.conversions > 0 ? totalConvValue / l.conversions : 0;
      l.roas = l.cost > 0 ? (totalConvValue / l.cost) * 100 : 0;
      return l;
    });

    // 年齢データの取得
    const ageQuery = `
      SELECT
        ad_group_criterion.age_range.type,
        metrics.impressions,
        metrics.clicks,
        metrics.cost_micros,
        metrics.conversions,
        metrics.conversions_value
      FROM age_range_view
      WHERE segments.date BETWEEN '${startDateStr}' AND '${endDateStr}'
        AND campaign.status = 'ENABLED'
      ORDER BY ad_group_criterion.age_range.type
    `;

    const ageResults = await customer.query(ageQuery);
    const ageMap = new Map<string, AgeMetrics>();

    // 年齢タイプのマッピング
    const ageTypeMap: { [key: string]: string } = {
      '503001': 'AGE_RANGE_18_24',
      '503002': 'AGE_RANGE_25_34',
      '503003': 'AGE_RANGE_35_44',
      '503004': 'AGE_RANGE_45_54',
      '503005': 'AGE_RANGE_55_64',
      '503006': 'AGE_RANGE_65_UP',
      '503999': 'AGE_RANGE_UNDETERMINED',
      '0': 'UNKNOWN',
    };

    for (const row of ageResults) {
      const ageRaw = String(row.ad_group_criterion?.age_range?.type || '0');
      const ageRange = ageTypeMap[ageRaw] || ageRaw;
      const impressions = Number(row.metrics?.impressions) || 0;
      const clicks = Number(row.metrics?.clicks) || 0;
      const costMicros = Number(row.metrics?.cost_micros) || 0;
      const cost = costMicros / 1000000;
      const conversions = Number(row.metrics?.conversions) || 0;
      const conversionValue = Number(row.metrics?.conversions_value) || 0;

      if (!ageMap.has(ageRange)) {
        ageMap.set(ageRange, {
          ageRange,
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

      const ageData = ageMap.get(ageRange)!;
      ageData.impressions += impressions;
      ageData.clicks += clicks;
      ageData.cost += cost;
      ageData.conversions += conversions;
      ageData.averageOrderValue += conversionValue;
    }

    const ageData = Array.from(ageMap.values()).map((a) => {
      a.ctr = a.impressions > 0 ? (a.clicks / a.impressions) * 100 : 0;
      a.cpc = a.clicks > 0 ? a.cost / a.clicks : 0;
      a.conversionRate = a.clicks > 0 ? (a.conversions / a.clicks) * 100 : 0;
      a.cpa = a.conversions > 0 ? a.cost / a.conversions : 0;
      const totalConvValue = a.averageOrderValue;
      a.averageOrderValue = a.conversions > 0 ? totalConvValue / a.conversions : 0;
      a.roas = a.cost > 0 ? (totalConvValue / a.cost) * 100 : 0;
      return a;
    });

    return { genderData, locationData, ageData };
  } catch (error) {
    console.error('Error fetching demographic report data:', error);
    throw new Error(
      `Failed to fetch demographic report data: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
