"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ClipboardCheck, Factory, ScrollText, Workflow, X, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n";

// A real sequence, so the steps are numbered
const STEPS: [LucideIcon, string, string, string, string][] = [
  [Factory, "A problem happens", "Use the failure simulator on the shop floor, or open a ticket in Incidents.", "/mes", "Equipment & lots"],
  [Workflow, "The AI analyses", "Open the ticket and press Run AI agent, or switch on AI auto mode.", "/incidents", "Incidents"],
  [ClipboardCheck, "You approve", "The AI only proposes a fix. Approve or reject it.", "/approvals", "Approvals"],
  [ScrollText, "Fixed and recorded", "The AI re-checks the MES and closes the ticket. Every step is recorded.", "/activity", "Activity"],
];

export default function HowItWorks() {
  const t = useT();
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    setHidden(localStorage.getItem("mia_hide_guide") === "1");
  }, []);
  if (hidden) return null;
  return (
    <section className="card mb-5 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="card-t">{t("How it works")}</h2>
        <button className="btn-ghost h-9 w-9 px-0" aria-label={t("Hide guide")}
                onClick={() => { localStorage.setItem("mia_hide_guide", "1"); setHidden(true); }}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {STEPS.map(([Icon, title, text, href, link], i) => (
          <li key={title} className="flex gap-3 rounded border border-line bg-raised p-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-accent text-sm font-bold text-on-accent">{i + 1}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100"><Icon className="h-4 w-4 text-zinc-500" />{t(title)}</div>
              <p className="mt-0.5 text-sm text-zinc-400">{t(text)}</p>
              <Link href={href} className="mt-1 inline-block text-sm font-semibold text-accent hover:underline">{t(link)}</Link>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
