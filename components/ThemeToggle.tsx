"use client";

import { useSyncExternalStore } from "react";

type Theme = "light" | "dark";

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function read(): Theme {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => null);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("kg-theme", next);
    } catch {}
    listeners.forEach((l) => l());
  }

  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      style={{
        fontFamily: "inherit",
        fontSize: 11.5,
        fontWeight: 600,
        letterSpacing: "1.4px",
        color: "var(--text-2)",
        background: "transparent",
        border: "1px solid var(--border-strong)",
        borderRadius: 999,
        minHeight: 34,
        padding: "0 13px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
      }}
    >
      {theme === "dark" ? "LIGHT" : "DARK"}
    </button>
  );
}
