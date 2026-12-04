import { NextRequest, NextResponse } from 'next/server';
import { generateYahooReports } from '@/services/reportService';
import { YahooReportsResponse } from '@/types';

// Yahoo!広告（検索広告）の全レポート。Yahoo 未設定のクライアントは data: null
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get('customerId');
    const yearNum = parseInt(searchParams.get('year') ?? '');
    const monthNum = parseInt(searchParams.get('month') ?? '');

    if (!customerId || isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      return NextResponse.json(
        { success: false, error: 'customerId, year, month are required' } as YahooReportsResponse,
        { status: 400 }
      );
    }

    const data = await generateYahooReports(customerId, yearNum, monthNum);
    return NextResponse.json({ success: true, data } as YahooReportsResponse);
  } catch (error) {
    console.error('Error generating yahoo reports:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      } as YahooReportsResponse,
      { status: 500 }
    );
  }
}
