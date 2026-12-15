import React, { useEffect, useId, useMemo, useState } from 'react';
import { BarChart3, PieChart, Sparkles, TrendingUp } from 'lucide-react';
import { BotChartData } from '../types/chat';
import { getPaletteForChartTheme, resolveCssColor } from '../utils/botStyles';

interface BotChartCardProps {
  chart: BotChartData;
}

function formatNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString();
  return n.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

export const BotChartCard: React.FC<BotChartCardProps> = ({ chart }) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'bar' | 'donut' | 'line'>(chart.type);
  const uid = useId().replace(/:/g, '_');

  useEffect(() => {
    setViewMode(chart.type);
  }, [chart.type]);

  const totalValue = useMemo(
    () => chart.data.reduce((sum, item) => sum + Math.max(0, item.value), 0),
    [chart.data]
  );

  const maxValue = useMemo(
    () => Math.max(1, ...chart.data.map((item) => Math.max(0, item.value))),
    [chart.data]
  );

  const avgValue = useMemo(
    () => (chart.data.length > 0 ? totalValue / chart.data.length : 0),
    [chart.data.length, totalValue]
  );

  const peakPoint = useMemo(() => {
    if (chart.data.length === 0) return null;
    return chart.data.reduce(
      (best, cur) => (cur.value > best.value ? cur : best),
      chart.data[0]
    );
  }, [chart.data]);

  const palette = useMemo(
    () => getPaletteForChartTheme(chart.colorTheme, chart.colors),
    [chart.colorTheme, chart.colors]
  );

  const resolvedPointColors = useMemo(
    () =>
      chart.data.map(
        (pt, idx) =>
          resolveCssColor(pt.color) ||
          palette[idx % palette.length] ||
          '#7C3AED'
      ),
    [chart.data, palette]
  );

  const isRainbowTheme = chart.colorTheme === 'rainbow';
  const isMixTheme =
    chart.colorTheme === 'mix' ||
    chart.colorTheme === 'sunset' ||
    chart.colorTheme === 'neon' ||
    chart.colorTheme === 'ocean' ||
    chart.colorTheme === 'forest' ||
    chart.colorTheme === 'gold' ||
    chart.colorTheme === 'pastel' ||
    Boolean(chart.colors && chart.colors.length >= 2);

  const primaryAccent = useMemo(
    () => resolveCssColor(chart.accentColor) || palette[0] || '#7C3AED',
    [chart.accentColor, palette]
  );

  const rainbowBarGradient =
    'linear-gradient(90deg, #EF4444 0%, #F97316 18%, #FACC15 36%, #22C55E 54%, #06B6D4 72%, #3B82F6 86%, #EC4899 100%)';

  const multiMixGradient = useMemo(() => {
    const stops =
      resolvedPointColors.length >= 2
        ? resolvedPointColors.slice(0, 8)
        : palette.slice(0, 8);
    if (stops.length < 2) return primaryAccent;
    const step = 100 / (stops.length - 1);
    return `linear-gradient(90deg, ${stops
      .map((c, idx) => `${c} ${Math.round(idx * step)}%`)
      .join(', ')})`;
  }, [palette, primaryAccent, resolvedPointColors]);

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
        strokeColor: resolvedPointColors[idx] || '#7C3AED',
      };
    });
  }, [chart.data, resolvedPointColors, totalValue]);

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
      return {
        x,
        y,
        pt,
        i,
        color: resolvedPointColors[i] || primaryAccent,
      };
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
  }, [chart.data, maxValue, primaryAccent, resolvedPointColors]);

  if (!chart.data || chart.data.length === 0) return null;

  const activePoint =
    activeIndex !== null && chart.data[activeIndex] ? chart.data[activeIndex] : null;

  const lineStrokeStops =
    isRainbowTheme || isMixTheme
      ? palette
      : resolvedPointColors.length >= 2
        ? resolvedPointColors
        : [primaryAccent, primaryAccent];

  const cardThemeClass = isRainbowTheme
    ? 'border-pink-400/50 dark:border-pink-400/35 bg-gradient-to-br from-rose-50/90 via-amber-50/85 to-sky-50/90 dark:from-[#2B1539]/90 dark:via-[#1F1A3F]/90 dark:to-[#13293D]/90'
    : 'border-purple-400/35 dark:border-purple-300/20 bg-[#E2D6F9]/85 dark:bg-[#23153E]/90';

  const lineFillId = `mrbotLineFill_${uid}`;
  const lineStrokeId = `mrbotLineStroke_${uid}`;

  return (
    <div
      className={`relative z-10 mt-2 rounded-xl border p-3.5 sm:p-4 space-y-3 whitespace-normal ${cardThemeClass}`}
    >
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

      {/* Compact Summary Breakdown Strip */}
      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
        <div className="rounded-lg bg-white/55 dark:bg-white/5 px-2.5 py-1.5 border border-purple-400/20 dark:border-purple-300/10 min-w-0">
          <div className="text-[9.5px] uppercase tracking-wider text-purple-800/70 dark:text-purple-200/65 font-semibold">
            Total
          </div>
          <div className="font-mono font-bold text-[#210F3F] dark:text-white truncate tabular-nums">
            {formatNumber(totalValue)}
          </div>
        </div>
        <div className="rounded-lg bg-white/55 dark:bg-white/5 px-2.5 py-1.5 border border-purple-400/20 dark:border-purple-300/10 min-w-0">
          <div className="text-[9.5px] uppercase tracking-wider text-purple-800/70 dark:text-purple-200/65 font-semibold">
            Average
          </div>
          <div className="font-mono font-bold text-[#210F3F] dark:text-white truncate tabular-nums">
            {formatNumber(avgValue)}
          </div>
        </div>
        <div className="rounded-lg bg-white/55 dark:bg-white/5 px-2.5 py-1.5 border border-purple-400/20 dark:border-purple-300/10 min-w-0">
          <div className="text-[9.5px] uppercase tracking-wider text-purple-800/70 dark:text-purple-200/65 font-semibold">
            Top / Peak
          </div>
          <div className="font-semibold text-[#210F3F] dark:text-white truncate tabular-nums">
            {peakPoint ? `${peakPoint.label} (${formatNumber(peakPoint.value)})` : '—'}
          </div>
        </div>
      </div>

      {/* Bar View */}
      {viewMode === 'bar' && (
        <div className="space-y-2.5">
          {chart.data.map((point, idx) => {
            const val = Math.max(0, point.value);
            const widthPct =
              maxValue > 0 ? Math.max(val > 0 ? 4 : 0, (val / maxValue) * 100) : 0;
            const sharePct = totalValue > 0 ? Math.round((val / totalValue) * 100) : 0;
            const dotColor = resolvedPointColors[idx] || primaryAccent;
            const hasExplicitPointColor = Boolean(resolveCssColor(point.color));
            const barFillBackground =
              hasExplicitPointColor
                ? dotColor
                : isRainbowTheme
                  ? rainbowBarGradient
                  : isMixTheme && chart.colorTheme === 'mix' && idx % 2 === 1
                    ? multiMixGradient
                    : dotColor;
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
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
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

                <div className="mt-1.5 h-2.5 w-full rounded-full bg-purple-950/10 dark:bg-white/10 overflow-hidden">
                  <div
                    style={{
                      width: `${widthPct}%`,
                      background: barFillBackground,
                    }}
                    className="h-full rounded-full transition-all duration-500"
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
                  stroke={seg.strokeColor}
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
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.strokeColor }}
                  />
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
                <linearGradient id={lineStrokeId} x1="0" y1="0" x2="1" y2="0">
                  {lineStrokeStops.map((c, idx) => (
                    <stop
                      key={`${c}-${idx}`}
                      offset={`${
                        lineStrokeStops.length === 1
                          ? 0
                          : Math.round((idx / (lineStrokeStops.length - 1)) * 100)
                      }%`}
                      stopColor={c}
                    />
                  ))}
                </linearGradient>
                <linearGradient id={lineFillId} x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={isRainbowTheme ? '#EC4899' : primaryAccent}
                    stopOpacity="0.28"
                  />
                  <stop
                    offset="100%"
                    stopColor={isRainbowTheme ? '#3B82F6' : primaryAccent}
                    stopOpacity="0.02"
                  />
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
                <path d={lineGeometry.areaPath} fill={`url(#${lineFillId})`} />
              )}

              {lineGeometry.linePath && (
                <path
                  d={lineGeometry.linePath}
                  fill="none"
                  stroke={`url(#${lineStrokeId})`}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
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
                      r={isActive ? 5.8 : 4}
                      fill={c.color}
                      className="stroke-white dark:stroke-[#23153E]"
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

      {chart.insight && (
        <div className="flex items-start gap-2 rounded-lg border border-purple-400/25 dark:border-purple-300/15 bg-white/55 dark:bg-white/5 px-3 py-2 text-[11px] leading-snug text-[#2B174D] dark:text-purple-100">
          <Sparkles className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300 shrink-0 mt-0.5" />
          <span className="break-words [overflow-wrap:anywhere]">{chart.insight}</span>
        </div>
      )}
    </div>
  );
};
