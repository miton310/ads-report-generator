'use client';

import { useState } from 'react';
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

  const formatNumber = (num: number) => {
    return num.toLocaleString('ja-JP');
  };

  const formatCurrency = (num: number) => {
    return `¥${Math.round(num).toLocaleString('ja-JP')}`;
  };

  const formatPercent = (num: number) => {
    return `${num.toFixed(2)}%`;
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
        {report && (
          <div className="space-y-6">
            {/* Daily Data Table */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">日別詳細</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-100 sticky top-0">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Impressions</th>
                      <th className="px-4 py-3 text-right">Clicks</th>
                      <th className="px-4 py-3 text-right">CTR</th>
                      <th className="px-4 py-3 text-right">CPC</th>
                      <th className="px-4 py-3 text-right">Cost</th>
                      <th className="px-4 py-3 text-right">Avg Pos</th>
                      <th className="px-4 py-3 text-right">Conv</th>
                      <th className="px-4 py-3 text-right">Conv Rate</th>
                      <th className="px-4 py-3 text-right">CPA</th>
                      <th className="px-4 py-3 text-right">AOV</th>
                      <th className="px-4 py-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.dailyData.map((daily) => (
                      <tr key={daily.date} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {daily.date}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(daily.impressions)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(daily.clicks)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(daily.ctr)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(daily.cpc)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(daily.cost)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {daily.averagePosition > 0 ? daily.averagePosition.toFixed(2) : '-'}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {daily.conversions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(daily.conversionRate)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(daily.cpa)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(daily.averageOrderValue)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {daily.roas.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Day of Week Data */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">曜日別分析</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                    <tr>
                      <th className="px-4 py-3">Day of Week</th>
                      <th className="px-4 py-3 text-right">Impressions</th>
                      <th className="px-4 py-3 text-right">Clicks</th>
                      <th className="px-4 py-3 text-right">CTR</th>
                      <th className="px-4 py-3 text-right">CPC</th>
                      <th className="px-4 py-3 text-right">Cost</th>
                      <th className="px-4 py-3 text-right">Conv</th>
                      <th className="px-4 py-3 text-right">Conv Rate</th>
                      <th className="px-4 py-3 text-right">CPA</th>
                      <th className="px-4 py-3 text-right">AOV</th>
                      <th className="px-4 py-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.dayOfWeekData.map((dow) => (
                      <tr key={dow.dayOfWeek} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {dow.dayOfWeek}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(dow.impressions)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(dow.clicks)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(dow.ctr)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(dow.cpc)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(dow.cost)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {dow.conversions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(dow.conversionRate)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(dow.cpa)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(dow.averageOrderValue)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {dow.roas.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Hour of Day Data */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">時間別詳細</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                    <tr>
                      <th className="px-4 py-3">Hour</th>
                      <th className="px-4 py-3 text-right">Impressions</th>
                      <th className="px-4 py-3 text-right">Clicks</th>
                      <th className="px-4 py-3 text-right">CTR</th>
                      <th className="px-4 py-3 text-right">CPC</th>
                      <th className="px-4 py-3 text-right">Cost</th>
                      <th className="px-4 py-3 text-right">Conv</th>
                      <th className="px-4 py-3 text-right">Conv Rate</th>
                      <th className="px-4 py-3 text-right">CPA</th>
                      <th className="px-4 py-3 text-right">AOV</th>
                      <th className="px-4 py-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.hourOfDayData.filter(h => h.impressions > 0).map((hour) => (
                      <tr key={hour.hour} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {hour.hour}:00
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(hour.impressions)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(hour.clicks)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(hour.ctr)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(hour.cpc)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(hour.cost)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {hour.conversions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(hour.conversionRate)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(hour.cpa)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(hour.averageOrderValue)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {hour.roas.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Device Data */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">デバイス別分析</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                    <tr>
                      <th className="px-4 py-3">Device</th>
                      <th className="px-4 py-3 text-right">Impressions</th>
                      <th className="px-4 py-3 text-right">Clicks</th>
                      <th className="px-4 py-3 text-right">CTR</th>
                      <th className="px-4 py-3 text-right">CPC</th>
                      <th className="px-4 py-3 text-right">Cost</th>
                      <th className="px-4 py-3 text-right">Conv</th>
                      <th className="px-4 py-3 text-right">Conv Rate</th>
                      <th className="px-4 py-3 text-right">CPA</th>
                      <th className="px-4 py-3 text-right">AOV</th>
                      <th className="px-4 py-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.deviceData.map((device) => (
                      <tr key={device.device} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {device.device}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(device.impressions)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(device.clicks)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(device.ctr)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(device.cpc)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(device.cost)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {device.conversions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(device.conversionRate)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(device.cpa)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(device.averageOrderValue)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {device.roas.toFixed(2)}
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
