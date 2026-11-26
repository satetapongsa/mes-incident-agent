import type { Config } from "tailwindcss";

// Every color comes from a CSS variable (app/themes.css), so the theme switches at runtime:
//   <html data-theme="light"> high-performance HMI (ISA-101)   <html data-theme="dark"> classic dark industrial
// The light theme flips the palette scales (50 <-> 950), so classes written for dark ("text-zinc-100 on bg-ink")
// stay readable in both themes.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const KEYS = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"];
const scale = (p: string) => Object.fromEntries(KEYS.map((k) => [k, v(`${p}-${k}`)]));
const PALETTES = ["zinc", "rose", "red", "orange", "amber", "yellow", "emerald", "green", "teal", "sky", "blue", "violet"];

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "var(--font-thai)", "Segoe UI", "Tahoma", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "Consolas", "monospace"],
      },
      colors: {
        ...Object.fromEntries(PALETTES.map((p) => [p, scale(p)])),
        ink: v("ink"), panel: v("panel"), raised: v("raised"), line: v("line"), rowhover: v("rowhover"),
        accent: { DEFAULT: v("accent"), hover: v("accent-hover") }, "on-accent": v("on-accent"),
        steel: { DEFAULT: v("steel"), 700: v("steel-700"), 600: v("steel-600"), 300: v("steel-300"), 100: v("steel-100") },
        "nav-active": v("nav-active"),
        alarm: { DEFAULT: v("alarm"), text: v("alarm-text") },
        warn: { DEFAULT: v("warn"), text: v("warn-text") },
        ok: { DEFAULT: v("ok"), hover: v("ok-hover") },
      },
      fontSize: {
        xs: ["0.8125rem", { lineHeight: "1.15rem" }],
        sm: ["0.9375rem", { lineHeight: "1.4rem" }],
        base: ["1rem", { lineHeight: "1.55rem" }],
      },
    },
  },
  plugins: [],
} satisfies Config;
