'use client';

import { useState } from 'react';
import Link from 'next/link';
import { DemographicReport } from '@/types';

export default function DemographicsPage() {
  const [customerId, setCustomerId] = useState('');

  // 前月をデフォルトに設定
  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1);
  const [year, setYear] = useState(lastMonth.getFullYear());
  const [month, setMonth] = useState(lastMonth.getMonth() + 1);

  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<DemographicReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 過去の月のみ表示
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
        `/api/reports/demographic?customerId=${customerId}&year=${year}&month=${month}`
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

  // 性別×デバイスの日本語表示
  const getGenderLabel = (genderDevice: string) => {
    const labelMap: { [key: string]: string } = {
      'Male_desktop': '男性 (デスクトップ)',
      'Male_mobile': '男性 (モバイル)',
      'Male_tablet': '男性 (タブレット)',
      'Female_desktop': '女性 (デスクトップ)',
      'Female_mobile': '女性 (モバイル)',
      'Female_tablet': '女性 (タブレット)',
      'Undetermined_desktop': '不明 (デスクトップ)',
      'Undetermined_mobile': '不明 (モバイル)',
      'Undetermined_tablet': '不明 (タブレット)',
      'Unknown_desktop': '未設定 (デスクトップ)',
      'Unknown_mobile': '未設定 (モバイル)',
      'Unknown_tablet': '未設定 (タブレット)',
    };
    return labelMap[genderDevice] || genderDevice;
  };

  // 年齢層の日本語表示
  const getAgeLabel = (ageRange: string) => {
    const ageMap: { [key: string]: string } = {
      'AGE_RANGE_18_24': '18-24歳',
      'AGE_RANGE_25_34': '25-34歳',
      'AGE_RANGE_35_44': '35-44歳',
      'AGE_RANGE_45_54': '45-54歳',
      'AGE_RANGE_55_64': '55-64歳',
      'AGE_RANGE_65_UP': '65歳以上',
      'AGE_RANGE_UNDETERMINED': '不明',
      'UNKNOWN': '未設定',
    };
    return ageMap[ageRange] || ageRange;
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-4xl font-bold text-gray-900">デモグラフィックレポート</h1>
          <div className="flex gap-4">
            <Link
              href="/"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              月別レポート
            </Link>
            <Link
              href="/daily"
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
            >
              日別レポート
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
                Customer ID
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
                Year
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
                Month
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
            {/* Gender Data */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">性別分析</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                    <tr>
                      <th className="px-4 py-3">性別</th>
                      <th className="px-4 py-3 text-right">表示回数</th>
                      <th className="px-4 py-3 text-right">クリック数</th>
                      <th className="px-4 py-3 text-right">CTR</th>
                      <th className="px-4 py-3 text-right">CPC</th>
                      <th className="px-4 py-3 text-right">費用</th>
                      <th className="px-4 py-3 text-right">CV数</th>
                      <th className="px-4 py-3 text-right">転換率</th>
                      <th className="px-4 py-3 text-right">CPA</th>
                      <th className="px-4 py-3 text-right">AOV</th>
                      <th className="px-4 py-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.genderData.map((gender) => (
                      <tr key={gender.gender} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {getGenderLabel(gender.gender)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(gender.impressions)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(gender.clicks)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(gender.ctr)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(gender.cpc)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(gender.cost)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {gender.conversions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(gender.conversionRate)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(gender.cpa)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(gender.averageOrderValue)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {gender.roas.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Age Data */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">年齢別分析</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                    <tr>
                      <th className="px-4 py-3">年齢層</th>
                      <th className="px-4 py-3 text-right">表示回数</th>
                      <th className="px-4 py-3 text-right">クリック数</th>
                      <th className="px-4 py-3 text-right">CTR</th>
                      <th className="px-4 py-3 text-right">CPC</th>
                      <th className="px-4 py-3 text-right">費用</th>
                      <th className="px-4 py-3 text-right">CV数</th>
                      <th className="px-4 py-3 text-right">転換率</th>
                      <th className="px-4 py-3 text-right">CPA</th>
                      <th className="px-4 py-3 text-right">AOV</th>
                      <th className="px-4 py-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.ageData.map((age) => (
                      <tr key={age.ageRange} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {getAgeLabel(age.ageRange)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(age.impressions)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(age.clicks)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(age.ctr)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(age.cpc)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(age.cost)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {age.conversions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(age.conversionRate)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(age.cpa)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(age.averageOrderValue)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {age.roas.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Location Data */}
            <div className="bg-white shadow-md rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">地域別分析（上位20件）</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                    <tr>
                      <th className="px-4 py-3">地域名</th>
                      <th className="px-4 py-3 text-right">表示回数</th>
                      <th className="px-4 py-3 text-right">クリック数</th>
                      <th className="px-4 py-3 text-right">CTR</th>
                      <th className="px-4 py-3 text-right">CPC</th>
                      <th className="px-4 py-3 text-right">費用</th>
                      <th className="px-4 py-3 text-right">CV数</th>
                      <th className="px-4 py-3 text-right">転換率</th>
                      <th className="px-4 py-3 text-right">CPA</th>
                      <th className="px-4 py-3 text-right">AOV</th>
                      <th className="px-4 py-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.locationData.map((location) => (
                      <tr key={location.location} className="border-b hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {location.location}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(location.impressions)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatNumber(location.clicks)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(location.ctr)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(location.cpc)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(location.cost)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {location.conversions.toFixed(2)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatPercent(location.conversionRate)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(location.cpa)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {formatCurrency(location.averageOrderValue)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-900">
                          {location.roas.toFixed(2)}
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
