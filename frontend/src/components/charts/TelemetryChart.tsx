"use client";

import React, { useId, useMemo, useState } from "react";

export type ChartMetric = "latency" | "volume" | "cost" | "errors";

export interface TelemetryBucket {
  label: string;
  fullTime: string;
  count: number;
  avgLatency: number;
  cost: number;
  errors: number;
}

interface TelemetryChartProps {
  buckets: TelemetryBucket[];
  metric: ChartMetric;
  onMetricChange: (metric: ChartMetric) => void;
}

function buildLinearPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  return points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
}

function formatAxisTick(metric: ChartMetric, val: number): string {
  if (metric === "cost") return `$${(val / 1000).toFixed(4)}`;
  if (metric === "latency") return `${Math.round(val)}ms`;
  return String(Math.round(val));
}

const METRIC_META: Record<
  ChartMetric,
  { label: string; colorVar: string; unit: string }
> = {
  latency: { label: "Latency", colorVar: "--accent-rgb", unit: "ms" },
  volume: { label: "Volume", colorVar: "--mineral-rgb", unit: "req" },
  cost: { label: "Spend", colorVar: "--viridian-rgb", unit: "m$" },
  errors: { label: "Errors", colorVar: "--carmine-rgb", unit: "err" },
};

export function TelemetryChart({
  buckets,
  metric,
  onMetricChange,
}: TelemetryChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [pointerActive, setPointerActive] = useState(false);
  const titleId = useId();
  const descId = useId();
  const gradId = useId().replace(/:/g, "");

  const svgWidth = 640;
  const svgHeight = 196;
  const padLeft = 56;
  const padRight = 14;
  const padTop = 20;
  const padBottom = 14;

  const series = useMemo(() => {
    const meta = METRIC_META[metric];
    if (buckets.length === 0) {
      return {
        values: [] as number[],
        maxVal: 1,
        avgVal: 0,
        points: [] as { x: number; y: number }[],
        linePath: "",
        areaPath: "",
        ...meta,
      };
    }

    const values = buckets.map((b) =>
      metric === "latency"
        ? b.avgLatency
        : metric === "volume"
        ? b.count
        : metric === "cost"
        ? Number((b.cost * 1000).toFixed(4))
        : b.errors
    );
    const rawMax = Math.max(...values);
    const maxVal = rawMax > 0 ? rawMax : 1;
    const avgVal = values.reduce((a, b) => a + b, 0) / values.length;
    const usableW = svgWidth - padLeft - padRight;
    const usableH = svgHeight - padTop - padBottom;

    const points = values.map((val, idx) => {
      const x =
        values.length === 1
          ? padLeft + usableW / 2
          : padLeft + (idx / (values.length - 1)) * usableW;
      const y = padTop + usableH - (val / maxVal) * usableH;
      return { x, y };
    });

    const linePath = buildLinearPath(points);
    const baselineY = svgHeight - padBottom;
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY} L ${points[0].x.toFixed(1)} ${baselineY} Z`
        : "";

    return { values, maxVal, avgVal, points, linePath, areaPath, ...meta };
  }, [buckets, metric]);

  const activeBucket =
    activeIndex !== null && buckets[activeIndex] ? buckets[activeIndex] : null;
  const activePoint =
    activeIndex !== null && series.points[activeIndex] ? series.points[activeIndex] : null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (buckets.length === 0) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setPointerActive(false);
      setActiveIndex((prev) =>
        prev === null ? 0 : Math.min(buckets.length - 1, prev + 1)
      );
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setPointerActive(false);
      setActiveIndex((prev) =>
        prev === null ? buckets.length - 1 : Math.max(0, prev - 1)
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setPointerActive(false);
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setPointerActive(false);
      setActiveIndex(buckets.length - 1);
    } else if (e.key === "Escape") {
      setActiveIndex(null);
    }
  };

  const midBucket =
    buckets.length >= 3 ? buckets[Math.floor(buckets.length / 2)] : null;
  const lastBucket = buckets.length > 1 ? buckets[buckets.length - 1] : null;

  return (
    <div className="space-y-4">
      {/* Header + Metric Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ink">
              Latency &amp; Request Distribution
            </h2>
          </div>
          <p
            aria-live="polite"
            aria-atomic="true"
            className="text-xs text-ink-secondary mt-0.5 font-mono tabular-nums leading-relaxed"
          >
            {activeBucket
              ? `${activeBucket.fullTime} · ${activeBucket.avgLatency} ms · ${activeBucket.count} req · $${activeBucket.cost.toFixed(5)} · ${activeBucket.errors} err`
              : "Hover or focus chart (←/→) to inspect bucket telemetry"}
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart metric selector"
          className="inline-flex items-center border border-line-control bg-canvas rounded-[4px] p-0.5 text-[11px]"
        >
          {(["latency", "volume", "cost", "errors"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={metric === m}
              onClick={() => onMetricChange(m)}
              className={`px-2.5 py-1 rounded-[3px] font-medium transition-colors ${
                metric === m
                  ? "bg-primary-bg text-primary-fg"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {METRIC_META[m].label}
            </button>
          ))}
        </div>
      </div>

      {buckets.length > 0 ? (
        <div
          tabIndex={0}
          role="group"
          aria-roledescription="interactive telemetry chart"
          aria-label="Latency and Request Distribution chart. Use Left and Right arrow keys to inspect time buckets, Home or End for bounds, Escape to clear."
          onKeyDown={handleKeyDown}
          className="relative overflow-hidden border border-line bg-canvas/55 rounded-[3px] px-3 pt-3 pb-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {/* Floating bucket inspector badge aligned above right corner without shifting height */}
          {activeBucket && (
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-[2px] border border-line-strong bg-surface shadow-sm text-[10px] font-mono text-ink tabular-nums absolute top-2.5 right-3 pointer-events-none">
              <span
                className="w-1.5 h-1.5 rounded-[1px]"
                style={{ backgroundColor: `rgb(var(${series.colorVar}))` }}
                aria-hidden="true"
              />
              <span className="text-ink-muted">{activeBucket.label}</span>
              <span className="font-semibold">
                {metric === "latency"
                  ? `${activeBucket.avgLatency} ms`
                  : metric === "volume"
                  ? `${activeBucket.count} req`
                  : metric === "cost"
                  ? `$${activeBucket.cost.toFixed(5)}`
                  : `${activeBucket.errors} err`}
              </span>
            </div>
          )}

          <svg
            key={metric}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-labelledby={titleId}
            aria-describedby={descId}
            className="w-full h-48"
            onMouseLeave={() => {
              if (pointerActive) setActiveIndex(null);
            }}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={`rgb(var(${series.colorVar}))`}
                  stopOpacity="0.18"
                />
                <stop
                  offset="100%"
                  stopColor={`rgb(var(${series.colorVar}))`}
                  stopOpacity="0.0"
                />
              </linearGradient>
            </defs>

            <title id={titleId}>
              {METRIC_META[metric].label} telemetry series across {buckets.length} chronological buckets
            </title>
            <desc id={descId}>
              Peak value {metric === "cost" ? `$${(series.maxVal / 1000).toFixed(5)}` : `${series.maxVal} ${series.unit}`}.
            </desc>

            {/* Y-axis scale ticks & horizontal hairline gridlines */}
            {[
              { ratio: 0, val: series.maxVal },
              { ratio: 0.5, val: series.maxVal * 0.5 },
              { ratio: 1, val: 0 },
            ].map((tick, i) => {
              const y = padTop + (svgHeight - padTop - padBottom) * tick.ratio;
              return (
                <g key={i}>
                  <text
                    x={padLeft - 8}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--text-muted)"
                    fontSize="9.5"
                    fontFamily="var(--font-geist-mono), monospace"
                  >
                    {formatAxisTick(metric, tick.val)}
                  </text>
                  <line
                    x1={padLeft}
                    x2={svgWidth - padRight}
                    y1={y}
                    y2={y}
                    stroke="var(--border-subtle)"
                    strokeDasharray={tick.ratio === 1 ? undefined : "3 3"}
                    strokeWidth="1"
                  />
                </g>
              );
            })}

            {/* Restrained mineral wash */}
            {series.areaPath && (
              <path d={series.areaPath} fill={`url(#${gradId})`} />
            )}

            {/* Sharp architectural stroke */}
            {series.linePath && (
              <path
                d={series.linePath}
                fill="none"
                stroke={`rgb(var(${series.colorVar}))`}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                pathLength={100}
                className="animate-draw-path"
              />
            )}

            {/* Vertical inspection hairline */}
            {activePoint && (
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={padTop}
                y2={svgHeight - padBottom}
                stroke="var(--border-strong)"
                strokeWidth="1"
              />
            )}

            {/* Interactive hit zones + plotted markers */}
            {series.points.map((pt, idx) => {
              const isSelected = activeIndex === idx;
              const sliceW =
                series.points.length > 1
                  ? (svgWidth - padLeft - padRight) / (series.points.length - 1)
                  : svgWidth;
              return (
                <g key={idx}>
                  <rect
                    x={pt.x - sliceW / 2}
                    y={0}
                    width={Math.max(20, sliceW)}
                    height={svgHeight}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => {
                      setPointerActive(true);
                      setActiveIndex(idx);
                    }}
                    onClick={() => {
                      setPointerActive(false);
                      setActiveIndex(idx);
                    }}
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 4.5 : 2.6}
                    fill={
                      isSelected
                        ? `rgb(var(${series.colorVar}))`
                        : "var(--bg-surface)"
                    }
                    stroke={`rgb(var(${series.colorVar}))`}
                    strokeWidth="1.75"
                    className="pointer-events-none"
                  />
                </g>
              );
            })}
          </svg>

          {/* Scale footer with start / midpoint / end time labels */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-ink-muted pt-2 border-t border-line tabular-nums">
            <span>{buckets[0]?.label}</span>
            {midBucket && <span className="hidden sm:inline">{midBucket.label}</span>}
            <div className="flex items-center gap-3">
              {lastBucket && <span>{lastBucket.label}</span>}
              <span className="text-ink-secondary">
                Mean:{" "}
                <strong className="text-ink font-medium">
                  {metric === "cost"
                    ? `$${(series.avgVal / 1000).toFixed(5)}`
                    : `${Math.round(series.avgVal)} ${series.unit}`}
                </strong>
                {" · "}Peak:{" "}
                <strong className="text-ink font-medium">
                  {metric === "cost"
                    ? `$${(series.maxVal / 1000).toFixed(5)}`
                    : `${series.maxVal} ${series.unit}`}
                </strong>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-48 border border-dashed border-line rounded-[3px] flex flex-col items-center justify-center text-xs text-ink-muted bg-canvas/40 px-4 text-center">
          <span>
            No telemetry buckets recorded in the selected time window.
          </span>
        </div>
      )}
    </div>
  );
}
