"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/database/browser";
import { display, microLabel } from "@/lib/typography";
import { ThemeToggle } from "@/components/ThemeToggle";

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  fontFamily: "inherit",
  fontSize: 15,
  padding: "12px 14px",
  borderRadius: 10,
  border: "1px solid var(--border-strong)",
  background: "var(--surface-alt)",
  color: "var(--text)",
  outline: "none",
};

const label: React.CSSProperties = { ...microLabel, color: "var(--overline)", marginBottom: 6 };

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/portal/upload");
    });
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createBrowserSupabase();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    router.push("/portal/upload");
    router.refresh();
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px 16px", background: "var(--bg)", position: "relative" }}>
      <div style={{ position: "absolute", top: 16, right: 16 }}>
        <ThemeToggle />
      </div>
      <div style={{ width: "min(400px,100%)", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: "34px 30px 28px" }}>
        <div style={{ textAlign: "center", marginBottom: 26 }}>
          <Link href="/" style={{ ...display, fontSize: 28, color: "var(--text)" }}>Kalagunaya</Link>
          <div style={{ fontSize: 11, letterSpacing: "2.4px", color: "var(--overline)", fontWeight: 600, marginTop: 5 }}>CONTRIBUTOR PORTAL</div>
        </div>
        <form onSubmit={onSubmit} className="flex flex-col gap-3.5">
          <div>
            <div style={label}>EMAIL</div>
            <input
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@station.lk"
              style={inputStyle} onFocus={(e) => (e.target.style.borderColor = "var(--text)")} onBlur={(e) => (e.target.style.borderColor = "var(--border-strong)")}
            />
          </div>
          <div>
            <div style={label}>PASSWORD</div>
            <input
              type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
              style={inputStyle} onFocus={(e) => (e.target.style.borderColor = "var(--text)")} onBlur={(e) => (e.target.style.borderColor = "var(--border-strong)")}
            />
          </div>
          {error && <div style={{ fontSize: 13.5, color: "#c0392b" }}>{error}</div>}
          <button
            type="submit" disabled={loading}
            style={{ fontFamily: "inherit", fontSize: 15, fontWeight: 600, background: "var(--ink-bg)", color: "var(--ink-fg)", border: "none", borderRadius: 999, minHeight: 42, padding: "0 18px", cursor: "pointer", marginTop: 6, opacity: loading ? 0.7 : 1 }}
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div style={{ fontSize: 12.5, color: "var(--text-faint)", textAlign: "center", marginTop: 16 }}>
          Accounts are provisioned by the administrator. No public registration.
        </div>
        <div style={{ textAlign: "center", marginTop: 18 }}>
          <Link href="/" style={{ fontSize: 13.5 }}>Back to public site</Link>
        </div>
      </div>
    </div>
  );
}
