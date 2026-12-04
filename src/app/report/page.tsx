'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import ClientSelector from '@/components/ClientSelector';
import MonthlyView from '@/components/reports/MonthlyView';
import { comparisonOf } from '@/services/comparison';
import OverviewView from '@/components/reports/OverviewView';
import DailyView from '@/components/reports/DailyView';
import DemographicView from '@/components/reports/DemographicView';
import SearchQueryView from '@/components/reports/SearchQueryView';
import AdGroupView from '@/components/reports/AdGroupView';
import CombinedView from '@/components/reports/CombinedView';
import MediaHeading from '@/components/reports/MediaHeading';
import YahooSection from '@/components/reports/YahooSection';
import { fetchYahooReports, YahooState } from '@/components/reports/useYahooReports';
import { combineOverview } from '@/services/combine';
import {
  AdGroupReport,
  DailyReport,
  DemographicReport,
  ExcelReportData,
  MonthlyReport,
  SearchQueryReport,
} from '@/types';

interface AllReports {
  monthly?: MonthlyReport;
  overview?: ExcelReportData;
  daily?: DailyReport;
  demographic?: DemographicReport;
  searchQuery?: SearchQueryReport;
  adGroup?: AdGroupReport;
}

const ENDPOINTS: { key: keyof AllReports; path: string; name: string }[] = [
  { key: 'monthly', path: '/api/reports', name: '月次' },
  { key: 'overview', path: '/api/reports/overview', name: '月別推移・デバイス別' },
  { key: 'daily', path: '/api/reports/daily', name: '日別' },
  { key: 'demographic', path: '/api/reports/demographic', name: 'デモグラフィック' },
  { key: 'searchQuery', path: '/api/reports/search-query', name: '検索クエリ' },
  { key: 'adGroup', path: '/api/reports/ad-group', name: '広告グループ' },
];

