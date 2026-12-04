import { NextRequest, NextResponse } from 'next/server';
import { generateSearchQueryReport } from '@/services/reportService';
import { SearchQueryReportResponse } from '@/types';
import { errorMessage } from '@/lib/errorMessage';

/**
 * GET /api/reports/search-query
 * 検索クエリレポートの取得
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get('customerId');
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    // Validate required parameters
    if (!customerId) {
      const errorResponse: SearchQueryReportResponse = {
        success: false,
        error: 'クライアント（customerId）を指定してください',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    if (!year || !month) {
      const errorResponse: SearchQueryReportResponse = {
        success: false,
        error: '年・月を指定してください',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const yearNum = parseInt(year, 10);
    const monthNum = parseInt(month, 10);

    if (isNaN(yearNum) || isNaN(monthNum)) {
      const errorResponse: SearchQueryReportResponse = {
        success: false,
        error: '年・月の指定が正しくありません',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    if (monthNum < 1 || monthNum > 12) {
      const errorResponse: SearchQueryReportResponse = {
        success: false,
        error: '月は 1〜12 で指定してください',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Generate search query report
    const report = await generateSearchQueryReport(customerId, yearNum, monthNum);

    // Return success response
    const response: SearchQueryReportResponse = {
      success: true,
      data: report,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error generating search query report:', error);

    const errorResponse: SearchQueryReportResponse = {
      success: false,
      error: errorMessage(error),
    };

    return NextResponse.json(errorResponse, { status: 500 });
  }
}
