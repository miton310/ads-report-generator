import { NextRequest, NextResponse } from 'next/server';
import {
  generateMonthlyReport,
  generateExcelReportData,
  generateDailyReport,
  generateDemographicReport,
  generateSearchQueryReport,
  generateAdGroupReport,
  generateYahooReports,
} from '@/services/reportService';
import { generateExcelReport } from '@/lib/excelGenerator';
import { ReportRequest, ReportResponse } from '@/types';

// レポートデータの取得
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get('customerId');
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    if (!customerId || !year || !month) {
      return NextResponse.json(
        {
          success: false,
          error: 'customerId, year, month are required',
        } as ReportResponse,
        { status: 400 }
      );
    }

    const yearNum = parseInt(year);
    const monthNum = parseInt(month);

    if (isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid year or month',
        } as ReportResponse,
        { status: 400 }
      );
    }

    const report = await generateMonthlyReport(customerId, yearNum, monthNum);

    return NextResponse.json({
      success: true,
      data: report,
    } as ReportResponse);
  } catch (error) {
    console.error('Error generating report:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      } as ReportResponse,
      { status: 500 }
    );
  }
}

// Excelレポートのダウンロード
export async function POST(request: NextRequest) {
  try {
    const body: ReportRequest = await request.json();
    const { customerId, year, month } = body;

    if (!customerId || !year || !month) {
      return NextResponse.json(
        {
          success: false,
          error: 'customerId, year, month are required',
        } as ReportResponse,
        { status: 400 }
      );
    }

    if (month < 1 || month > 12) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid month',
        } as ReportResponse,
        { status: 400 }
      );
    }

    // 画面・まとめて PDF と同じ内容をすべて入れる（取得結果はキャッシュされる）
    // Yahoo 未設定のクライアントは yahoo = null（Google のシートのみ）
    const [report, daily, demographic, searchQuery, adGroup, yahoo] = await Promise.all([
      generateExcelReportData(customerId, year, month),
      generateDailyReport(customerId, year, month),
      generateDemographicReport(customerId, year, month),
      generateSearchQueryReport(customerId, year, month),
      generateAdGroupReport(customerId, year, month),
      generateYahooReports(customerId, year, month),
    ]);
    const excelBuffer = await generateExcelReport(report, { daily, demographic, searchQuery, adGroup }, yahoo);

    const fileName = `google_ads_report_${year}_${String(month).padStart(2, '0')}_${customerId}.xlsx`;

    return new NextResponse(new Uint8Array(excelBuffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    console.error('Error generating Excel report:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      } as ReportResponse,
      { status: 500 }
    );
  }
}
