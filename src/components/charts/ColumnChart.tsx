'use client';

import { useState } from 'react';
import { INK, SERIES, niceTicks } from './theme';

export interface ColumnDatum {
  label: string; // 軸に出す短いラベル
  fullLabel?: string; // ツールチップ用（省略時は label）
  value: number;
}

interface Props {
  title: string;
  data: ColumnDatum[];
  format: (v: number) => string; // 値の表示（ツールチップ・棒の上）
  axisFormat: (v: number) => string; // 軸目盛り
  color?: string;
  height?: number; // 描画領域の高さ（px、軸ラベルは別）
  labelEvery?: number; // x 軸ラベルを n 本おきに表示
}

const GUTTER = 52; // y 軸ラベルの幅

// 縦棒グラフ（1系列）。最大値と最後の棒にだけ値を表示し、残りはツールチップと表で読む
export default function ColumnChart({
  title,
  data,
  format,
  axisFormat,
  color = SERIES[0],
  height = 180,
  labelEvery = 1,
}: Props) {
  const [active, setActive] = useState<number | null>(null);
  const ticks = niceTicks(Math.max(0, ...data.map((d) => d.value)));
  const top = ticks[ticks.length - 1];
  const maxIndex = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
  const labeled = new Set(data.length && data[maxIndex].value > 0 ? [maxIndex, data.length - 1] : []);

  return (
    <figure className="break-inside-avoid">
      <figcaption className="text-sm font-semibold mb-3" style={{ color: INK.primary }}>
        {title}
      </figcaption>
      <div className="relative" style={{ height, marginLeft: GUTTER }}>
        {/* 目盛り線 */}
        {ticks.map((t) => (
          <div
            key={t}
            className="absolute left-0 right-0"
            style={{
              bottom: `${(t / top) * 100}%`,
              borderTop: `1px solid ${t === 0 ? INK.baseline : INK.grid}`,
            }}
          >
            <span
              className="absolute text-[11px] tabular-nums text-right -translate-y-1/2"
              style={{ right: '100%', width: GUTTER - 6, marginRight: 6, color: INK.secondary }}
            >
              {axisFormat(t)}
            </span>
          </div>
        ))}

        {/* 棒（帯全体がホバー対象） */}
        <div className="absolute inset-0 flex">
          {data.map((d, i) => {
            const pct = top > 0 ? (d.value / top) * 100 : 0;
            return (
              <div
                key={i}
                tabIndex={0}
                aria-label={`${d.fullLabel ?? d.label} ${format(d.value)}`}
                className="relative flex-1 flex items-end justify-center outline-none"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                {d.value > 0 && (
                  <div
                    className="relative"
                    style={{
                      width: 'min(24px, 70%)',
                      height: `${pct}%`,
                      background: color,
                      borderRadius: '4px 4px 0 0',
                      opacity: active === null || active === i ? 1 : 0.55,
                    }}
                  >
                    {labeled.has(i) && (
                      <span
                        className={`absolute bottom-full mb-0.5 text-[11px] whitespace-nowrap tabular-nums ${
                          i === data.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2'
                        }`}
                        style={{ color: INK.primary }}
                      >
                        {format(d.value)}
                      </span>
                    )}
                  </div>
                )}
                {active === i && (
                  <div
                    className="absolute z-10 left-1/2 -translate-x-1/2 bottom-full mb-1 px-2 py-1 rounded shadow-md bg-white border text-xs whitespace-nowrap pointer-events-none print:hidden"
                    style={{ borderColor: INK.grid }}
                  >
                    <div className="font-semibold tabular-nums" style={{ color: INK.primary }}>
                      {format(d.value)}
                    </div>
                    <div style={{ color: INK.secondary }}>{d.fullLabel ?? d.label}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* x 軸ラベル */}
      <div className="flex mt-1" style={{ marginLeft: GUTTER }}>
        {data.map((d, i) => (
          <div
            key={i}
            className="flex-1 text-center text-[11px] whitespace-nowrap overflow-visible"
            style={{ color: INK.secondary }}
          >
            {i % labelEvery === 0 ? d.label : ''}
          </div>
        ))}
      </div>
    </figure>
  );
}
