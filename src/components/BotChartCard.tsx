import React, { useMemo, useState } from 'react';
import { BarChart3, PieChart, TrendingUp } from 'lucide-react';
import { BotChartData } from '../types/chat';

interface BotChartCardProps {
  chart: BotChartData;
}

const SERIES_PALETTE = [
  {
    bar: 'bg-purple-600 dark:bg-purple-400',
    dot: 'bg-purple-600 dark:bg-purple-400',
    stroke: '#7C3AED',
    strokeDark: '#C084FC',
  },
  {
    bar: 'bg-indigo-500 dark:bg-indigo-400',
    dot: 'bg-indigo-500 dark:bg-indigo-400',
    stroke: '#6366F1',
    strokeDark: '#818CF8',
  },
  {
    bar: 'bg-emerald-500 dark:bg-emerald-400',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    stroke: '#10B981',
    strokeDark: '#34D399',
  },
  {
    bar: 'bg-rose-500 dark:bg-rose-400',
    dot: 'bg-rose-500 dark:bg-rose-400',
    stroke: '#F43F5E',
    strokeDark: '#FB7185',
  },
  {
    bar: 'bg-sky-500 dark:bg-sky-400',
    dot: 'bg-sky-500 dark:bg-sky-400',
    stroke: '#0EA5E9',
    strokeDark: '#38BDF8',
  },
  {
    bar: 'bg-amber-500 dark:bg-amber-400',
    dot: 'bg-amber-500 dark:bg-amber-400',
    stroke: '#F59E0B',
    strokeDark: '#FBBF24',
  },
];

function formatNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString();
  return n.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

