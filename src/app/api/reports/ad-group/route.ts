import { NextRequest, NextResponse } from 'next/server';
import { generateAdGroupReport } from '@/services/reportService';
import { AdGroupReportResponse } from '@/types';

/**
 * GET /api/reports/ad-group
 * 広告グループ別レポートの取得
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get('customerId');
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    // Validate required parameters
    if (!customerId) {
      const errorResponse: AdGroupReportResponse = {
        success: false,
        error: 'Customer ID is required',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    if (!year || !month) {
      const errorResponse: AdGroupReportResponse = {
        success: false,
        error: 'Year and month are required',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const yearNum = parseInt(year, 10);
    const monthNum = parseInt(month, 10);

    if (isNaN(yearNum) || isNaN(monthNum)) {
      const errorResponse: AdGroupReportResponse = {
        success: false,
        error: 'Invalid year or month format',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    if (monthNum < 1 || monthNum > 12) {
      const errorResponse: AdGroupReportResponse = {
        success: false,
        error: 'Month must be between 1 and 12',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Generate ad group report
    const report = await generateAdGroupReport(customerId, yearNum, monthNum);

    // Return success response
    const response: AdGroupReportResponse = {
      success: true,
      data: report,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error generating ad group report:', error);

    const errorResponse: AdGroupReportResponse = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };

    return NextResponse.json(errorResponse, { status: 500 });
  }
}
