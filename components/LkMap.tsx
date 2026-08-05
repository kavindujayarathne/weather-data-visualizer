"use client";

import geo from "@/lib/lk-geo.json";
import { sinhalaName } from "@/lib/locations";

interface Station {
  slug: string;
  name: string;
  location_label?: string | null;
  latitude: number | null;
  longitude: number | null;
}

const RINGS = (geo as { rings: number[][][] }).rings;

// Nudge markers that share (almost) a location so they stay individually visible.
function place(stations: Station[]) {
  const pts = stations.filter((s) => s.latitude != null && s.longitude != null);
  const groups = new Map<string, Station[]>();
  for (const s of pts) {
    const key = `${s.latitude!.toFixed(2)},${s.longitude!.toFixed(2)}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(s);
  }
  const out: (Station & { dLat: number; dLon: number })[] = [];
  for (const g of groups.values()) {
    if (g.length === 1) out.push({ ...g[0], dLat: g[0].latitude!, dLon: g[0].longitude! });
    else {
      const r = 0.16;
      g.forEach((s, i) => {
        const a = (2 * Math.PI * i) / g.length;
        out.push({ ...s, dLat: s.latitude! + r * Math.cos(a), dLon: s.longitude! + r * Math.sin(a) });
      });
    }
  }
  return out;
}

export function LkMap({
  stations,
  selected,
  onSelect,
  width = 260,
  height = 250,
}: {
  stations: Station[];
  selected: string;
  onSelect: (slug: string) => void;
  width?: number;
  height?: number;
}) {
  const pad = 24;
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  RINGS.forEach((r) => r.forEach(([x, y]) => { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }));
  const s = Math.min((width - 2 * pad) / (b - a), (height - 2 * pad) / (d - c));
  const ox = (width - s * (b - a)) / 2, oy = (height - s * (d - c)) / 2;
  const proj = (lon: number, lat: number): [number, number] => [ox + (lon - a) * s, oy + (d - lat) * s];
  const path = RINGS.map((r) => "M" + r.map(([lon, lat]) => proj(lon, lat).map((v) => v.toFixed(1)).join(",")).join("L") + "Z").join("");

  const pts = place(stations);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ display: "block", userSelect: "none", fontFamily: "var(--font-sans)" }}>
      <path d={path} fill="var(--map-land)" stroke="var(--map-coast)" strokeWidth={1} strokeLinejoin="round" />
      {pts.map((st) => {
        const [x, y] = proj(st.dLon, st.dLat);
        const isSel = st.slug === selected;
        const color = "var(--accent)";
        const left = st.dLon < 80.6;
        const label = st.location_label ?? st.name;
        const si = sinhalaName(st.location_label);
        return (
          <g key={st.slug} style={{ cursor: "pointer" }} onClick={() => onSelect(st.slug)}>
            <title>{label}</title>
            <circle cx={x} cy={y} r={12} fill="transparent" />
            {isSel && <circle cx={x} cy={y} r={8.5} fill={color} fillOpacity={0.22} />}
            <circle cx={x} cy={y} r={isSel ? 4 : 3} fill={isSel ? color : "var(--map-ink)"} stroke="var(--map-halo)" strokeWidth={1.4} />
            {isSel && (
              <>
                <text x={left ? x - 9 : x + 9} y={si ? y : y + 3.5} textAnchor={left ? "end" : "start"} fontSize={11} fontWeight={700} fill={color}>
                  {label}
                </text>
                {si && (
                  <text x={left ? x - 9 : x + 9} y={y + 12} textAnchor={left ? "end" : "start"} fontSize={9.5} fontFamily="var(--font-sinhala)" fill="var(--map-label)">
                    {si}
                  </text>
                )}
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}
