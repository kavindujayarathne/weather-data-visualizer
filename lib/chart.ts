import { format, parseISO } from "date-fns";

export interface SeriesPt {
  bucket: string;
  avg: number | null;
  min: number | null;
  max: number | null;
}

export interface ChartPoint {
  x: number;
  y: number;
  yMin: number | null;
  yMax: number | null;
  avg: number;
  min: number | null;
  max: number | null;
  bucket: string;
}

export interface BuiltChart {
  grid: string;
  band: string;
  minLine: string;
  maxLine: string;
  area: string;
  line: string;
  yTicks: { ty: number; label: string }[];
  xTicks: { x: number; label: string }[];
  pts: ChartPoint[];
  padL: number;
  padR: number;
  padT: number;
  padB: number;
  lastX: number;
  lastY: number;
  lastLX: number;
  lastLY: number;
  lastLabel: string;
}

export interface ChartOpts {
  toDisplay: (v: number) => number;
  unit: string;
  dec: number;
  band: boolean;
  width: number;
  height: number;
}

// Ported from the handoff's buildChart: min-max band + area + line + ticks.
export function buildChart(series: SeriesPt[], opts: ChartOpts): BuiltChart | null {
  const raw = series.filter((s) => s.avg != null);
  if (raw.length < 2) return null;

  const pts = raw.map((s) => ({
    bucket: s.bucket,
    avg: opts.toDisplay(s.avg as number),
    min: s.min != null ? opts.toDisplay(s.min) : null,
    max: s.max != null ? opts.toDisplay(s.max) : null,
  }));

  const { width: W, height: H } = opts;
  const padL = 48, padR = 16, padT = 18, padB = 30;
  const n = pts.length;
  const f = (i: number) => i / (n - 1);

  const bandPts = opts.band ? pts.map((p) => ({ lo: p.min ?? p.avg, hi: p.max ?? p.avg })) : null;
  let vals = pts.map((p) => p.avg);
  if (bandPts) vals = vals.concat(bandPts.map((b) => b.lo), bandPts.map((b) => b.hi));

  let lo = Math.min(...vals), hi = Math.max(...vals);
  const pad = (hi - lo) * 0.09 || 1;
  lo -= pad;
  hi += pad;

  const x = (i: number) => padL + f(i) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);

  const yTicks = [0, 1, 2, 3].map((i) => {
    const v = lo + ((hi - lo) * i) / 3;
    const yy = y(v);
    return { ty: +(yy + 3.5).toFixed(1), label: v.toFixed(opts.dec) };
  });
  const grid = [0, 1, 2, 3]
    .map((i) => {
      const v = lo + ((hi - lo) * i) / 3;
      return `M${padL},${y(v).toFixed(1)}H${W - padR}`;
    })
    .join("");

  const line = "M" + pts.map((p, i) => `${x(i).toFixed(1)},${y(p.avg).toFixed(1)}`).join("L");
  const area = line + `L${x(n - 1).toFixed(1)},${H - padB}L${padL},${H - padB}Z`;
  const band = bandPts
    ? "M" +
      bandPts.map((b, i) => `${x(i).toFixed(1)},${y(b.hi).toFixed(1)}`).join("L") +
      "L" +
      bandPts
        .map((_, ri) => bandPts[n - 1 - ri])
        .map((b, ri) => `${x(n - 1 - ri).toFixed(1)},${y(b.lo).toFixed(1)}`)
        .join("L") +
      "Z"
    : "";

  const minLine = bandPts ? "M" + bandPts.map((b, i) => `${x(i).toFixed(1)},${y(b.lo).toFixed(1)}`).join("L") : "";
  const maxLine = bandPts ? "M" + bandPts.map((b, i) => `${x(i).toFixed(1)},${y(b.hi).toFixed(1)}`).join("L") : "";

  const last = pts[n - 1];
  const lastX = +x(n - 1).toFixed(1), lastY = +y(last.avg).toFixed(1);

  // Tick density follows the plot width so narrow (mobile) charts do not collide.
  const slots = Math.max(2, Math.min(6, Math.floor((W - padL - padR) / 95)));
  const step = Math.max(1, Math.ceil(n / slots));
  const xTicks: { x: number; label: string }[] = [];
  pts.forEach((p, i) => {
    if (i % step === 0 && i < n - 1) {
      let label = "";
      try {
        label = format(parseISO(p.bucket), "d MMM");
      } catch {}
      xTicks.push({ x: +x(i).toFixed(1), label });
    }
  });

  const ptsOut: ChartPoint[] = pts.map((p, i) => ({
    x: +x(i).toFixed(1),
    y: +y(p.avg).toFixed(1),
    yMin: bandPts ? +y(bandPts[i].lo).toFixed(1) : null,
    yMax: bandPts ? +y(bandPts[i].hi).toFixed(1) : null,
    avg: p.avg,
    min: bandPts ? bandPts[i].lo : p.min,
    max: bandPts ? bandPts[i].hi : p.max,
    bucket: p.bucket,
  }));

  return {
    grid,
    band,
    minLine,
    maxLine,
    area,
    line,
    yTicks,
    xTicks,
    pts: ptsOut,
    padL,
    padR,
    padT,
    padB,
    lastX,
    lastY,
    lastLX: lastX - 8,
    lastLY: Math.max(14, lastY - 10),
    lastLabel: last.avg.toFixed(opts.dec) + " " + opts.unit,
  };
}
