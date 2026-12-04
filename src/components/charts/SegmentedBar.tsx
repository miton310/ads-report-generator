'use client';

import { INK, SERIES, textOnFill } from './theme';

export interface Segment {
  label: string;
  value: number;
  color?: string; // 省略時は並び順のカテゴリ色
}

interface Props {
  title: string;
  segments: Segment[];
  format: (v: number) => string;
}

const MIN_LABEL_SHARE = 0.08; // これ未満の幅にはブロック内に % を書かない

// 構成比の帯グラフ（円グラフの代わり）。1つの合計を最大6区分程度に分けて見せる
export default function SegmentedBar({ title, segments, format }: Props) {
  const parts = segments
    .map((s, i) => ({ ...s, color: s.color ?? SERIES[i % SERIES.length] }))
    .filter((s) => s.value > 0);
  const total = parts.reduce((sum, s) => sum + s.value, 0);
  const pct = (v: number) => `${((v / total) * 100).toFixed(1)}%`;

  return (
    <figure className="break-inside-avoid">
      <figcaption className="text-sm font-semibold mb-3" style={{ color: INK.primary }}>
        {title}
      </figcaption>
      {total > 0 ? (
        <>
          <div
            className="flex gap-[2px]"
            role="img"
            aria-label={parts.map((s) => `${s.label} ${format(s.value)} (${pct(s.value)})`).join('、')}
          >
            {parts.map((s) => (
              <div
                key={s.label}
                title={`${s.label} ${format(s.value)} (${pct(s.value)})`}
                className="flex items-center px-2 text-xs font-semibold tabular-nums"
                style={{
                  flexGrow: s.value,
                  flexBasis: 0,
                  height: 28,
                  borderRadius: 4,
                  background: s.color,
                  color: textOnFill(s.color),
                  minWidth: 2,
                }}
              >
                {s.value / total >= MIN_LABEL_SHARE ? pct(s.value) : ''}
              </div>
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs" style={{ color: INK.secondary }}>
            {parts.map((s) => (
              <li key={s.label} className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} />
                {s.label}
                {s.value / total < MIN_LABEL_SHARE && <span className="tabular-nums">{pct(s.value)}</span>}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-xs" style={{ color: INK.secondary }}>
          実績なし
        </p>
      )}
    </figure>
  );
}
