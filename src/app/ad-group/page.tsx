'use client';

import { useState } from 'react';
import ClientSelector from '@/components/ClientSelector';
import AdGroupView from '@/components/reports/AdGroupView';
import MediaHeading from '@/components/reports/MediaHeading';
import YahooSection from '@/components/reports/YahooSection';
import { useYahooReports } from '@/components/reports/useYahooReports';
import Link from 'next/link';
import { AdGroupReport } from '@/types';

export default function AdGroupPage() {
  const [customerId, setCustomerId] = useState('');
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1);
  const [year, setYear] = useState(lastMonth.getFullYear());
  const [month, setMonth] = useState(lastMonth.getMonth() + 1);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AdGroupReport | null>(null);
  const { yahoo, loadYahoo } = useYahooReports();
  const [error, setError] = useState<string | null>(null);

  const handleGenerateReport = async () => {
    loadYahoo(customerId, year, month);
    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const response = await fetch(
        `/api/reports/ad-group?customerId=${customerId}&year=${year}&month=${month}`
      );
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'レポートの生成に失敗しました');
      }

      setReport(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '不明なエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };





  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-3xl font-bold text-gray-900">広告グループ別レポート</h1>
            <div className="flex gap-4">
              <Link
                href="/"
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                ホーム
              </Link>
              <Link
                href="/daily"
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
              >
                日別レポート
              </Link>
              <Link
                href="/demographics"
                className="px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700"
              >
                デモグラフィック
              </Link>
              <Link
                href="/search-query"
                className="px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700"
              >
                検索クエリ
              </Link>
            </div>
          </div>
          <p className="text-gray-600">
            広告グループ別のパフォーマンスデータを表示します（広告費降順）
          </p>
        </div>

        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <ClientSelector value={customerId} onChange={setCustomerId} />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                年
              </label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                月
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={month}
                onChange={(e) => setMonth(parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
          </div>
          <button
            onClick={handleGenerateReport}
            disabled={loading || !customerId}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {loading ? 'レポート生成中...' : 'レポート生成'}
          </button>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-8">
            {error}
          </div>
        )}

        <div className="space-y-8">
          {report && (
            <div className="space-y-6">
              {(yahoo.data || yahoo.loading || yahoo.error) && <MediaHeading title="Google 広告" />}
              <AdGroupView report={report} />
            </div>
          )}
          <YahooSection state={yahoo} part="ad-group" />
        </div>
      </div>
    </div>
  );
}
