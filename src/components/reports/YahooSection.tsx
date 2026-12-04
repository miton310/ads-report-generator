import { YahooReports } from '@/types';
import { YahooState } from './useYahooReports';
import MediaHeading from './MediaHeading';
import MonthlyView from './MonthlyView';
import { comparisonOf } from '@/services/comparison';
import OverviewView from './OverviewView';
import DailyView from './DailyView';
import SearchQueryView from './SearchQueryView';
import AdGroupView from './AdGroupView';
import LocationCard from './LocationCard';

export const YAHOO_TITLE = 'Yahoo!広告（検索広告）';

type Part = 'monthly' | 'daily' | 'demographic' | 'search-query' | 'ad-group' | 'all';

function Content({ data, part }: { data: YahooReports; part: Part }) {
  switch (part) {
    case 'monthly':
      return (
        <div className="space-y-6">
          <MonthlyView report={data.monthly} comparison={comparisonOf(data.overview)} />
          <OverviewView data={data.overview} />
        </div>
      );
    case 'daily':
      return <DailyView report={data.daily} />;
    case 'demographic':
      return (
        <div className="space-y-6">
          <LocationCard locations={data.locations} />
          <p className="text-xs text-gray-500">※ Yahoo!広告の検索広告には性別・年齢別のレポートがありません</p>
        </div>
      );
    case 'search-query':
      return <SearchQueryView report={data.searchQuery} />;
    case 'ad-group':
      return <AdGroupView report={data.adGroup} media="yahoo" />;
    case 'all':
      // まとめて PDF：各レポートを新しいページから
      return (
        <div className="space-y-8 print:space-y-0">
          <MonthlyView report={data.monthly} comparison={comparisonOf(data.overview)} />
          {(['overview', 'daily', 'demographic', 'search-query', 'ad-group'] as const).map((p) => (
            <div key={p} className="print:break-before-page">
              {p === 'overview' ? <OverviewView data={data.overview} /> : <Content data={data} part={p} />}
            </div>
          ))}
        </div>
      );
  }
}

// 各画面の下に出す Yahoo!広告の部分。Yahoo 未設定のクライアントでは何も出さない
export default function YahooSection({ state, part, pageBreak }: { state: YahooState; part: Part; pageBreak?: boolean }) {
  if (state.loading) {
    return (
      <div className="space-y-2 print:hidden">
        <MediaHeading title={YAHOO_TITLE} />
        <p className="text-sm text-gray-600">Yahoo!広告のレポートを作成中です（初回は1分ほどかかることがあります）…</p>
      </div>
    );
  }
  if (state.error) {
    return (
      <div className="space-y-2">
        <MediaHeading title={YAHOO_TITLE} pageBreak={pageBreak} />
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">{state.error}</div>
      </div>
    );
  }
  if (!state.data) return null;
  return (
    <div className="space-y-6">
      <MediaHeading title={YAHOO_TITLE} note={`アカウント ID：${state.data.accountId}`} pageBreak={pageBreak} />
      <Content data={state.data} part={part} />
    </div>
  );
}
