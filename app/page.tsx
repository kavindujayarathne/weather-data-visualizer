import Link from "next/link";
import { getOverview, getProfiles } from "@/lib/database/queries";
import { Dashboard } from "@/components/Dashboard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { fmtMonth } from "@/lib/format";
import { display } from "@/lib/typography";
import type { DatasetOverview, PublicProfile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let profiles: PublicProfile[] = [];
  let overview: DatasetOverview | null = null;
  let error: string | null = null;
  try {
    [profiles, overview] = await Promise.all([getProfiles(), getOverview()]);
  } catch (err) {
    error = err instanceof Error ? err.message : "Unknown error";
  }

  const range = overview ? `${fmtMonth(overview.observed_from)} - ${fmtMonth(overview.observed_to)}` : "";

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", flexDirection: "column" }}>
      <header className="flex items-center justify-between px-4 py-[18px] lg:px-9" style={{ borderBottom: "1px solid var(--border)" }}>
        <Link href="/" className="flex items-baseline gap-3.5">
          <div style={{ ...display, fontSize: 30, letterSpacing: "-0.01em", color: "var(--text)" }}>Kalagunaya</div>
          <div style={{ fontSize: 11.5, letterSpacing: "2.2px", color: "var(--overline)", fontWeight: 600 }} className="hidden sm:block">
            OBSERVATORY · SRI LANKA
          </div>
        </Link>
        <div className="flex items-center gap-3 sm:gap-5">
          {overview && (
            <div style={{ fontSize: 13.5, color: "var(--live)", fontWeight: 500 }} className="hidden md:block">
              {overview.profile_count} profiles · {range}
            </div>
          )}
          <ThemeToggle />
          <Link
            href="/portal"
            style={{ fontSize: 14, fontWeight: 600, color: "var(--text)", background: "transparent", border: "1px solid var(--text)", borderRadius: 999, minHeight: 34, padding: "0 18px", display: "inline-flex", alignItems: "center" }}
          >
            Sign in
          </Link>
        </div>
      </header>

      {error ? (
        <EmptyState message={error} />
      ) : profiles.length === 0 ? (
        <EmptyState message="No public profiles yet. Run the import." />
      ) : (
        <Dashboard profiles={profiles} />
      )}

      <footer className="mt-auto flex flex-col gap-1.5 px-4 py-6 text-center sm:flex-row sm:justify-between sm:text-left lg:px-9" style={{ borderTop: "1px solid var(--border)", fontSize: 13.5, color: "var(--overline)" }}>
        <div>Open weather intelligence for Sri Lanka.</div>
        <div>View-only · downloads disabled · © 2026</div>
      </footer>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <div style={{ border: "1px dashed var(--border-strong)", background: "var(--surface)", borderRadius: 16, padding: 32 }}>
        <div style={{ fontWeight: 600 }}>Data not available yet</div>
        <p style={{ fontSize: 13, color: "var(--text-2)", marginTop: 8 }}>
          Connect Supabase and run the import to populate the dashboard.
        </p>
        <p style={{ fontSize: 12, color: "var(--text-3)", marginTop: 8 }}>Details: {message}</p>
      </div>
    </div>
  );
}
