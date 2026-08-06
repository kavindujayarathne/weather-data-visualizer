"use client";

import { useEffect, useState } from "react";
import type { PublicProfile, Metric } from "@/lib/types";
import type { SeriesPt } from "@/lib/chart";
import { METRIC_META, PRIMARY_METRICS } from "@/lib/metrics";
import { fmtDate, fmtDateShort, fmtNum } from "@/lib/format";
import { cardTitle, dataFigure, display, microLabel, sectionLabel, sinhala } from "@/lib/typography";
import { LkMap } from "./LkMap";
import { WeatherChart } from "./WeatherChart";

const n2 = (i: number) => String(i + 1).padStart(2, "0");

export function Dashboard({ profiles }: { profiles: PublicProfile[] }) {
  const [slug, setSlug] = useState(profiles[0]?.slug ?? "");
  const [metric, setMetric] = useState<Metric>("temperature");
  const [range, setRange] = useState<"season" | "recent">("season");
  const [series, setSeries] = useState<SeriesPt[]>([]);

  const sel = profiles.find((p) => p.slug === slug) ?? profiles[0];
  const idx = sel ? profiles.indexOf(sel) : 0;

  const froms = profiles.map((p) => p.observed_from).filter(Boolean) as string[];
  const tos = profiles.map((p) => p.observed_to).filter(Boolean) as string[];
  const archiveRange =
    froms.length && tos.length
      ? `${fmtDate(froms.reduce((a, b) => (a < b ? a : b)))} - ${fmtDate(tos.reduce((a, b) => (a > b ? a : b)))}`
      : "";

  useEffect(() => {
    if (!sel) return;
    let params = `metric=${metric}`;
    if (range === "recent" && sel.observed_to) {
      const toIso = new Date(sel.observed_to).toISOString();
      const fromIso = new Date(new Date(sel.observed_to).getTime() - 30 * 864e5).toISOString();
      params += `&from=${encodeURIComponent(fromIso)}&to=${encodeURIComponent(toIso)}`;
    }
    let live = true;
    fetch(`/api/profiles/${sel.slug}/analytics?${params}`)
      .then((r) => r.json())
      .then((d) => { if (live) setSeries(d.points ?? []); })
      .catch(() => { if (live) setSeries([]); });
    return () => { live = false; };
  }, [sel, metric, range]);

  if (!sel) return null;

  const md = METRIC_META[metric];
  const heroLabel = sel.location_label ?? sel.name;
  const heroSinhala = sel.location_label_si;

  let peakV = -Infinity, peakD = "", lowV = Infinity, lowD = "";
  series.forEach((pt) => {
    if (pt.max != null && pt.max > peakV) { peakV = pt.max; peakD = pt.bucket; }
    if (pt.min != null && pt.min < lowV) { lowV = pt.min; lowD = pt.bucket; }
  });
  const hasExtremes = series.length > 0 && isFinite(peakV) && isFinite(lowV);
  const dispPeak = hasExtremes ? md.toDisplay(peakV) : null;
  const dispLow = hasExtremes ? md.toDisplay(lowV) : null;
  const dispRange = dispPeak != null && dispLow != null ? dispPeak - dispLow : null;
  // Baseline = the other profiles, weighted by how many readings each contributes,
  // so a 19-reading profile cannot pull it as hard as a 5,000-reading one.
  const peers = md.avgField
    ? profiles.filter((p) => p.slug !== sel.slug && p[md.avgField!] != null && p.reading_count > 0)
    : [];
  const netWeight = peers.reduce((sum, p) => sum + p.reading_count, 0);
  const netAvg = netWeight
    ? peers.reduce((sum, p) => sum + (p[md.avgField!] as number) * p.reading_count, 0) / netWeight
    : null;
  const myAvg = md.avgField ? (sel[md.avgField] as number | null) : null;
  const netDelta = myAvg != null && netAvg != null ? md.toDisplay(myAvg) - md.toDisplay(netAvg) : null;

  return (
    <main className="mx-auto grid max-w-[1240px] grid-cols-1 items-start gap-6 px-4 pb-10 pt-6 lg:grid-cols-[320px_1fr] lg:gap-7 lg:px-9">
      {/* Content (first in DOM = shown first on mobile) */}
      <div className="flex min-w-0 flex-col gap-6 lg:col-start-2 lg:row-start-1">
        {/* Hero */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <div style={{ fontSize: 12.5, letterSpacing: "1.6px", color: "var(--accent)", fontWeight: 600 }}>PROFILE {n2(idx)}</div>
            <h1 style={{ ...display, fontSize: "clamp(30px, 6vw, 44px)", margin: 0, letterSpacing: "-0.01em" }}>{heroLabel}</h1>
            {heroSinhala && (
              <span style={{ ...sinhala, fontSize: "clamp(16px, 2.6vw, 22px)", color: "var(--text-3)" }}>{heroSinhala}</span>
            )}
          </div>
          <div style={{ fontSize: 14, color: "var(--text-2)", marginTop: 8 }}>
            {fmtDate(sel.observed_from)} - {fmtDate(sel.observed_to)}
            {sel.latitude != null && ` · ${sel.latitude.toFixed(2)}°N, ${sel.longitude?.toFixed(2)}°E`} · {sel.reading_count.toLocaleString()} records
          </div>
          <div
            className="inline-flex"
            style={{ fontSize: 12, letterSpacing: "1.2px", color: "var(--overline)", fontWeight: 600, border: "1px solid var(--border-strong)", borderRadius: 999, padding: "7px 14px", whiteSpace: "nowrap", marginTop: 14 }}
          >
            VIEW-ONLY · DOWNLOADS DISABLED
          </div>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PRIMARY_METRICS.map((k, i) => {
            const m = METRIC_META[k];
            const raw = m.avgField ? (sel[m.avgField] as number | null) : null;
            return (
              <StatTile
                key={k}
                label={m.name}
                value={raw != null ? fmtNum(m.toDisplay(raw), m.dec) : "--"}
                unit={m.unit}
                hero={i === 0}
              />
            );
          })}
        </div>

        {/* Chart card */}
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "22px 20px" }}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 gap-1.5 overflow-x-auto" style={{ scrollbarWidth: "none" }}>
              {PRIMARY_METRICS.map((k) => {
                const active = k === metric;
                return (
                  <button
                    key={k}
                    onClick={() => setMetric(k)}
                    className="shrink-0 whitespace-nowrap"
                    style={{
                      fontFamily: "inherit", fontSize: 14, fontWeight: 600, borderRadius: 999, cursor: "pointer",
                      minHeight: 34, padding: "0 15px",
                      display: "inline-flex", alignItems: "center", justifyContent: "center",
                      background: active ? "var(--sel-bg)" : "transparent",
                      color: active ? "var(--sel-fg)" : "var(--text-2)",
                      border: `1px solid ${active ? "var(--sel-bd)" : "var(--border-strong)"}`,
                    }}
                  >
                    {METRIC_META[k].tab}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-1 self-start" style={{ background: "var(--surface-alt)", borderRadius: 999, padding: 2 }}>
              {(["season", "recent"] as const).map((r) => {
                const active = r === range;
                return (
                  <button
                    key={r}
                    onClick={() => setRange(r)}
                    style={{
                      fontFamily: "inherit", fontSize: 13, fontWeight: 600, borderRadius: 999, cursor: "pointer", border: "none",
                      minHeight: 30, padding: "0 15px",
                      display: "inline-flex", alignItems: "center", justifyContent: "center",
                      background: active ? "var(--surface)" : "transparent",
                      color: active ? "var(--text)" : "var(--overline)",
                      textTransform: "capitalize",
                    }}
                  >
                    {r}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4" style={{ margin: "18px 0 4px" }}>
            <div style={cardTitle}>{md.name} · {range === "recent" ? "recent" : "season archive"}</div>
            <div style={{ fontSize: 13.5, color: "var(--text-3)" }}>{sel.name} · {md.unit} · avg with min-max</div>
          </div>
          <WeatherChart series={series} metric={metric} />
        </div>

        {/* Selected metric in context */}
        <div>
          <div style={{ ...sectionLabel, margin: "2px 0 10px" }}>{md.name} · in context</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <ContextCard label="Peak" value={fmtNum(dispPeak, md.dec)} unit={md.unit} sub={hasExtremes ? fmtDateShort(peakD) : "--"} accent />
            <ContextCard label="Low" value={fmtNum(dispLow, md.dec)} unit={md.unit} sub={hasExtremes ? fmtDateShort(lowD) : "--"} />
            <ContextCard label="Range" value={fmtNum(dispRange, md.dec)} unit={md.unit} sub="highest - lowest" />
            <ContextCard label="Vs network" value={netDelta != null ? `${netDelta >= 0 ? "+" : ""}${fmtNum(netDelta, md.dec)}` : "--"} unit={md.unit} sub={`vs ${peers.length} other stations`} />
          </div>
        </div>
      </div>

      {/* Rail (left on desktop, after content on mobile) */}
      <aside className="flex flex-col gap-5 lg:col-start-1 lg:row-start-1">
        <div>
          <div style={{ ...sectionLabel, margin: "2px 2px 10px" }}>Data profiles</div>
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: 6, maxHeight: 440, overflowY: "auto" }}>
            {profiles.map((p) => {
              const active = p.slug === slug;
              return (
                <div
                  key={p.slug}
                  onClick={() => setSlug(p.slug)}
                  className="flex items-center justify-between"
                  style={{ padding: "12px 12px", borderRadius: 10, cursor: "pointer", background: active ? "var(--surface-alt)" : "transparent" }}
                >
                  <div style={{ minWidth: 0, marginRight: 8, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    <span style={{ fontSize: 15, fontWeight: 600, color: active ? "var(--text)" : "var(--text-2)" }}>{p.name}</span>
                    {p.location_label && <span style={{ fontSize: 14, color: "var(--text-3)" }}> · {p.location_label}</span>}
                  </div>
                  <div style={{ ...dataFigure, fontSize: 14, flexShrink: 0, color: active ? "var(--accent)" : "var(--text)" }}>{fmtNum(p.avg_temperature, 1)}°</div>
                </div>
              );
            })}
          </div>
        </div>
        <div>
          <div style={{ ...sectionLabel, margin: "2px 2px 10px" }}>Station network</div>
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "16px 16px 10px" }}>
            <LkMap stations={profiles} selected={slug} onSelect={setSlug} width={272} height={236} />
            <div style={{ fontSize: 12.5, color: "var(--text-faint)", padding: "10px 2px 6px" }}>Archive · {archiveRange}</div>
          </div>
        </div>
      </aside>
    </main>
  );
}

function ContextCard({ label, value, unit, sub, accent }: { label: string; value: string; unit: string; sub: string; accent?: boolean }) {
  return (
    <div className="min-w-0" style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 18px" }}>
      <div style={{ ...microLabel, color: "var(--overline)" }}>{label}</div>
      <div className="flex items-baseline gap-1" style={{ marginTop: 8, minWidth: 0 }}>
        <div style={{ ...dataFigure, fontSize: 24, fontWeight: 700, color: accent ? "var(--accent)" : "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{value}</div>
        <div style={{ fontSize: 13, color: "var(--text-3)", flexShrink: 0 }}>{unit}</div>
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 5 }}>{sub}</div>
    </div>
  );
}

function StatTile({ label, value, unit, hero }: { label: string; value: string; unit: string; hero?: boolean }) {
  return (
    <div
      className="min-w-0"
      style={{
        background: hero ? "var(--tile-hero-bg)" : "var(--surface)",
        color: hero ? "var(--tile-hero-fg)" : undefined,
        border: "1px solid var(--border)",
        borderRadius: 14,
        padding: "20px 22px",
      }}
    >
      <div style={{ ...microLabel, color: hero ? undefined : "var(--overline)", opacity: hero ? 0.6 : 1 }}>{label}</div>
      <div className="flex items-baseline gap-1" style={{ marginTop: 10, minWidth: 0 }}>
        <div style={{ ...dataFigure, fontSize: hero ? 34 : 28, fontWeight: 700, lineHeight: 1.05, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{value}</div>
        <div style={{ fontSize: 14, color: hero ? undefined : "var(--text-3)", opacity: hero ? 0.7 : 1, flexShrink: 0 }}>{unit}</div>
      </div>
      <div style={{ fontSize: 13, color: hero ? undefined : "var(--text-3)", opacity: hero ? 0.65 : 1, marginTop: 9 }}>season average</div>
    </div>
  );
}
