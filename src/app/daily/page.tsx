'use client';

import { useState } from 'react';
import ClientSelector from '@/components/ClientSelector';
import DailyView from '@/components/reports/DailyView';
import MediaHeading from '@/components/reports/MediaHeading';
import YahooSection from '@/components/reports/YahooSection';
import { useYahooReports } from '@/components/reports/useYahooReports';
import Link from 'next/link';
import { DailyReport } from '@/types';

export default function DailyReportPage() {
  const [customerId, setCustomerId] = useState('');

  // Default to last month
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1);
  const [year, setYear] = useState(lastMonth.getFullYear());
  const [month, setMonth] = useState(lastMonth.getMonth() + 1);

  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<DailyReport | null>(null);
  const { yahoo, loadYahoo } = useYahooReports();
  const [error, setError] = useState<string | null>(null);

  // Get available months (current month and earlier)
  const getAvailableMonths = () => {
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;

    if (year < currentYear) {
      return Array.from({ length: 12 }, (_, i) => i + 1);
    } else if (year === currentYear) {
      return Array.from({ length: currentMonth }, (_, i) => i + 1);
    }
    return [];
  };

  const handleGenerateReport = async () => {
    loadYahoo(customerId, year, month);
    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const response = await fetch(
        `/api/reports/daily?customerId=${customerId}&year=${year}&month=${month}`
      );
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to generate report');
      }

      setReport(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
    } finally {
      setLoading(false);
    }
  };





  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-4xl font-bold text-gray-900">日別レポート</h1>
          <div className="flex gap-4">
            <Link
              href="/"
              className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
            >
              月別レポート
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

        {/* Input Form */}
        <div className="bg-white shadow-md rounded-lg p-6 mb-8">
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
              <select
                value={month}
                onChange={(e) => setMonth(parseInt(e.target.value))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              >
                {getAvailableMonths().map((m) => (
                  <option key={m} value={m}>
                    {m}月
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            onClick={handleGenerateReport}
            disabled={loading || !customerId}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {loading ? 'レポート生成中...' : 'レポート生成'}
          </button>
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-8">
            {error}
          </div>
        )}

        {/* Report Display */}
        <div className="space-y-8">
          {report && (
            <div className="space-y-6">
              {(yahoo.data || yahoo.loading || yahoo.error) && <MediaHeading title="Google 広告" />}
              <DailyView report={report} />
            </div>
          )}
          <YahooSection state={yahoo} part="daily" />
        </div>
      </div>
    </div>
  );
}
