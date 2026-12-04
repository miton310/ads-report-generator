'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MonthlyReport } from '@/types';

export default function Home() {
  const [customerId, setCustomerId] = useState('');

  // Default to last month
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1);
  const [year, setYear] = useState(lastMonth.getFullYear());
  const [month, setMonth] = useState(lastMonth.getMonth() + 1);

  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<MonthlyReport | null>(null);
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
    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const response = await fetch(
        `/api/reports?customerId=${customerId}&year=${year}&month=${month}`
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

  const handleDownloadExcel = async () => {
    setLoading(true);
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
      setLoading(false);
    }
  };

  const formatNumber = (num: number) => {
    return num.toLocaleString('ja-JP');
  };

  const formatCurrency = (num: number) => {
    return `¥${Math.round(num).toLocaleString('ja-JP')}`;
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-4xl font-bold text-gray-900">Google 広告月次レポート（6209689093）</h1>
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
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                顧客ID
              </label>
              <input
                type="text"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                placeholder="6209689093"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>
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
              disabled={loading || !customerId}
              className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? 'ダウンロード中...' : 'Excelダウンロード'}
            </button>
          </div>
        </div>

        {/* エラー表示 */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-8">
            {error}
          </div>
        )}

        {/* レポート表示 */}
        {report && (
          <div className="space-y-6">
            {/* サマリー */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                全体サマリー - {report.year}年{report.month}月
              </h2>
              {report.customerName && (
                <p className="text-gray-600 mb-4">顧客: {report.customerName}</p>
              )}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-blue-50 p-4 rounded">
                  <p className="text-sm text-gray-600">表示回数</p>
                  <p className="text-2xl font-bold text-blue-600">
                    {formatNumber(report.summary.impressions)}
                  </p>
                </div>
                <div className="bg-green-50 p-4 rounded">
                  <p className="text-sm text-gray-600">クリック数</p>
                  <p className="text-2xl font-bold text-green-600">
                    {formatNumber(report.summary.clicks)}
                  </p>
                </div>
                <div className="bg-red-50 p-4 rounded">
                  <p className="text-sm text-gray-600">コスト</p>
                  <p className="text-2xl font-bold text-red-600">
                    {formatCurrency(report.summary.cost)}
                  </p>
                </div>
                <div className="bg-purple-50 p-4 rounded">
                  <p className="text-sm text-gray-600">コンバージョン数</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {report.summary.conversions.toFixed(2)}
                  </p>
                </div>
                <div className="bg-yellow-50 p-4 rounded">
                  <p className="text-sm text-gray-600">CTR</p>
                  <p className="text-2xl font-bold text-yellow-600">
                    {report.summary.ctr.toFixed(2)}%
                  </p>
                </div>
                <div className="bg-indigo-50 p-4 rounded">
                  <p className="text-sm text-gray-600">CPC</p>
                  <p className="text-2xl font-bold text-indigo-600">
                    {formatCurrency(report.summary.cpc)}
                  </p>
                </div>
                <div className="bg-pink-50 p-4 rounded">
                  <p className="text-sm text-gray-600">CPA</p>
                  <p className="text-2xl font-bold text-pink-600">
                    {formatCurrency(report.summary.cpa)}
                  </p>
                </div>
                <div className="bg-teal-50 p-4 rounded">
                  <p className="text-sm text-gray-600">ROAS</p>
                  <p className="text-2xl font-bold text-teal-600">
                    {report.summary.roas.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>

            {/* キャンペーン詳細 */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">キャンペーン別詳細</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                    <tr>
                      <th className="px-4 py-3">キャンペーン名</th>
                      <th className="px-4 py-3 text-right">表示回数</th>
                      <th className="px-4 py-3 text-right">クリック数</th>
                      <th className="px-4 py-3 text-right">コスト</th>
                      <th className="px-4 py-3 text-right">CV数</th>
                      <th className="px-4 py-3 text-right">CTR</th>
                      <th className="px-4 py-3 text-right">CPC</th>
                      <th className="px-4 py-3 text-right">CPA</th>
                      <th className="px-4 py-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.campaigns.map((campaign) => (
                      <tr key={campaign.campaignId} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {campaign.campaignName}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(campaign.impressions)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(campaign.clicks)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(campaign.cost)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {campaign.conversions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {campaign.ctr.toFixed(2)}%
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(campaign.cpc)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(campaign.cpa)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {campaign.roas.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
