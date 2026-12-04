import { NextRequest, NextResponse } from 'next/server';
import { generateExcelReportData } from '@/services/reportService';
import { ExcelReportData } from '@/types';

interface OverviewResponse {
  success: boolean;
  data?: ExcelReportData;
  error?: string;
}

// Excel と同じデータ（過去12ヶ月・デバイス別・キャンペーン上位10件）を JSON で返す
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const customerId = searchParams.get('customerId');
    const yearNum = parseInt(searchParams.get('year') ?? '');
    const monthNum = parseInt(searchParams.get('month') ?? '');

    if (!customerId || isNaN(yearNum) || isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
      return NextResponse.json(
        { success: false, error: 'customerId, year, month are required' } as OverviewResponse,
        { status: 400 }
      );
    }

    const data = await generateExcelReportData(customerId, yearNum, monthNum);
    return NextResponse.json({ success: true, data } as OverviewResponse);
  } catch (error) {
    console.error('Error generating overview report:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error occurred',
      } as OverviewResponse,
      { status: 500 }
    );
  }
}
