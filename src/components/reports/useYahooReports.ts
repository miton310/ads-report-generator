'use client';

import { useCallback, useState } from 'react';
import { YahooReports } from '@/types';

export interface YahooState {
  loading: boolean;
  data: YahooReports | null; // null = 未取得 or このクライアントは Yahoo 未設定
  error: string | null;
}

const INITIAL: YahooState = { loading: false, data: null, error: null };

export async function fetchYahooReports(customerId: string, year: number, month: number): Promise<YahooState> {
  try {
    const res = await fetch(`/api/reports/yahoo?customerId=${customerId}&year=${year}&month=${month}`);
    const json = await res.json();
    if (!json.success) throw new Error(json.error || 'Yahoo!広告の取得に失敗しました');
    return { loading: false, data: json.data ?? null, error: null };
  } catch (err) {
    return { loading: false, data: null, error: err instanceof Error ? err.message : 'Yahoo!広告の取得に失敗しました' };
  }
}

// Yahoo!広告のレポートを Google とは別に取得する（失敗しても Google の表示は止めない）
export function useYahooReports() {
  const [state, setState] = useState<YahooState>(INITIAL);
  const load = useCallback((customerId: string, year: number, month: number) => {
    setState({ ...INITIAL, loading: true });
    fetchYahooReports(customerId, year, month).then(setState);
  }, []);
  return { yahoo: state, loadYahoo: load };
}
