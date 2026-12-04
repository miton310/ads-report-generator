// グラフの配色（カテゴリ色は検証済みの順序で固定。順番を入れ替えない）
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac'] as const;

export const INK = {
  primary: '#191919',
  secondary: '#666666',
  grid: '#e7e7e7',
  baseline: '#c2c2c2',
};

// 塗りの上に置く文字色（黄色の上だけ黒）
export const textOnFill = (fill: string) => (fill === '#f2a600' ? '#0b0b0b' : '#ffffff');

// 色は「何を表すか」で固定する（並び順や件数で色を変えない）
export const DEVICE_COLORS: Record<string, string> = {
  PC: SERIES[0],
  モバイル: SERIES[1],
  タブレット: SERIES[2],
  テレビ: SERIES[3],
  その他: SERIES[4],
};

export const GENDER_COLORS: Record<string, string> = {
  男性: SERIES[0],
  女性: SERIES[1],
  不明: SERIES[2],
  未設定: SERIES[3],
};

// 軸目盛り：0 から max を覆うきりのよい間隔（1・2・2.5・5 × 10^n）
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = 0; v < max + step * 0.999; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}
