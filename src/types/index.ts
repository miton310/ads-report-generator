// Google Ads report data type definitions
export interface GoogleAdsMetrics {
  date: string;
  impressions: number;
  clicks: number;
  cost: number;
  conversions: number;
  conversionValue: number;
  ctr: number;
  cpc: number;
  cpa: number;
  roas: number;
}

export interface CampaignData extends GoogleAdsMetrics {
  campaignId: string;
  campaignName: string;
}

export interface MonthlyReport {
  year: number;
  month: number;
  customerId: string;
  customerName?: string;
  campaigns: CampaignData[];
  summary: GoogleAdsMetrics;
  generatedAt: string;
}

export interface ReportRequest {
  customerId: string;
  year: number;
  month: number;
}

export interface ReportResponse {
  success: boolean;
  data?: MonthlyReport;
  error?: string;
}

// Daily report type definitions
export interface DailyMetrics {
  date: string;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  averagePosition: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

export interface DailyReport {
  year: number;
  month: number;
  customerId: string;
  customerName?: string;
  dailyData: DailyMetrics[];
  dayOfWeekData: DayOfWeekMetrics[];
  hourOfDayData: HourOfDayMetrics[];
  deviceData: DeviceMetrics[];
  summary: DailyMetrics;
  generatedAt: string;
}

export interface DailyReportResponse {
  success: boolean;
  data?: DailyReport;
  error?: string;
}

// Day of week metrics
export interface DayOfWeekMetrics {
  dayOfWeek: string; // MONDAY, TUESDAY, etc.
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

// 時間別メトリクス
export interface HourOfDayMetrics {
  hour: number; // 0-23
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

// デバイス別メトリクス
export interface DeviceMetrics {
  device: string; // MOBILE, DESKTOP, TABLET, etc.
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

// Hourly data for past 30 days
export interface HourlyData {
  hour: number; // 0-23
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
}

export interface HourlyReportResponse {
  success: boolean;
  data?: HourlyData[];
  error?: string;
}

// 性別メトリクス
export interface GenderMetrics {
  gender: string; // MALE, FEMALE, UNDETERMINED, UNKNOWN
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

// 地域メトリクス
export interface LocationMetrics {
  location: string; // 地域名
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

// 年齢層メトリクス
export interface AgeMetrics {
  ageRange: string; // AGE_RANGE_18_24, AGE_RANGE_25_34, etc.
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

// デモグラフィックレポート
export interface DemographicReport {
  year: number;
  month: number;
  customerId: string;
  customerName?: string;
  genderData: GenderMetrics[];
  locationData: LocationMetrics[];
  ageData: AgeMetrics[];
  generatedAt: string;
}

export interface DemographicReportResponse {
  success: boolean;
  data?: DemographicReport;
  error?: string;
}

// 検索クエリメトリクス
export interface SearchQueryMetrics {
  searchTerm: string; // 検索クエリ
  matchType: string; // マッチタイプ
  impressions: number; // 表示回数
  clicks: number; // クリック数
  ctr: number; // クリック率
  cpc: number; // クリック単価
  cost: number; // 広告費用
  averagePosition: number; // 掲載順位
  conversions: number; // CV数
  conversionRate: number; // 転換率
  cpa: number; // 転換コスト
  averageOrderValue: number; // 売上÷転換数
  roas: number; // ROAS
}

// 検索クエリレポート
export interface SearchQueryReport {
  year: number;
  month: number;
  customerId: string;
  customerName?: string;
  searchQueries: SearchQueryMetrics[];
  generatedAt: string;
}

export interface SearchQueryReportResponse {
  success: boolean;
  data?: SearchQueryReport;
  error?: string;
}

// 広告グループ別メトリクス
export interface AdGroupMetrics {
  campaignId: string;
  campaignName: string;
  adGroupId: string;
  adGroupName: string;
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

// 広告グループ別レポート
export interface AdGroupReport {
  year: number;
  month: number;
  customerId: string;
  customerName?: string;
  adGroups: AdGroupMetrics[];
  generatedAt: string;
}

export interface AdGroupReportResponse {
  success: boolean;
  data?: AdGroupReport;
  error?: string;
}

// Yahoo Ads report data type definitions (for future use)
export interface YahooAdsMetrics {
  date: string;
  impressions: number;
  clicks: number;
  cost: number;
  conversions: number;
  conversionValue: number;
}