// 全レポートを並行取得（失敗したものは名前とエラーを返す）
async function fetchAllReports(id: string, y: number, m: number) {
  const query = `customerId=${id}&year=${y}&month=${m}`;
  const results = await Promise.allSettled(
    ENDPOINTS.map(async (e) => {
      const json = await fetch(`${e.path}?${query}`).then((res) => res.json());
      if (!json.success) throw new Error(json.error || '取得に失敗しました');
      return json.data;
    })
  );

  const next: AllReports = {};
  const failed: string[] = [];
  results.forEach((r, i) => {
    const e = ENDPOINTS[i];
    if (r.status === 'fulfilled') {
      (next as Record<string, unknown>)[e.key] = r.value;
    } else {
      failed.push(`${e.name}：${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
    }
  });
  return { next, failed };
}

// 1クライアント分の全レポートを1ページに並べ、ブラウザの印刷で1つの PDF にする
function CombinedReport() {
  const params = useSearchParams();
  const lastMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 1);

  const [customerId, setCustomerId] = useState(params.get('customerId') ?? '');
  const [year, setYear] = useState(Number(params.get('year')) || lastMonth.getFullYear());
  const [month, setMonth] = useState(Number(params.get('month')) || lastMonth.getMonth() + 1);

  // URL で指定されていれば最初から読み込み中
  const [loading, setLoading] = useState(Boolean(params.get('customerId')));
  const [reports, setReports] = useState<AllReports | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const [yahoo, setYahoo] = useState<YahooState>({ loading: Boolean(params.get('customerId')), data: null, error: null });

  const apply = ({ next, failed }: { next: AllReports; failed: string[] }) => {
    setReports(next);
    setErrors(failed);
    setLoading(false);
  };

  const load = (id: string, y: number, m: number) => {
    setLoading(true);
    setReports(null);
    setErrors([]);
    fetchAllReports(id, y, m).then(apply);
    setYahoo({ loading: true, data: null, error: null });
    fetchYahooReports(id, y, m).then(setYahoo);
  };

  // URL でクライアントと年月が指定されていればすぐ読み込む
  useEffect(() => {
    const id = params.get('customerId');
    if (id) {
      fetchAllReports(id, year, month).then(apply);
      fetchYahooReports(id, year, month).then(setYahoo);
    }
    // 初回のみ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clientName = reports?.monthly?.customerName || reports?.overview?.customerName || customerId;
  const period = `${year}年${month}月`;

  const handleSavePdf = () => {
    // 印刷ダイアログの「PDF に保存」で使われるファイル名
    const original = document.title;
    document.title = `Google広告レポート_${clientName}_${year}-${String(month).padStart(2, '0')}`;
    window.print();
    document.title = original;
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 print:bg-white print:p-0">
      <div className="max-w-7xl mx-auto">
        {/* 操作パネル（印刷しない） */}
        <div className="print:hidden">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-4xl font-bold text-gray-900">まとめてPDF</h1>
            <Link href="/" className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">
              月別レポート
            </Link>
          </div>

          <div className="bg-white shadow-md rounded-lg p-6 mb-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <ClientSelector value={customerId} onChange={setCustomerId} />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">年</label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(parseInt(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">月</label>
                <select
                  value={month}
                  onChange={(e) => setMonth(parseInt(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      {m}月
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-4 items-center">
              <button
                onClick={() => load(customerId, year, month)}
                disabled={loading || !customerId}
                className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400"
              >
                {loading ? '読み込み中...' : 'レポート表示'}
              </button>
              <button
                onClick={handleSavePdf}
                disabled={loading || yahoo.loading || !reports}
                className="px-6 py-2 bg-gray-800 text-white rounded-md hover:bg-gray-900 disabled:bg-gray-400"
              >
                PDFで保存
              </button>
              <p className="text-sm text-gray-600">
                印刷画面で送信先を「PDF に保存」にしてください（用紙 A4 横・背景のグラフィック ON）
              </p>
            </div>
          </div>

          {errors.length > 0 && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-8">
              {errors.map((e) => (
                <p key={e}>{e}</p>
              ))}
            </div>
          )}
        </div>

        {reports && (
          <div className="space-y-8 print:space-y-0">
            {/* 表紙代わりの見出し */}
            <header className="border-b-2 border-gray-800 pb-3">
              <h1 className="text-3xl print:text-xl font-bold text-gray-900">Google 広告レポート {period}</h1>
              <p className="text-gray-700 mt-1 print:text-xs">
                {clientName}　／　作成日 {new Date().toLocaleDateString('ja-JP')}
              </p>
            </header>

            {/* 媒体合計（Yahoo がある場合のみ） */}
            {reports.overview && yahoo.data && (
              <div className="space-y-6">
                <MediaHeading title="媒体合計（Google ＋ Yahoo!）" />
                <CombinedView data={combineOverview(reports.overview, yahoo.data.overview)} />
              </div>
            )}

            {(yahoo.data || yahoo.error) && <MediaHeading title="Google 広告" pageBreak={Boolean(yahoo.data)} />}
            {reports.monthly && (
              <MonthlyView
                report={reports.monthly}
                comparison={reports.overview ? comparisonOf(reports.overview) : undefined}
              />
            )}
            {reports.overview && (
              <div className="print:break-before-page">
                <OverviewView data={reports.overview} />
              </div>
            )}
            {reports.daily && (
              <div className="print:break-before-page">
                <DailyView report={reports.daily} />
              </div>
            )}
            {reports.demographic && (
              <div className="print:break-before-page">
                <DemographicView report={reports.demographic} />
              </div>
            )}
            {reports.searchQuery && (
              <div className="print:break-before-page">
                <SearchQueryView report={reports.searchQuery} />
              </div>
            )}
            {reports.adGroup && (
              <div className="print:break-before-page">
                <AdGroupView report={reports.adGroup} />
              </div>
            )}

            <YahooSection state={yahoo} part="all" pageBreak />
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense>
      <CombinedReport />
    </Suspense>
  );
}
