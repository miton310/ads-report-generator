import { NextResponse } from 'next/server';
import { isAuthEnabled } from '@/lib/auth';

// ログインを使っているか（ログアウトボタンの表示用）。未ログインなら src/proxy.ts が 401 を返す
export async function GET() {
  return NextResponse.json({ success: true, data: { authEnabled: isAuthEnabled() } });
}
