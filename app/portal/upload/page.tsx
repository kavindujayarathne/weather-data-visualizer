import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/database/server";
import { createAdminClient } from "@/lib/database/admin";
import { getOverview } from "@/lib/database/queries";
import { PortalView, type RecentUpload } from "@/components/PortalView";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/portal/login");

  const db = createAdminClient();
  const [{ data: imports }, overview] = await Promise.all([
    db
      .from("data_imports")
      .select("filename,status,accepted_count,created_at, weather_profiles(name)")
      .eq("uploaded_by", user.id)
      .order("created_at", { ascending: false })
      .limit(6),
    getOverview().catch(() => null),
  ]);

  const uploads: RecentUpload[] = (imports ?? []).map((r) => {
    const wp = r.weather_profiles as { name?: string } | { name?: string }[] | null;
    const station = Array.isArray(wp) ? wp[0]?.name : wp?.name;
    return {
      file: r.filename ?? "upload.json",
      station: station ?? "--",
      recs: r.accepted_count ?? 0,
      when: r.created_at ? new Date(r.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "",
      status: r.status === "completed" ? "Published" : r.status === "processing" ? "Processing" : String(r.status),
    };
  });

  return (
    <PortalView
      email={user.email ?? "contributor"}
      stations={overview?.profile_count ?? 0}
      records={overview?.reading_count ?? 0}
      lastSync={uploads[0]?.when ?? "--"}
      uploads={uploads}
    />
  );
}
