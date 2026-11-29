import React, { useMemo, useState } from 'react';
import { formatShortDate } from '../lib/dateUtils';
import { formatMetricNumber } from '../lib/workoutMetrics';
import type { WeightUnit } from '../types/workout';

export type ChartMetricMode = 'weight' | 'volume' | 'reps';

export interface ChartPoint {
  id: string;
  date: string;
  weight: number;
  sets: number;
  reps: number;
  totalReps: number;
  volume: number;
  unit: WeightUnit;
  equipment: string;
}

interface WeightChartProps {
  points: ChartPoint[];
  displayUnit: WeightUnit;
  exerciseName: string;
  metric?: ChartMetricMode;
}

export const WeightChart: React.FC<WeightChartProps> = ({
  points,
  displayUnit,
  exerciseName,
  metric = 'weight',
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const chartData = useMemo(() => {
    if (points.length === 0) return null;

    const getVal = (p: ChartPoint): number => {
      if (metric === 'volume') return p.volume;
      if (metric === 'reps') return p.totalReps;
      return p.weight;
    };

    const width = 680;
    const height = 240;
    const padLeft = 58;
    const padRight = 24;
    const padTop = 20;
    const padBottom = 38;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const values = points.map(getVal);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const spread = rawMax - rawMin;
    const padding = spread === 0 ? Math.max(10, rawMax * 0.15 || 10) : spread * 0.18;
    const minVal = Math.max(0, Math.floor(rawMin - padding));
    const maxVal = Math.ceil(rawMax + padding);
    const range = Math.max(1, maxVal - minVal);

    const coords = points.map((p, idx) => {
      const val = getVal(p);
      const x =
        points.length === 1
          ? padLeft + innerW / 2
          : padLeft + (idx / (points.length - 1)) * innerW;
      const y = padTop + innerH - ((val - minVal) / range) * innerH;
      return { x, y, val, point: p };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = Math.round(minVal + range * (1 - t));
      const y = padTop + innerH * t;
      return { val, y };
    });

    const xLabelIndices =
      points.length <= 5
        ? points.map((_, i) => i)
        : [0, Math.floor((points.length - 1) / 2), points.length - 1];

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      innerW,
      innerH,
      coords,
      linePath,
      areaPath,
      yTicks,
      xLabelIndices,
    };
  }, [points, metric]);

  if (!chartData || points.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-zinc-300 dark:border-[#242B37] text-sm text-zinc-500 dark:text-[#8E98A8]">
        No workout data in this date range for {exerciseName || 'selected exercise'}.
      </div>
    );
  }

  const activePoint =
    hoveredIndex !== null && chartData.coords[hoveredIndex]
      ? chartData.coords[hoveredIndex]
      : chartData.coords[chartData.coords.length - 1];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-[#8E98A8]">
        <span>
          Showing {points.length} {points.length === 1 ? 'session' : 'sessions'}
        </span>
        {activePoint && (
          <div className="font-mono tabular-nums text-zinc-800 dark:text-[#CBD5E1]">
            {formatShortDate(activePoint.point.date)} · {formatMetricNumber(activePoint.point.weight)} {displayUnit}
            {activePoint.point.totalReps > 0
              ? ` · ${activePoint.point.sets}×${activePoint.point.reps} (${formatMetricNumber(activePoint.point.totalReps)} reps · ${formatMetricNumber(activePoint.point.volume)} ${displayUnit} vol)`
              : ''}
            {` · ${activePoint.point.equipment}`}
          </div>
        )}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${chartData.width} ${chartData.height}`}
          className="w-full h-56 sm:h-64 select-none"
          role="img"
          aria-label={`${metric} progression chart for ${exerciseName}`}
        >
          <defs>
            <linearGradient id="wtChartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {chartData.yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={chartData.padLeft}
                x2={chartData.width - chartData.padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="currentColor"
                className="text-zinc-200 dark:text-[#222833]"
                strokeDasharray="3 3"
              />
              <text
                x={chartData.padLeft - 10}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-zinc-500 dark:fill-[#7D8796] text-[11px] font-mono tabular-nums"
              >
                {formatMetricNumber(tick.val)}
              </text>
            </g>
          ))}

          {chartData.areaPath && (
            <path d={chartData.areaPath} fill="url(#wtChartFill)" />
          )}

          {chartData.coords.length > 1 && (
            <path
              d={chartData.linePath}
              fill="none"
              className="stroke-zinc-800 dark:stroke-[#CBD5E1]"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {chartData.coords.map((coord, idx) => {
            const isActive =
              hoveredIndex === idx ||
              (hoveredIndex === null && idx === chartData.coords.length - 1);
            return (
              <g key={coord.point.id}>
                <circle
                  cx={coord.x}
                  cy={coord.y}
                  r={isActive ? 6 : 4}
                  className={
                    isActive
                      ? 'fill-zinc-950 dark:fill-white stroke-white dark:stroke-[#101318]'
                      : 'fill-zinc-700 dark:fill-[#94A3B8] stroke-white dark:stroke-[#101318]'
                  }
                  strokeWidth="2"
                />
                <circle
                  cx={coord.x}
                  cy={coord.y}
                  r={18}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => setHoveredIndex(idx)}
                />
              </g>
            );
          })}

          {chartData.xLabelIndices.map((idx) => {
            const coord = chartData.coords[idx];
            if (!coord) return null;
            return (
              <text
                key={`x-${idx}`}
                x={coord.x}
                y={chartData.height - 10}
                textAnchor="middle"
                className="fill-zinc-500 dark:fill-[#7D8796] text-[11px] font-mono tabular-nums"
              >
                {formatShortDate(coord.point.date)}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
