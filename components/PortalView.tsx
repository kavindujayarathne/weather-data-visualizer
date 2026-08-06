"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/database/browser";
import { cardTitle, dataFigure, display, microLabel } from "@/lib/typography";
import { ThemeToggle } from "./ThemeToggle";

export interface RecentUpload {
  file: string;
  station: string;
  recs: number;
  when: string;
  status: string;
}

interface UploadResult {
  duplicate: boolean;
  slug: string;
  accepted: number;
  rejected: number;
  warnings: number;
}

type Phase = "idle" | "uploading" | "done" | "error";

export function PortalView({
  email,
  stations,
  records,
  lastSync,
  uploads,
}: {
  email: string;
  stations: number;
  records: number;
  lastSync: string;
  uploads: RecentUpload[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [list, setList] = useState<RecentUpload[]>(uploads);

  const initials = email.split("@")[0].slice(0, 2).toUpperCase();
  const stepIdx = phase === "done" ? 2 : file || phase === "uploading" ? 1 : 0;

  async function signOut() {
    await createBrowserSupabase().auth.signOut();
    router.push("/portal/login");
    router.refresh();
  }

  async function publish() {
    if (!file) return;
    setPhase("uploading");
    setError(null);
    const body = new FormData();
    body.append("file", file);
    try {
      const res = await fetch("/api/uploads", { method: "POST", body });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Upload failed.");
        setPhase("error");
        return;
      }
      setResult(json as UploadResult);
      setPhase("done");
      setList((prev) => [
        { file: file.name, station: json.slug, recs: json.accepted ?? 0, when: "Just now", status: json.duplicate ? "Duplicate" : "Published" },
        ...prev,
      ]);
    } catch {
      setError("Upload failed.");
      setPhase("error");
    }
  }

  function reset() {
    setFile(null);
    setResult(null);
    setError(null);
    setPhase("idle");
    if (fileRef.current) fileRef.current.value = "";
  }

  const steps = ["Select file", "Validate", "Publish"].map((label, i) => ({
    label,
    mark: i < stepIdx ? "✓" : String(i + 1),
    bg: i < stepIdx ? "var(--success-bg)" : i === stepIdx ? "var(--ink-bg)" : "var(--surface)",
    fg: i < stepIdx ? "var(--success-fg)" : i === stepIdx ? "var(--ink-fg)" : "var(--text-faint)",
    bd: i === stepIdx ? "var(--ink-bg)" : "var(--border)",
    lc: i === stepIdx ? "var(--text)" : "var(--text-faint)",
  }));

  const card: React.CSSProperties = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16 };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", flexDirection: "column" }}>
      <header className="flex items-center justify-between px-4 py-4 lg:px-8" style={{ borderBottom: "1px solid var(--border)" }}>
        <Link href="/" className="flex items-baseline gap-2.5">
          <div style={{ ...display, fontSize: 23, color: "var(--text)" }}>Kalagunaya</div>
          <div style={{ fontSize: 11, letterSpacing: "2px", color: "var(--overline)", fontWeight: 600 }} className="hidden sm:block">CONTRIBUTOR PORTAL</div>
        </Link>
        <div className="flex items-center gap-3.5">
          <div className="flex items-center gap-2">
            <div style={{ width: 30, height: 30, borderRadius: "50%", background: "var(--ink-bg)", color: "var(--ink-fg)", fontSize: 11.5, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>{initials}</div>
            <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-2)" }} className="hidden sm:block">{email}</div>
          </div>
          <ThemeToggle />
          <button onClick={signOut} style={{ fontFamily: "inherit", fontSize: 13.5, cursor: "pointer", background: "transparent", border: "none", color: "var(--link)" }}>Sign out</button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1080px] grid-cols-1 items-start gap-5 px-4 py-7 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
        {/* Upload card */}
        <div style={{ ...card, padding: 24 }}>
          <div style={cardTitle}>Upload new data</div>
          <div style={{ fontSize: 13.5, color: "var(--text-3)", marginTop: 4 }}>JSON time-series · one profile per file</div>

          <div className="flex gap-2" style={{ margin: "18px 0 20px" }}>
            {steps.map((sd) => (
              <div key={sd.label} className="flex items-center gap-1.5">
                <div style={{ width: 24, height: 24, borderRadius: "50%", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", background: sd.bg, color: sd.fg, border: `1px solid ${sd.bd}` }}>{sd.mark}</div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: sd.lc, marginRight: 8 }} className="hidden sm:block">{sd.label}</div>
              </div>
            ))}
          </div>

          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />

          {phase === "idle" && !file && (
            <div onClick={() => fileRef.current?.click()} style={{ border: "1.5px dashed var(--border-strong)", borderRadius: 14, padding: "42px 20px", textAlign: "center", background: "var(--surface-alt)", cursor: "pointer" }}>
              <div style={{ fontSize: 15.5, fontWeight: 600 }}>Drop your JSON file here</div>
              <div style={{ fontSize: 13, color: "var(--text-faint)", marginTop: 6 }}>or tap to browse · .json up to 15 MB</div>
            </div>
          )}

          {phase === "idle" && file && (
            <div>
              <div className="flex items-center justify-between" style={{ background: "var(--surface-alt)", border: "1px solid var(--border)", borderRadius: 11, padding: "11px 14px" }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{file.name}</div>
                <div style={{ ...dataFigure, fontSize: 12, fontWeight: 500, color: "var(--text-faint)" }}>{(file.size / 1024).toFixed(0)} KB</div>
              </div>
              <div className="flex items-center gap-3" style={{ marginTop: 14 }}>
                <button onClick={publish} style={{ fontFamily: "inherit", fontSize: 14, fontWeight: 600, background: "var(--ink-bg)", color: "var(--ink-fg)", border: "none", borderRadius: 999, minHeight: 38, padding: "0 22px", cursor: "pointer" }}>Publish to network</button>
                <button onClick={reset} style={{ fontFamily: "inherit", fontSize: 13.5, cursor: "pointer", color: "var(--overline)", background: "transparent", border: "none" }}>Cancel</button>
              </div>
            </div>
          )}

          {phase === "uploading" && (
            <div style={{ padding: "38px 20px", textAlign: "center" }}>
              <div style={{ width: 28, height: 28, borderRadius: "50%", border: "3px solid var(--border)", borderTopColor: "var(--accent)", margin: "0 auto 14px", animation: "kgSpin .8s linear infinite" }} />
              <div style={{ fontSize: 14, color: "var(--text-2)" }}>Validating <span style={{ fontWeight: 600 }}>{file?.name}</span>…</div>
            </div>
          )}

          {phase === "done" && result && (
            <div style={{ textAlign: "center", padding: "22px 10px 8px" }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: "var(--success-bg)", color: "var(--success-fg)", fontSize: 20, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>✓</div>
              <div style={{ fontSize: 16, fontWeight: 600 }}>{result.duplicate ? "Already published" : "Published to the network"}</div>
              <div style={{ fontSize: 13.5, color: "var(--text-3)", marginTop: 5 }}>
                {result.accepted.toLocaleString()} records accepted · {result.rejected} rejected · {result.warnings} flagged
              </div>
              <div className="flex justify-center gap-3.5" style={{ marginTop: 18 }}>
                <button onClick={reset} style={{ fontFamily: "inherit", fontSize: 14, fontWeight: 600, background: "transparent", color: "var(--text)", border: "1px solid var(--text)", borderRadius: 999, minHeight: 34, padding: "0 18px", cursor: "pointer" }}>Upload another</button>
                <Link href="/" style={{ fontSize: 14, alignSelf: "center" }}>View public site</Link>
              </div>
            </div>
          )}

          {phase === "error" && (
            <div style={{ textAlign: "center", padding: "24px 10px" }}>
              <div style={{ fontSize: 14.5, color: "#c0392b", fontWeight: 600 }}>{error}</div>
              <button onClick={reset} style={{ fontFamily: "inherit", marginTop: 14, fontSize: 14, fontWeight: 600, background: "transparent", color: "var(--text)", border: "1px solid var(--text)", borderRadius: 999, minHeight: 34, padding: "0 18px", cursor: "pointer" }}>Try again</button>
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="flex flex-col gap-3.5">
          <div className="grid grid-cols-3 gap-2.5">
            <MiniStat label="Profiles" value={String(stations)} />
            <MiniStat label="Records" value={records.toLocaleString()} />
            <MiniStat label="Last sync" value={lastSync} small />
          </div>

          <div style={{ ...card, padding: "18px 20px" }}>
            <div style={{ ...cardTitle, marginBottom: 12 }}>Recent uploads</div>
            <div className="flex flex-col">
              {list.length === 0 && <div style={{ fontSize: 13.5, color: "var(--text-3)" }}>No uploads yet.</div>}
              {list.map((row, i) => (
                <div key={i} className="flex items-center justify-between" style={{ padding: "10px 0", borderTop: "1px solid var(--border)" }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{row.file}</div>
                    <div style={{ fontSize: 12, color: "var(--text-faint)", marginTop: 3 }}>{row.station} · {row.recs.toLocaleString()} records · {row.when}</div>
                  </div>
                  <div style={{ fontSize: 11.5, fontWeight: 600, borderRadius: 999, padding: "4px 11px", background: row.status === "Published" ? "var(--success-bg)" : "var(--pending-bg)", color: row.status === "Published" ? "var(--success-fg)" : "var(--pending-fg)" }}>{row.status}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: "var(--surface-alt)", borderRadius: 16, padding: "16px 20px" }}>
            <div style={cardTitle}>Role-based access</div>
            <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.55, marginTop: 7 }}>
              Contributors upload and manage their own station datasets. Public visitors explore every visualisation. Raw downloads stay disabled for everyone.
            </div>
          </div>
        </div>
      </main>

      <footer className="mt-auto px-6 py-4" style={{ borderTop: "1px solid var(--border)", fontSize: 12.5, color: "var(--text-faint)", textAlign: "center" }}>
        Kalagunaya Observatory · Contributor portal · © {new Date().getFullYear()}
      </footer>
    </div>
  );
}

function MiniStat({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 13, padding: "14px 16px" }}>
      <div style={{ ...microLabel, color: "var(--overline)" }}>{label}</div>
      <div style={{ ...dataFigure, fontSize: small ? 13.5 : 22, marginTop: small ? 10 : 6 }}>{value}</div>
    </div>
  );
}
