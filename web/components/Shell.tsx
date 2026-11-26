"use client";
import { usePathname } from "next/navigation";
import { useState } from "react";
import AndonBar from "@/components/AndonBar";
import Sidebar, { AUTH_PAGES } from "@/components/Sidebar";
import { LangProvider, useT } from "@/lib/i18n";

function Frame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const t = useT();
  const [open, setOpen] = useState(false);
  if (AUTH_PAGES.includes(path)) {
    return <main className="grid min-h-screen place-items-center bg-ink px-4 py-10">{children}</main>;
  }
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-16 focus:z-50 focus:rounded focus:bg-panel focus:px-3 focus:py-2">
        {t("Skip to content")}
      </a>
      <AndonBar onMenu={() => setOpen(!open)} />
      <Sidebar path={path} open={open} onClose={() => setOpen(false)} />
      <div className="pt-14 lg:pl-60">
        <main id="main" className="mx-auto max-w-[1440px] px-4 py-6 lg:px-8">{children}</main>
        <footer className="mx-auto max-w-[1440px] px-4 pb-6 text-xs text-zinc-500 lg:px-8">
          {t("Demo system. Remedy and Opcenter are simulated (no vendor code). Every AI action needs human approval.")}
        </footer>
      </div>
    </>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  return <LangProvider><Frame>{children}</Frame></LangProvider>;
}
