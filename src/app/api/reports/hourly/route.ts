import { NextRequest, NextResponse } from 'next/server';
import { getHourlyReport } from '@/services/hourlyReportService';
import { HourlyReportResponse } from '@/types';

/**
 * GET /api/reports/hourly
 * Get hourly report for past 30 days
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get('customerId');

    // Validate required parameters
    if (!customerId) {
      const errorResponse: HourlyReportResponse = {
        success: false,
        error: 'Customer ID is required',
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Generate hourly report
    const hourlyData = await getHourlyReport(customerId);

    // Return success response
    const response: HourlyReportResponse = {
      success: true,
      data: hourlyData,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error generating hourly report:', error);

    const errorResponse: HourlyReportResponse = {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };

    return NextResponse.json(errorResponse, { status: 500 });
  }
}
