"use client";

import { useEffect, useRef, useState } from "react";
import { buildChart, type SeriesPt } from "@/lib/chart";
import { METRIC_META } from "@/lib/metrics";
import { fmtDate } from "@/lib/format";
import type { Metric } from "@/lib/types";

const MONO = "var(--font-mono)";

// Chart height by available width. The SVG renders 1 unit = 1 CSS px, so these
// are real pixels on every device.
function heightFor(width: number) {
  if (width < 420) return 300;
  if (width < 720) return 320;
  return 340;
}

export function WeatherChart({ series, metric }: { series: SeriesPt[]; metric: Metric }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0].contentRect.width);
      if (w > 0) setWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const m = METRIC_META[metric];
  const height = heightFor(width || 760);
  const chart = width > 0 ? buildChart(series, { ...m, width, height }) : null;

  function locate(clientX: number) {
    const svg = svgRef.current;
    if (!svg || !chart) return;
    const rect = svg.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * width;
    let best = 0, bd = Infinity;
    chart.pts.forEach((p, i) => {
      const dd = Math.abs(p.x - px);
      if (dd < bd) { bd = dd; best = i; }
    });
    setHover(best);
  }

  if (width > 0 && !chart) {
    return (
      <div ref={wrapRef} style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)", fontSize: 14 }}>
        No data for this metric.
      </div>
    );
  }

  const hp = hover != null && chart ? chart.pts[hover] : null;
  const boxW = 176, boxH = 98;
  const bx = hp ? Math.max(6, Math.min(hp.x > width / 2 ? hp.x - boxW - 14 : hp.x + 14, width - boxW - 6)) : 0;
  const by = hp && chart ? Math.max(chart.padT, Math.min(hp.y - boxH / 2, height - chart.padB - boxH)) : 0;
  const rows = hp
    ? [
        { label: "Max", value: hp.max != null ? `${hp.max.toFixed(m.dec)} ${m.unit}` : "--", bold: false },
        { label: "Avg", value: `${hp.avg.toFixed(m.dec)} ${m.unit}`, bold: true },
        { label: "Min", value: hp.min != null ? `${hp.min.toFixed(m.dec)} ${m.unit}` : "--", bold: false },
      ]
    : [];

  return (
    <div ref={wrapRef} style={{ width: "100%" }}>
      {chart && (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          onPointerDown={(e) => locate(e.clientX)}
          onPointerMove={(e) => locate(e.clientX)}
          onPointerLeave={() => setHover(null)}
          onPointerCancel={() => setHover(null)}
          style={{ display: "block", userSelect: "none", touchAction: "pan-y", fontFamily: "var(--font-sans)" }}
        >
          <path d={chart.grid} stroke="var(--grid)" strokeWidth={1} fill="none" />
          {chart.band && <path d={chart.band} fill={m.color} fillOpacity={0.09} />}
          {chart.minLine && <path d={chart.minLine} stroke={m.color} strokeOpacity={0.32} strokeWidth={1.3} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
          {chart.maxLine && <path d={chart.maxLine} stroke={m.color} strokeOpacity={0.32} strokeWidth={1.3} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
          <path d={chart.line} stroke={m.color} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={chart.lastX} cy={chart.lastY} r={3.5} fill={m.color} stroke="var(--surface)" strokeWidth={1.5} />
          {chart.yTicks.map((tk, i) => (
            <text key={i} x={chart.padL - 10} y={tk.ty} textAnchor="end" fontSize={11.5} fontFamily={MONO} fill="var(--axis)">
              {tk.label}
            </text>
          ))}
          {chart.xTicks.map((tk, i) => (
            <text key={i} x={tk.x} y={height - 9} textAnchor="middle" fontSize={11.5} fontFamily={MONO} fill="var(--axis)">
              {tk.label}
            </text>
          ))}

          {hp && (
            <g>
              <line x1={hp.x} y1={chart.padT} x2={hp.x} y2={height - chart.padB} stroke={m.color} strokeOpacity={0.4} strokeDasharray="4 3" />
              {hp.yMax != null && <circle cx={hp.x} cy={hp.yMax} r={3.5} fill={m.color} fillOpacity={0.55} />}
              {hp.yMin != null && <circle cx={hp.x} cy={hp.yMin} r={3.5} fill={m.color} fillOpacity={0.55} />}
              <circle cx={hp.x} cy={hp.y} r={5} fill={m.color} stroke="var(--surface)" strokeWidth={1.8} />

              <rect x={bx} y={by} width={boxW} height={boxH} rx={10} fill="var(--surface)" fillOpacity={0.97} stroke="var(--border)" />
              <text x={bx + 14} y={by + 23} fontSize={12} fill="var(--text-3)">{fmtDate(hp.bucket)}</text>
              {rows.map((r, i) => (
                <g key={i}>
                  <text x={bx + 14} y={by + 46 + i * 19} fontSize={12.5} fill="var(--text-2)">{r.label}</text>
                  <text x={bx + boxW - 14} y={by + 46 + i * 19} textAnchor="end" fontSize={13.5} fontFamily={MONO} fontWeight={r.bold ? 700 : 500} fill={r.bold ? m.color : "var(--text)"}>
                    {r.value}
                  </text>
                </g>
              ))}
            </g>
          )}
        </svg>
      )}
      {!chart && <div style={{ height }} />}
    </div>
  );
}
