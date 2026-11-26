"use client";
// Thai / English switch. Texts are written in English in the code; t() looks up the Thai text in TH.
// Missing entries simply stay English, so a new label never breaks a page.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { TH } from "@/lib/i18n-th";

export type Lang = "th" | "en";
type T = (text: string, vars?: Record<string, string | number>) => string;

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: T }>({
  lang: "th", setLang: () => {}, t: (s) => s,
});

function fill(s: string, vars?: Record<string, string | number>) {
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`)) : s;
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("th");
  useEffect(() => {
    const saved = localStorage.getItem("mia_lang");
    if (saved === "en" || saved === "th") setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem("mia_lang", l);
    setLangState(l);
  }, []);
  const t = useCallback<T>((text, vars) => fill(lang === "th" ? TH[text] ?? text : text, vars), [lang]);
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;

/** For labels passed around as plain strings (titles, badges). */
export function Tx({ children, vars }: { children: string; vars?: Record<string, string | number> }) {
  return <>{useT()(children, vars)}</>;
}
