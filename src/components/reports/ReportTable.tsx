import { ReactNode } from 'react';
import { formatCurrency, formatDecimal, formatNumber, formatPercent } from '@/lib/format';

export interface Column<T> {
  header: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
}

// 画面・印刷共通の表。印刷時は文字を小さくして横にはみ出さないようにする
export function ReportTable<T>({
  columns,
  rows,
  rowKey,
  footer,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  footer?: T; // 合計行
}) {
  const cell = (c: Column<T>, row: T) => (
    <td
      key={c.header}
      className={`px-3 py-2 print:px-1 print:py-0.5 whitespace-nowrap print:whitespace-normal ${
        c.align === 'left' ? 'text-left' : 'text-right tabular-nums'
      }`}
    >
      {c.render(row)}
    </td>
  );

  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full text-sm print:text-[8.5px] text-gray-900">
        <thead className="text-xs print:text-[8.5px] text-gray-700 bg-gray-100">
          <tr>
            {columns.map((c) => (
              <th
                key={c.header}
                className={`px-3 py-2 print:px-1 print:py-0.5 font-semibold whitespace-nowrap ${
                  c.align === 'left' ? 'text-left' : 'text-right'
                }`}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={rowKey(row, i)} className="border-b border-gray-200 hover:bg-gray-50 break-inside-avoid">
              {columns.map((c) => cell(c, row))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="px-3 py-4 text-center text-gray-500">
                実績なし
              </td>
            </tr>
          )}
        </tbody>
        {footer && (
          <tfoot className="font-semibold bg-gray-50 border-t-2 border-gray-300">
            <tr>
              {columns.map((c) => cell(c, footer))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

// 各レポートに共通する指標
export interface CommonMetrics {
  impressions: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cost: number;
  conversions: number;
  conversionRate: number;
  cpa: number;
  averageOrderValue: number;
  roas: number;
}

export function commonMetricColumns<T extends CommonMetrics>(): Column<T>[] {
  return [
    { header: '表示回数', render: (r) => formatNumber(r.impressions) },
    { header: 'クリック数', render: (r) => formatNumber(r.clicks) },
    { header: 'クリック率', render: (r) => formatPercent(r.ctr) },
    { header: 'クリック単価', render: (r) => formatCurrency(r.cpc) },
    { header: '広告費用', render: (r) => formatCurrency(r.cost) },
    { header: 'CV数', render: (r) => formatDecimal(r.conversions) },
    { header: '転換率', render: (r) => formatPercent(r.conversionRate) },
    { header: '転換コスト', render: (r) => formatCurrency(r.cpa) },
    { header: '売上÷転換数', render: (r) => formatCurrency(r.averageOrderValue) },
    { header: 'ROAS', render: (r) => formatPercent(r.roas) },
  ];
}

// chart を渡すと「見出し＋グラフ」がページをまたいで分かれないようにまとめる
export function Card({ title, chart, children }: { title: string; chart?: ReactNode; children: ReactNode }) {
  return (
    <section className="bg-white shadow-md rounded-lg p-6 print:shadow-none print:rounded-none print:p-0 print:mt-4">
      <div className="break-inside-avoid">
        <h2 className="text-xl font-bold text-gray-900 mb-4 print:text-sm print:mb-2 break-after-avoid">{title}</h2>
        {chart && <div className="mb-6 print:mb-3">{chart}</div>}
      </div>
      {children}
    </section>
  );
}

// レポートの基本情報（顧客名・対象期間・件数・データ取得日時）
export function ReportInfo({
  report,
  countLabel,
  count,
}: {
  report: { customerId: string; customerName?: string; year: number; month: number; generatedAt: string };
  countLabel: string;
  count: number;
}) {
  const items = [
    { label: '顧客名', value: report.customerName || report.customerId },
    { label: '対象期間', value: `${report.year}年${report.month}月` },
    { label: countLabel, value: `${count}件` },
    { label: 'データ取得日時', value: new Date(report.generatedAt).toLocaleString('ja-JP') },
  ];
  return (
    <dl className="grid grid-cols-2 md:grid-cols-4 print:grid-cols-4 gap-4 print:gap-2 mb-4 print:mb-2">
      {items.map((i) => (
        <div key={i.label}>
          <dt className="text-sm print:text-[9px] text-gray-600">{i.label}</dt>
          <dd className="font-medium print:text-[10px] text-gray-900">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
