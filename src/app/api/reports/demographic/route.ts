import { NextRequest, NextResponse } from 'next/server';
import { generateDemographicReport } from '@/services/reportService';
import { DemographicReportResponse } from '@/types';

/**
 * GET /api/reports/demographic
 * デモグラフィックレポートの取得
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get('customerId');
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    // Validate required parameters
    if (!customerId) {
      const errorResponse: DemographicReportResponse = {
        success: false,
        error: 'Customer ID is required',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    if (!year || !month) {
      const errorResponse: DemographicReportResponse = {
        success: false,
        error: 'Year and month are required',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const yearNum = parseInt(year, 10);
    const monthNum = parseInt(month, 10);

    if (isNaN(yearNum) || isNaN(monthNum)) {
      const errorResponse: DemographicReportResponse = {
        success: false,
        error: 'Invalid year or month format',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    if (monthNum < 1 || monthNum > 12) {
      const errorResponse: DemographicReportResponse = {
        success: false,
        error: 'Month must be between 1 and 12',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Generate demographic report
    const report = await generateDemographicReport(customerId, yearNum, monthNum);

    // Return success response
    const response: DemographicReportResponse = {
      success: true,
      data: report,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error generating demographic report:', error);

    const errorResponse: DemographicReportResponse = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };

    return NextResponse.json(errorResponse, { status: 500 });
  }
}
