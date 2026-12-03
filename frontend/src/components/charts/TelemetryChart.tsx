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

  const svgWidth = 640;
  const svgHeight = 180;
  const padX = 14;
  const padY = 18;

  const series = useMemo(() => {
    const meta = METRIC_META[metric];
    if (buckets.length === 0) {
      return {
        values: [] as number[],
        maxVal: 1,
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
    const maxVal = Math.max(metric === "errors" ? 1 : 0.0001, ...values);
    const usableW = svgWidth - padX * 2;
    const usableH = svgHeight - padY * 2;

    const points = values.map((val, idx) => {
      const x =
        values.length === 1
          ? svgWidth / 2
          : padX + (idx / (values.length - 1)) * usableW;
      const y = padY + usableH - (val / maxVal) * usableH;
      return { x, y };
    });

    const linePath = buildLinearPath(points);
    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${svgHeight - 6} L ${points[0].x.toFixed(1)} ${svgHeight - 6} Z`
        : "";

    return { values, maxVal, points, linePath, areaPath, ...meta };
  }, [buckets, metric]);

  const activeBucket =
    activeIndex !== null && buckets[activeIndex] ? buckets[activeIndex] : null;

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

  return (
    <div className="space-y-4">
      {/* Header + Metric Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            Latency &amp; Request Distribution
          </h2>
          <p
            aria-live="polite"
            aria-atomic="true"
            className="text-xs text-ink-secondary mt-0.5 font-mono tabular-nums"
          >
            {activeBucket
              ? `${activeBucket.fullTime} · ${activeBucket.avgLatency} ms · ${activeBucket.count} req · $${activeBucket.cost.toFixed(5)} · ${activeBucket.errors} err`
              : "Chronological telemetry across captured traces"}
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart metric selector"
          className="inline-flex items-center border border-line-control bg-canvas rounded p-0.5 text-[11px]"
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
          className="relative overflow-hidden border border-line bg-canvas/55 px-3.5 pt-3 pb-2.5"
        >
          <svg
            key={metric}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-labelledby={titleId}
            aria-describedby={descId}
            className="w-full h-44"
            onMouseLeave={() => {
              if (pointerActive) setActiveIndex(null);
            }}
          >
            <title id={titleId}>
              {METRIC_META[metric].label} telemetry series across {buckets.length} chronological buckets
            </title>
            <desc id={descId}>
              Peak value {metric === "cost" ? `$${(series.maxVal / 1000).toFixed(5)}` : `${series.maxVal} ${series.unit}`}.
            </desc>

            {/* Horizontal baseline gridlines */}
            {[0.18, 0.5, 0.85].map((pct, i) => {
              const y = padY + (svgHeight - padY * 2) * pct;
              return (
                <line
                  key={i}
                  x1={padX}
                  x2={svgWidth - padX}
                  y1={y}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}

            {/* Restrained flat area wash */}
            {series.areaPath && (
              <path
                d={series.areaPath}
                fill={`rgb(var(${series.colorVar}) / 0.09)`}
              />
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
            {activeIndex !== null && series.points[activeIndex] && (
              <line
                x1={series.points[activeIndex].x}
                x2={series.points[activeIndex].x}
                y1={8}
                y2={svgHeight - 6}
                stroke="var(--border-strong)"
                strokeWidth="1"
              />
            )}

            {/* Interactive hit zones + plotted markers */}
            {series.points.map((pt, idx) => {
              const isSelected = activeIndex === idx;
              const sliceW =
                series.points.length > 1
                  ? (svgWidth - padX * 2) / (series.points.length - 1)
                  : svgWidth;
              return (
                <g key={idx}>
                  <rect
                    x={pt.x - sliceW / 2}
                    y={0}
                    width={Math.max(24, sliceW)}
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
                    r={isSelected ? 4.5 : 2.8}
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

          {/* Scale footer */}
          <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted pt-2 border-t border-line tabular-nums">
            <span>{buckets[0]?.label}</span>
            <span>
              Peak:{" "}
              <strong className="text-ink font-medium">
                {metric === "cost"
                  ? `$${(series.maxVal / 1000).toFixed(5)}`
                  : `${series.maxVal} ${series.unit}`}
              </strong>
            </span>
            <span>{buckets[buckets.length - 1]?.label}</span>
          </div>

          {/* Screen-reader accessible fallback table */}
          <div className="sr-only overflow-hidden w-px h-px">
            <table>
              <caption>Chronological telemetry buckets</caption>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Requests</th>
                  <th>Avg Latency (ms)</th>
                  <th>Spend (USD)</th>
                  <th>Errors</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((b, idx) => (
                  <tr key={idx}>
                    <td>{b.fullTime}</td>
                    <td>{b.count}</td>
                    <td>{b.avgLatency}</td>
                    <td>${b.cost.toFixed(5)}</td>
                    <td>{b.errors}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="h-44 border border-line bg-canvas/55 flex items-center justify-center text-xs text-ink-muted">
          No trace telemetry series available yet.
        </div>
      )}
    </div>
  );
}
