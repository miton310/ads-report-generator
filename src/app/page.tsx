'use client';

import { useState } from 'react';
import ClientSelector from '@/components/ClientSelector';
import MonthlyView from '@/components/reports/MonthlyView';
import { comparisonOf } from '@/services/comparison';
import Link from 'next/link';
import OverviewView from '@/components/reports/OverviewView';
import { ExcelReportData, MonthlyReport } from '@/types';
import CombinedView from '@/components/reports/CombinedView';
import MediaHeading from '@/components/reports/MediaHeading';
import YahooSection from '@/components/reports/YahooSection';
import { useYahooReports } from '@/components/reports/useYahooReports';
import { combineOverview } from '@/services/combine';

export default function Home() {
  const [customerId, setCustomerId] = useState('');

  // Default to last month
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1);
  const [year, setYear] = useState(lastMonth.getFullYear());
  const [month, setMonth] = useState(lastMonth.getMonth() + 1);

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [overview, setOverview] = useState<ExcelReportData | null>(null);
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
    setOverview(null);

    try {
      const query = `customerId=${customerId}&year=${year}&month=${month}`;
      const [monthly, trend] = await Promise.all(
        [`/api/reports?${query}`, `/api/reports/overview?${query}`].map((url) =>
          fetch(url).then((res) => res.json())
        )
      );

      for (const data of [monthly, trend]) {
        if (!data.success) {
          throw new Error(data.error || 'レポートの生成に失敗しました');
        }
      }

      setReport(monthly.data);
      setOverview(trend.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '不明なエラーが発生しました');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadExcel = async () => {
    setDownloading(true);
    setError(null);

    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customerId,
          year,
          month,
        }),
      });

      if (!response.ok) {
        throw new Error('Excelのダウンロードに失敗しました');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `google_ads_report_${year}_${String(month).padStart(2, '0')}_${customerId}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : '不明なエラーが発生しました');
    } finally {
      setDownloading(false);
    }
  };



  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-4xl font-bold text-gray-900">Google 広告月次レポート</h1>
          <div className="flex gap-4">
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
            <Link
              href="/ad-group"
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
            >
              広告グループ別
            </Link>
          </div>
        </div>

        {/* 入力フォーム */}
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

          <div className="flex gap-4">
            <button
              onClick={handleGenerateReport}
              disabled={loading || !customerId}
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? 'レポート生成中...' : 'レポート生成'}
            </button>
            <button
              onClick={handleDownloadExcel}
              disabled={downloading || !customerId}
              className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {downloading ? 'ダウンロード中...' : 'Excelダウンロード'}
            </button>
            <Link
              href={`/report?customerId=${customerId}&year=${year}&month=${month}`}
              target="_blank"
              aria-disabled={!customerId}
              className={`px-6 py-2 rounded-md text-white ${
                customerId ? 'bg-gray-800 hover:bg-gray-900' : 'bg-gray-400 pointer-events-none'
              }`}
            >
              まとめてPDF（全レポート）
            </Link>
          </div>
        </div>

        {/* エラー表示 */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-8">
            {error}
          </div>
        )}

        {/* レポート表示 */}
        <div className="space-y-8">
          {/* 媒体合計（Yahoo がある場合のみ） */}
          {overview && yahoo.data && (
            <div className="space-y-6">
              <MediaHeading title="媒体合計（Google ＋ Yahoo!）" />
              <CombinedView data={combineOverview(overview, yahoo.data.overview)} />
            </div>
          )}
          {report && overview && (
            <div className="space-y-6">
              {(yahoo.data || yahoo.loading || yahoo.error) && <MediaHeading title="Google 広告" />}
              <MonthlyView report={report} comparison={comparisonOf(overview)} />
              <OverviewView data={overview} />
            </div>
          )}
          <YahooSection state={yahoo} part="monthly" />
        </div>
      </div>
    </div>
  );
}
