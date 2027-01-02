import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Flame } from 'lucide-react';
import {
  formatMoney,
  formatShortDate,
  type CurrencyCode,
  type WeeklyBurnRateResult,
} from '../../core';

interface BurnRateChartProps {
  data: WeeklyBurnRateResult;
  currencyCode?: CurrencyCode;
}

export function BurnRateChart({ data, currencyCode = 'PHP' }: BurnRateChartProps) {
  const fmt = (
    c: number,
    opts?: { showSign?: boolean; omitDecimalsIfZero?: boolean }
  ) => formatMoney(c, currencyCode, opts);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const width = 520;
  const height = 142;
  const padL = 16;
  const padR = 16;
  const padT = 14;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxY = Math.max(
    10000,
    data.plannedBudgetCents,
    ...data.points.map((p) => Math.max(p.actualCumulativeCents, p.plannedCumulativeCents))
  );

  const xFor = (i: number) =>
    padL + (i / Math.max(1, data.points.length - 1)) * plotW;
  const yFor = (cents: number) => padT + plotH - (cents / maxY) * plotH;

  const plannedPath = data.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.plannedCumulativeCents).toFixed(1)}`)
    .join(' ');

  const elapsedPoints = data.points.filter((p) => !p.isFuture);
  const actualPath = elapsedPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i).toFixed(1)} ${yFor(p.actualCumulativeCents).toFixed(1)}`)
    .join(' ');

  const areaPath =
    elapsedPoints.length > 0
      ? `${actualPath} L ${xFor(elapsedPoints.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const strokeColor =
    data.status === 'RED_OVER'
      ? '#E11D48'
      : data.status === 'AMBER_WARNING'
        ? '#F59E0B'
        : 'var(--ws-accent, #10B981)';

  const fillColor =
    data.status === 'RED_OVER'
      ? 'rgba(225, 29, 72, 0.12)'
      : data.status === 'AMBER_WARNING'
        ? 'rgba(245, 158, 11, 0.14)'
        : 'var(--ws-accent-soft, rgba(16, 185, 129, 0.13))';

  const activePoint =
    selectedIdx !== null
      ? data.points[selectedIdx]
      : elapsedPoints[elapsedPoints.length - 1] ?? data.points[0];

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <section
      style={{
        backgroundColor: 'var(--ws-surface)',
        borderColor: 'var(--ws-border)',
      }}
      className="h-full rounded-2xl border p-5 shadow-2xs flex flex-col justify-between gap-3"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--ws-text)' }}>
            Weekly Spending Pace
          </h2>
          <p className="text-xs" style={{ color: 'var(--ws-text-muted)' }}>
            Cumulative spend compared to planned pace
          </p>
        </div>
        <span
          style={
            data.status !== 'RED_OVER' && data.status !== 'AMBER_WARNING'
              ? {
                  backgroundColor: 'var(--ws-accent-soft)',
                  color: 'var(--ws-accent-text)',
                }
              : undefined
          }
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            data.status === 'RED_OVER'
              ? 'bg-rose-500/15 text-rose-500'
              : data.status === 'AMBER_WARNING'
                ? 'bg-amber-500/15 text-amber-500'
                : ''
          }`}
        >
          {data.status === 'RED_OVER' ? (
            <Flame className="h-3 w-3 shrink-0" />
          ) : data.status === 'AMBER_WARNING' ? (
            <AlertTriangle className="h-3 w-3 shrink-0" />
          ) : (
            <CheckCircle2 className="h-3 w-3 shrink-0" />
          )}
          {data.status === 'RED_OVER'
            ? 'Over cap'
            : data.status === 'AMBER_WARNING'
              ? 'Amber pace'
              : 'On track'}
        </span>
      </div>

      {/* Selected Day Readout */}
      {activePoint && (
        <div
          style={{ backgroundColor: 'var(--ws-surface-muted)' }}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs"
        >
          <span className="font-semibold" style={{ color: 'var(--ws-text)' }}>
            {formatShortDate(activePoint.dateKey)}
            {activePoint.isFuture ? ' (projected cap)' : ` · Day ${activePoint.dayIndex}`}
          </span>
          <div className="flex items-center gap-3 tabular-nums">
            {!activePoint.isFuture && (
              <span className="font-bold" style={{ color: strokeColor }}>
                Actual: {fmt(activePoint.actualCumulativeCents, { omitDecimalsIfZero: true })}
              </span>
            )}
            <span className="font-semibold" style={{ color: 'var(--ws-text-muted)' }}>
              Cap: {fmt(activePoint.plannedCumulativeCents, { omitDecimalsIfZero: true })}
            </span>
          </div>
        </div>
      )}

      {/* SVG Curve */}
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-h-40 overflow-visible">
        {/* Horizontal guide lines */}
        {[0, 0.5, 1].map((ratio) => {
          const y = padT + plotH * (1 - ratio);
          return (
            <line
              key={ratio}
              x1={padL}
              y1={y}
              x2={width - padR}
              y2={y}
              stroke="var(--ws-border, #E4E4E7)"
              strokeWidth="1"
            />
          );
        })}

        {/* Planned ceiling dashed line */}
        <path
          d={plannedPath}
          fill="none"
          stroke="#94A3B8"
          strokeWidth="2"
          strokeDasharray="5 4"
        />

        {/* Actual cumulative shaded area & curve */}
        {areaPath && <path d={areaPath} fill={fillColor} />}
        {actualPath && (
          <path
            d={actualPath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Interactive day points + X labels */}
        {data.points.map((pt, i) => {
          const cx = xFor(i);
          const cy = yFor(
            pt.isFuture ? pt.plannedCumulativeCents : pt.actualCumulativeCents
          );
          const isSelected = activePoint?.dateKey === pt.dateKey;

          return (
            <g
              key={pt.dateKey}
              onClick={() => setSelectedIdx(i)}
              className="cursor-pointer"
            >
              <rect
                x={cx - 18}
                y={padT}
                width={36}
                height={plotH + 22}
                fill="transparent"
              />
              {!pt.isFuture && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 5 : 3.5}
                  fill="#FFFFFF"
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 3 : 2}
                />
              )}
              <text
                x={cx}
                y={height - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight={isSelected ? '700' : '500'}
                fill={isSelected ? '#0F172A' : '#94A3B8'}
              >
                {dayNames[i] ?? `D${i + 1}`}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend & trajectory banner */}
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: strokeColor }}
            />
            Actual
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-0.5 w-3 border-t-2 border-dashed border-slate-400" />
            Planned cap
          </span>
        </div>
        <span className="font-semibold tabular-nums">
          Week cap: {fmt(data.plannedBudgetCents, { omitDecimalsIfZero: true })}
        </span>
      </div>

      <div
        className={`rounded-2xl px-3 py-2 text-xs font-medium ${
          data.status === 'RED_OVER'
            ? 'bg-rose-50 text-rose-800 border border-rose-200'
            : data.status === 'AMBER_WARNING'
              ? 'bg-amber-50 text-amber-900 border border-amber-200'
              : 'bg-slate-50 text-slate-600'
        }`}
      >
        {data.summaryText}
      </div>
    </section>
  );
}
