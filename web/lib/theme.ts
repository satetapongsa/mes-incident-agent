"use client";
// Theme choice, saved in this browser. The layout applies it before the first paint (see THEME_BOOT).
import { useEffect, useState } from "react";

export type Theme = "light" | "dark";

export function currentTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem("mia_theme", t);
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event("mia-theme"));
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    setTheme(currentTheme());
    const on = () => setTheme(currentTheme());
    window.addEventListener("mia-theme", on);
    return () => window.removeEventListener("mia-theme", on);
  }, []);
  return [theme, applyTheme];
}
