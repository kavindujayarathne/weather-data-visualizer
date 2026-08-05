import type { CSSProperties } from "react";

/* Type system. Four fonts, one job each:
   Inter = all UI text (default)
   Instrument Serif = identity + display only (wordmark, hero heading)
   JetBrains Mono = standalone numeric readouts
   Noto Sans Sinhala = Sinhala place names */

// Section heading, outside a card.
export const sectionLabel: CSSProperties = {
  fontSize: 11.5,
  letterSpacing: "1.6px",
  fontWeight: 600,
  color: "var(--overline)",
  textTransform: "uppercase",
};

// Title inside a card.
export const cardTitle: CSSProperties = {
  fontSize: 17.5,
  fontWeight: 600,
  color: "var(--text)",
};

// Label inside a stat tile.
export const microLabel: CSSProperties = {
  fontSize: 11.5,
  letterSpacing: "1.4px",
  fontWeight: 600,
  textTransform: "uppercase",
};

// Any standalone numeric readout.
export const dataFigure: CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontVariantNumeric: "tabular-nums",
  fontWeight: 600,
};

export const sinhala: CSSProperties = { fontFamily: "var(--font-sinhala)" };

export const display: CSSProperties = { fontFamily: "var(--font-serif)", fontWeight: 400 };
