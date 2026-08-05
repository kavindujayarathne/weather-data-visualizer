import { NextResponse } from "next/server";
import { getProfileSeries } from "@/lib/database/queries";
import { METRICS, type Metric } from "@/lib/types";

// Controlled analytics endpoint: returns only downsampled, aggregated series.
// There is no endpoint that returns raw readings.
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(req.url);
  const metric = (url.searchParams.get("metric") ?? "temperature") as Metric;
  const from = url.searchParams.get("from") ?? undefined;
  const to = url.searchParams.get("to") ?? undefined;

  if (!METRICS.includes(metric)) {
    return NextResponse.json({ error: "Invalid metric." }, { status: 400 });
  }

  try {
    const series = await getProfileSeries(slug, metric, from, to);
    if (!series) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }
    return NextResponse.json(series);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load analytics." },
      { status: 500 },
    );
  }
}
