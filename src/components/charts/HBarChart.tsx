'use client';

import { INK, SERIES } from './theme';

export interface HBarDatum {
  label: string;
  value: number;
}

interface Props {
  title: string;
  data: HBarDatum[]; // 表示順のまま描く（並べ替えは呼び出し側で）
  format: (v: number) => string;
  color?: string;
}

// 横棒グラフ（ランキング用）。値は棒の先に表示
export default function HBarChart({ title, data, format, color = SERIES[0] }: Props) {
  const max = Math.max(0, ...data.map((d) => d.value));

  return (
    <figure className="break-inside-avoid">
      <figcaption className="text-sm font-semibold mb-3" style={{ color: INK.primary }}>
        {title}
      </figcaption>
      <div className="grid gap-y-1.5 items-center" style={{ gridTemplateColumns: 'max-content 1fr' }}>
        {data.map((d, i) => (
          <div key={i} className="contents">
            {/* 長いラベル（検索クエリなど）は省略し、全文はマウスを乗せると出す */}
            <div className="text-xs pr-3 text-right truncate max-w-[16rem]" style={{ color: INK.secondary }} title={d.label}>
              {d.label}
            </div>
            <div
              className="flex items-center"
              style={{ borderLeft: `1px solid ${INK.baseline}` }}
              title={`${d.label} ${format(d.value)}`}
            >
              {/* 棒は最大 80% 幅までにして、先端の値の置き場を残す */}
              <div
                style={{
                  width: max > 0 ? `${(d.value / max) * 80}%` : 0,
                  height: 16,
                  background: color,
                  borderRadius: '0 4px 4px 0',
                }}
              />
              <span className="ml-2 text-xs tabular-nums whitespace-nowrap" style={{ color: INK.primary }}>
                {format(d.value)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </figure>
  );
}
