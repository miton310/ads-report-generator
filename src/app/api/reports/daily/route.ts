import { NextRequest, NextResponse } from 'next/server';
import { generateDailyReport } from '@/services/reportService';
import { DailyReportResponse } from '@/types';

// Get daily report data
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
        } as DailyReportResponse,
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
        } as DailyReportResponse,
        { status: 400 }
      );
    }

    const report = await generateDailyReport(customerId, yearNum, monthNum);

    return NextResponse.json({
      success: true,
      data: report,
    } as DailyReportResponse);
  } catch (error) {
    console.error('Error generating daily report:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      } as DailyReportResponse,
      { status: 500 }
    );
  }
}
