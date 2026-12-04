import { NextResponse } from 'next/server';
import { getClients } from '@/lib/clientConfig';

// レポート対象クライアント一覧（プルダウン用）
export async function GET() {
  try {
    const clients = await getClients();
    return NextResponse.json({
      success: true,
      data: clients.map(({ customerId, name }) => ({ customerId, name })),
    });
  } catch (error) {
    console.error('Error loading clients:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to load clients' },
      { status: 500 }
    );
  }
}
