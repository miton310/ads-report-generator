import { getMonthlyReport, getCustomerInfo, getDailyReport } from '@/lib/googleAdsClient';
import { getDemographicReport } from '@/lib/demographicClient';
import { getSearchQueryReport } from '@/lib/searchQueryClient';
import { getAdGroupReport } from '@/lib/adGroupClient';
import { getExcelReportData } from '@/lib/excelReportClient';
import { MonthlyReport, DailyReport, DemographicReport, SearchQueryReport, AdGroupReport, ExcelReportData, YahooReports } from '@/types';
import { getYahooReports } from '@/lib/yahooReportClient';
import { isYahooConfigured } from '@/lib/yahooAdsClient';
import { cacheTtlFor, getCacheFilePath, readCache, writeCache } from '@/lib/cache';
import { findClient, requireClient } from '@/lib/clientConfig';

// 登録済みクライアントか確認してからキャッシュのパスを返す
// （未登録 ID で古いキャッシュを返したり、任意のファイル名を作ったりしないため）
async function cachePath(type: string, customerId: string, year: number, month: number) {
  const client = await requireClient(customerId);
  return getCacheFilePath(type, client.customerId, year, month);
}

/**
 * Google Ads monthly report generation
 */
export async function generateMonthlyReport(
  customerId: string,
  year: number,
  month: number
): Promise<MonthlyReport> {
  try {
    // キャッシュファイルのパスを取得
    const cacheFilePath = await cachePath('monthly', customerId, year, month);

    // キャッシュがあれば返す
    const cachedReport = readCache<MonthlyReport>(cacheFilePath, cacheTtlFor(year, month));
    if (cachedReport) {
      console.log('Cache hit: monthly report');
      return cachedReport;
    }

    console.log('Cache miss: fetching from Google Ads API');

    // Get customer info
    const customerInfo = await getCustomerInfo(customerId);

    // Get monthly report data
    const { campaigns, summary } = await getMonthlyReport(customerId, year, month);

    // Create report data
    const report: MonthlyReport = {
      year,
      month,
      customerId,
      customerName: customerInfo.name,
      campaigns,
      summary,
      generatedAt: new Date().toISOString(),
    };

    // キャッシュに保存
    writeCache(cacheFilePath, report);

    return report;
  } catch (error) {
    console.error('Error generating monthly report:', error);
    throw new Error(
      `Failed to generate monthly report: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Generate monthly reports for multiple customer IDs
 */
export async function generateMultipleReports(
  customerIds: string[],
  year: number,
  month: number
): Promise<MonthlyReport[]> {
  const reports: MonthlyReport[] = [];

  for (const customerId of customerIds) {
    try {
      const report = await generateMonthlyReport(customerId, year, month);
      reports.push(report);
    } catch (error) {
      console.error(`Error generating report for customer ${customerId}:`, error);
      // Continue with other customer reports even if an error occurs
    }
  }

  return reports;
}

/**
 * Generate daily report
 */
export async function generateDailyReport(
  customerId: string,
  year: number,
  month: number
): Promise<DailyReport> {
  try {
    // キャッシュファイルのパスを取得
    const cacheFilePath = await cachePath('daily', customerId, year, month);

    // キャッシュがあれば返す
    const cachedReport = readCache<DailyReport>(cacheFilePath, cacheTtlFor(year, month));
    if (cachedReport) {
      console.log('Cache hit: daily report');
      return cachedReport;
    }

    console.log('Cache miss: fetching from Google Ads API');

    // Get customer info
    const customerInfo = await getCustomerInfo(customerId);

    // Get daily report data
    const { dailyData, dayOfWeekData, hourOfDayData, deviceData, summary } = await getDailyReport(customerId, year, month);

    // Create report data
    const report: DailyReport = {
      year,
      month,
      customerId,
      customerName: customerInfo.name,
      dailyData,
      dayOfWeekData,
      hourOfDayData,
      deviceData,
      summary,
      generatedAt: new Date().toISOString(),
    };

    // キャッシュに保存
    writeCache(cacheFilePath, report);

    return report;
  } catch (error) {
    console.error('Error generating daily report:', error);
    throw new Error(
      `Failed to generate daily report: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * デモグラフィックレポート生成
 */
export async function generateDemographicReport(
  customerId: string,
  year: number,
  month: number
): Promise<DemographicReport> {
  try {
    // キャッシュファイルのパスを取得
    const cacheFilePath = await cachePath('demographic', customerId, year, month);

    // キャッシュがあれば返す
    const cachedReport = readCache<DemographicReport>(cacheFilePath, cacheTtlFor(year, month));
    if (cachedReport) {
      console.log('Cache hit: demographic report');
      return cachedReport;
    }

    console.log('Cache miss: fetching from Google Ads API');

    // Get customer info
    const customerInfo = await getCustomerInfo(customerId);

    // Get demographic report data
    const { genderData, locationData, ageData } = await getDemographicReport(customerId, year, month);

    // Create report data
    const report: DemographicReport = {
      year,
      month,
      customerId,
      customerName: customerInfo.name,
      genderData,
      locationData,
      ageData,
      generatedAt: new Date().toISOString(),
    };

    // キャッシュに保存
    writeCache(cacheFilePath, report);

    return report;
  } catch (error) {
    console.error('Error generating demographic report:', error);
    throw new Error(
      `Failed to generate demographic report: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * 検索クエリレポート生成
 */
export async function generateSearchQueryReport(
  customerId: string,
  year: number,
  month: number
): Promise<SearchQueryReport> {
  try {
    // キャッシュファイルのパスを取得
    const cacheFilePath = await cachePath('search-query', customerId, year, month);

    // キャッシュがあれば返す
    const cachedReport = readCache<SearchQueryReport>(cacheFilePath, cacheTtlFor(year, month));
    if (cachedReport) {
      console.log('Cache hit: search query report');
      return cachedReport;
    }

    console.log('Cache miss: fetching from Google Ads API');

    // Get customer info
    const customerInfo = await getCustomerInfo(customerId);

    // Get search query report data
    const searchQueries = await getSearchQueryReport(customerId, year, month);

    // Create report data
    const report: SearchQueryReport = {
      year,
      month,
      customerId,
      customerName: customerInfo.name,
      searchQueries,
      generatedAt: new Date().toISOString(),
    };

    // キャッシュに保存
    writeCache(cacheFilePath, report);

    return report;
  } catch (error) {
    console.error('Error generating search query report:', error);
    throw new Error(
      `Failed to generate search query report: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * 広告グループ別レポート生成
 */
export async function generateAdGroupReport(
  customerId: string,
  year: number,
  month: number
): Promise<AdGroupReport> {
  try {
    // キャッシュファイルのパスを取得
    const cacheFilePath = await cachePath('ad-group', customerId, year, month);

    // キャッシュがあれば返す
    const cachedReport = readCache<AdGroupReport>(cacheFilePath, cacheTtlFor(year, month));
    if (cachedReport) {
      console.log('Cache hit: ad group report');
      return cachedReport;
    }

    console.log('Cache miss: fetching from Google Ads API');

    // Get customer info
    const customerInfo = await getCustomerInfo(customerId);

    // Get ad group report data
    const adGroups = await getAdGroupReport(customerId, year, month);

    // Create report data
    const report: AdGroupReport = {
      year,
      month,
      customerId,
      customerName: customerInfo.name,
      adGroups,
      generatedAt: new Date().toISOString(),
    };

    // キャッシュに保存
    writeCache(cacheFilePath, report);

    return report;
  } catch (error) {
    console.error('Error generating ad group report:', error);
    throw new Error(
      `Failed to generate ad group report: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Excel レポート（月別要約・デバイス別・キャンペーン要約）用データ生成
 */
export async function generateExcelReportData(
  customerId: string,
  year: number,
  month: number
): Promise<ExcelReportData> {
  const cacheFilePath = await cachePath('excel', customerId, year, month);
  const cached = readCache<ExcelReportData>(cacheFilePath, cacheTtlFor(year, month));
  if (cached) {
    console.log('Cache hit: excel report');
    return cached;
  }

  console.log('Cache miss: fetching from Google Ads API');
  try {
    const [customerInfo, data] = await Promise.all([
      getCustomerInfo(customerId),
      getExcelReportData(customerId, year, month),
    ]);

    const report: ExcelReportData = {
      ...data,
      customerName: customerInfo.name,
      generatedAt: new Date().toISOString(),
    };

    writeCache(cacheFilePath, report);
    return report;
  } catch (error) {
    console.error('Error generating excel report data:', error);
    throw new Error(
      `Failed to generate excel report data: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Yahoo!広告（検索広告）の全レポート。
 * data/clients.json に yahooAccountId がない、または .env.local に Yahoo の認証情報がなければ null
 */
export async function generateYahooReports(
  customerId: string,
  year: number,
  month: number
): Promise<YahooReports | null> {
  const client = await findClient(customerId);
  if (!client?.yahooAccountId || !isYahooConfigured()) return null;

  const cacheFilePath = await cachePath('yahoo', customerId, year, month);
  const cached = readCache<YahooReports>(cacheFilePath, cacheTtlFor(year, month));
  if (cached) {
    console.log('Cache hit: yahoo reports');
    return cached;
  }

  console.log('Cache miss: fetching from Yahoo!広告 API');
  try {
    const data = await getYahooReports(client.customerId, client.yahooAccountId, client.yahooBaseAccountId, year, month);
    const report: YahooReports = { ...data, generatedAt: new Date().toISOString() };
    writeCache(cacheFilePath, report);
    return report;
  } catch (error) {
    console.error('Error generating yahoo reports:', error);
    throw new Error(`Failed to generate yahoo reports: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}