export const BotChartCard: React.FC<BotChartCardProps> = ({ chart }) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'bar' | 'donut' | 'line'>(chart.type);

  const totalValue = useMemo(
    () => chart.data.reduce((sum, item) => sum + Math.max(0, item.value), 0),
    [chart.data]
  );

  const maxValue = useMemo(
    () => Math.max(1, ...chart.data.map((item) => Math.max(0, item.value))),
    [chart.data]
  );

  if (!chart.data || chart.data.length === 0) return null;

  const activePoint =
    activeIndex !== null && chart.data[activeIndex] ? chart.data[activeIndex] : null;

  const donutSegments = useMemo(() => {
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    let accumulated = 0;

    return chart.data.map((point, idx) => {
      const val = Math.max(0, point.value);
      const ratio = totalValue > 0 ? val / totalValue : 0;
      const dashLength = ratio * circumference;
      const dashOffset = -accumulated;
      accumulated += dashLength;
      return {
        point,
        idx,
        radius,
        circumference,
        dashLength,
        dashOffset,
        percent: totalValue > 0 ? Math.round(ratio * 100) : 0,
        color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
      };
    });
  }, [chart.data, totalValue]);

  const lineGeometry = useMemo(() => {
    const width = 360;
    const height = 148;
    const padLeft = 18;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 26;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const count = chart.data.length;
    const coords = chart.data.map((pt, i) => {
      const x =
        count === 1 ? padLeft + plotW / 2 : padLeft + (i / (count - 1)) * plotW;
      const y = padTop + plotH - (Math.max(0, pt.value) / maxValue) * plotH;
      return { x, y, pt, i };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 0
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
            padTop + plotH
          ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    return { width, height, padTop, padBottom, plotH, coords, linePath, areaPath };
  }, [chart.data, maxValue]);

  return (
    <div className="relative z-10 mt-2 rounded-xl border border-purple-400/35 dark:border-purple-300/20 bg-[#E2D6F9]/85 dark:bg-[#23153E]/90 p-3.5 sm:p-4 space-y-3 whitespace-normal">
      {/* Header + Compact Type Switcher */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="text-xs sm:text-sm font-semibold text-[#210F3F] dark:text-white leading-snug">
            {chart.title}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-purple-800/80 dark:text-purple-200/75 tabular-nums">
            {chart.subtitle && <span>{chart.subtitle}</span>}
            {chart.subtitle && <span aria-hidden="true">·</span>}
            <span>
              Total: {formatNumber(totalValue)}
              {chart.unitLabel ? ` ${chart.unitLabel}` : ''}
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Chart view style"
          className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-purple-400/20 dark:bg-purple-500/15 border border-purple-400/25 dark:border-purple-300/15 shrink-0"
        >
          <button
            type="button"
            onClick={() => setViewMode('bar')}
            title="Bar chart"
            aria-label="Bar chart view"
            className={`p-1 rounded-md transition-colors cursor-pointer ${
              viewMode === 'bar'
                ? 'bg-purple-700 text-white dark:bg-purple-500'
                : 'text-purple-800 dark:text-purple-200 hover:bg-purple-400/25'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('donut')}
            title="Donut chart"
            aria-label="Donut chart view"
            className={`p-1 rounded-md transition-colors cursor-pointer ${
              viewMode === 'donut'
                ? 'bg-purple-700 text-white dark:bg-purple-500'
                : 'text-purple-800 dark:text-purple-200 hover:bg-purple-400/25'
            }`}
          >
            <PieChart className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('line')}
            title="Trend line chart"
            aria-label="Line chart view"
            className={`p-1 rounded-md transition-colors cursor-pointer ${
              viewMode === 'line'
                ? 'bg-purple-700 text-white dark:bg-purple-500'
                : 'text-purple-800 dark:text-purple-200 hover:bg-purple-400/25'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bar View */}
      {viewMode === 'bar' && (
        <div className="space-y-2.5">
          {chart.data.map((point, idx) => {
            const val = Math.max(0, point.value);
            const widthPct = maxValue > 0 ? Math.max(val > 0 ? 4 : 0, (val / maxValue) * 100) : 0;
            const sharePct = totalValue > 0 ? Math.round((val / totalValue) * 100) : 0;
            const color = SERIES_PALETTE[idx % SERIES_PALETTE.length];
            const isActive = activeIndex === idx;

            return (
              <div
                key={`${point.label}-${idx}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                className={`rounded-lg px-2 py-1.5 transition-colors ${
                  isActive ? 'bg-purple-400/20 dark:bg-purple-500/20' : ''
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${color.dot}`} />
                    <span className="font-medium text-[#210F3F] dark:text-purple-50 truncate">
                      {point.label}
                    </span>
                    {point.detail && (
                      <span className="hidden sm:inline text-[11px] text-purple-800/70 dark:text-purple-200/65 truncate">
                        · {point.detail}
                      </span>
                    )}
                  </div>

                  <div className="font-mono text-xs font-semibold text-[#210F3F] dark:text-white tabular-nums shrink-0">
                    {formatNumber(val)}
                    {chart.unitLabel ? ` ${chart.unitLabel}` : ''}
                    <span className="ml-1.5 text-[10px] font-normal text-purple-800/70 dark:text-purple-200/70">
                      ({sharePct}%)
                    </span>
                  </div>
                </div>

                <div className="mt-1.5 h-2 w-full rounded-full bg-purple-950/10 dark:bg-white/10 overflow-hidden">
                  <div
                    style={{ width: `${widthPct}%` }}
                    className={`h-full rounded-full ${color.bar} transition-all duration-500`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Donut View */}
      {viewMode === 'donut' && (
        <div className="flex flex-col sm:flex-row items-center gap-4 pt-1">
          <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 112 112" className="w-full h-full -rotate-90">
              <circle
                cx="56"
                cy="56"
                r="44"
                fill="none"
                strokeWidth="14"
                className="stroke-purple-950/10 dark:stroke-white/10"
              />
              {donutSegments.map((seg) => (
                <circle
                  key={`${seg.point.label}-${seg.idx}`}
                  cx="56"
                  cy="56"
                  r={seg.radius}
                  fill="none"
                  strokeWidth={activeIndex === seg.idx ? 17 : 14}
                  stroke={seg.color.stroke}
                  strokeDasharray={`${seg.dashLength} ${seg.circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  onMouseEnter={() => setActiveIndex(seg.idx)}
                  onMouseLeave={() => setActiveIndex(null)}
                  className="transition-all duration-200 cursor-pointer"
                />
              ))}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
              <span className="text-sm font-bold text-[#210F3F] dark:text-white tabular-nums leading-tight">
                {formatNumber(activePoint ? activePoint.value : totalValue)}
              </span>
              <span className="text-[10px] text-purple-800/75 dark:text-purple-200/75 truncate max-w-[72px]">
                {activePoint ? activePoint.label : chart.unitLabel || 'total'}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full min-w-0 space-y-1.5">
            {donutSegments.map((seg) => (
              <div
                key={`legend-${seg.point.label}-${seg.idx}`}
                onMouseEnter={() => setActiveIndex(seg.idx)}
                onMouseLeave={() => setActiveIndex(null)}
                className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-xs transition-colors cursor-default ${
                  activeIndex === seg.idx
                    ? 'bg-purple-400/25 dark:bg-purple-500/20'
                    : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${seg.color.dot}`} />
                  <span className="font-medium text-[#210F3F] dark:text-purple-50 truncate">
                    {seg.point.label}
                  </span>
                </div>
                <div className="font-mono text-[11px] font-semibold text-[#210F3F] dark:text-purple-100 tabular-nums shrink-0">
                  {formatNumber(seg.point.value)} · {seg.percent}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Line View */}
      {viewMode === 'line' && (
        <div className="space-y-2">
          <div className="w-full overflow-hidden">
            <svg
              viewBox={`0 0 ${lineGeometry.width} ${lineGeometry.height}`}
              className="w-full h-36 overflow-visible"
            >
              <defs>
                <linearGradient id="mrbotLineFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((t) => {
                const y = lineGeometry.padTop + lineGeometry.plotH * t;
                return (
                  <line
                    key={t}
                    x1="14"
                    x2={lineGeometry.width - 14}
                    y1={y}
                    y2={y}
                    strokeDasharray="3 3"
                    className="stroke-purple-900/15 dark:stroke-purple-200/15"
                    strokeWidth="1"
                  />
                );
              })}

              {lineGeometry.areaPath && (
                <path d={lineGeometry.areaPath} fill="url(#mrbotLineFill)" />
              )}

              {lineGeometry.linePath && (
                <path
                  d={lineGeometry.linePath}
                  fill="none"
                  stroke="#7C3AED"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="dark:stroke-purple-300"
                />
              )}

              {lineGeometry.coords.map((c) => {
                const isActive = activeIndex === c.i;
                return (
                  <g
                    key={`pt-${c.i}`}
                    onMouseEnter={() => setActiveIndex(c.i)}
                    onMouseLeave={() => setActiveIndex(null)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isActive ? 5.5 : 3.8}
                      className="fill-purple-700 dark:fill-purple-300 stroke-white dark:stroke-[#23153E]"
                      strokeWidth="1.5"
                    />
                    <text
                      x={c.x}
                      y={lineGeometry.height - 6}
                      textAnchor="middle"
                      className="fill-purple-900/75 dark:fill-purple-200/75 text-[9px]"
                    >
                      {c.pt.label.length > 10 ? `${c.pt.label.slice(0, 9)}…` : c.pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex items-center justify-between text-[11px] text-purple-800/85 dark:text-purple-200/80 px-1 tabular-nums">
            <span>
              {activePoint
                ? `${activePoint.label}: ${formatNumber(activePoint.value)}${
                    chart.unitLabel ? ` ${chart.unitLabel}` : ''
                  }`
                : 'Hover any point to inspect exact values'}
            </span>
            <span>Peak: {formatNumber(maxValue)}</span>
          </div>
        </div>
      )}
    </div>
  );
};
