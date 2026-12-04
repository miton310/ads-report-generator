// 画面表示用の書式・ラベル（クライアント・サーバー両方から使える純粋関数のみ）

export const formatNumber = (n: number) => n.toLocaleString('ja-JP');

export const formatCurrency = (n: number) => `¥${Math.round(n).toLocaleString('ja-JP')}`;

// % 指標は 100 倍済みの値（例：12.34 → "12.34%"）
export const formatPercent = (n: number) => `${n.toFixed(2)}%`;

export const formatDecimal = (n: number) => n.toFixed(2);

// グラフの軸用（1万以上は「1.2万」のように短縮）
const compact = new Intl.NumberFormat('ja-JP', { notation: 'compact', maximumFractionDigits: 1 });
export const formatCompact = (n: number) => (Math.abs(n) >= 10000 ? compact.format(n) : formatNumber(n));
export const formatCompactCurrency = (n: number) => `¥${formatCompact(Math.round(n))}`;

const DEVICE_LABELS: Record<string, string> = {
  DESKTOP: 'PC',
  MOBILE: 'モバイル',
  TABLET: 'タブレット',
  CONNECTED_TV: 'テレビ',
  OTHER: 'その他',
};
export const getDeviceLabel = (device: string) => DEVICE_LABELS[device] || 'その他';

const DAY_OF_WEEK_LABELS: Record<string, string> = {
  MONDAY: '月',
  TUESDAY: '火',
  WEDNESDAY: '水',
  THURSDAY: '木',
  FRIDAY: '金',
  SATURDAY: '土',
  SUNDAY: '日',
};
export const getDayOfWeekLabel = (dow: string) => DAY_OF_WEEK_LABELS[dow] || dow;

const GENDER_LABELS: Record<string, string> = {
  Male: '男性',
  Female: '女性',
  Undetermined: '不明',
  Unknown: '未設定',
};
const GENDER_DEVICE_LABELS: Record<string, string> = {
  desktop: 'PC',
  mobile: 'モバイル',
  tablet: 'タブレット',
  connected_tv: 'テレビ',
  other: 'その他',
};
// "Male_connected_tv" のように「性別_デバイス」の形で届く
export const splitGenderDevice = (genderDevice: string) => {
  const [gender, ...rest] = genderDevice.split('_');
  return {
    gender: GENDER_LABELS[gender] || gender,
    device: GENDER_DEVICE_LABELS[rest.join('_')] || 'その他',
  };
};
export const getGenderLabel = (genderDevice: string) => {
  const { gender, device } = splitGenderDevice(genderDevice);
  return `${gender} (${device})`;
};

const AGE_LABELS: Record<string, string> = {
  AGE_RANGE_18_24: '18-24歳',
  AGE_RANGE_25_34: '25-34歳',
  AGE_RANGE_35_44: '35-44歳',
  AGE_RANGE_45_54: '45-54歳',
  AGE_RANGE_55_64: '55-64歳',
  AGE_RANGE_65_UP: '65歳以上',
  AGE_RANGE_UNDETERMINED: '不明',
  UNKNOWN: '未設定',
};
export const AGE_ORDER = Object.keys(AGE_LABELS);
export const getAgeLabel = (ageRange: string) => AGE_LABELS[ageRange] || ageRange;

const MATCH_TYPE_LABELS: Record<string, string> = {
  EXACT: '完全一致',
  PHRASE: 'フレーズ一致',
  BROAD: '部分一致',
  NEAR_EXACT: '近似一致',
  NEAR_PHRASE: '近似フレーズ',
  AI_MAX: 'AI Max',
  PERFORMANCE_MAX: 'P-MAX',
  UNKNOWN: '不明',
  UNSPECIFIED: '未指定',
};
export const getMatchTypeLabel = (matchType: string) => MATCH_TYPE_LABELS[matchType] || matchType;
