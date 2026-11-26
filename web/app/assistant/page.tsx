"use client";
import { useEffect, useRef, useState } from "react";
import { Bot, Eraser, Loader2, MessageSquareText, Send, UserRound, Wrench } from "lucide-react";
import { api, post } from "@/lib/api";
import { PageTitle } from "@/components/ui";
import Markdown from "@/components/Markdown";
import { useT } from "@/lib/i18n";

interface Msg { role: "user" | "assistant"; content: string; tools?: string[]; mode?: string }

const EXAMPLES = [
  "ตอนนี้มีงานด่วนอะไรบ้าง ควรทำอะไรก่อน",
  "สถานะเครื่อง WB-03 เป็นยังไง",
  "Which equipment has recurring problems?",
  "Summarize ticket INC000000507",
];

export default function Assistant() {
  const t = useT();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<{ role: "user" | "assistant"; content: string }[]>("assistant").then(setMsgs).catch(() => {});
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" }); // returns a Promise in new browsers: never return it as cleanup
  }, [msgs, busy]);

  async function ask(q: string) {
    const message = q.trim();
    if (!message || busy) return;
    setErr(null);
    setText("");
    const next = [...msgs, { role: "user" as const, content: message }];
    setMsgs(next);
    setBusy(true);
    try {
      const r = await post<{ answer: string; mode: string; tools_used: string[] }>("assistant", { message, history: msgs.slice(-6) });
      setMsgs([...next, { role: "assistant", content: r.answer, tools: r.tools_used, mode: r.mode }]);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function clear() {
    await api("assistant", { method: "DELETE" }).catch(() => {});
    setMsgs([]);
  }

  return (
    <>
      <PageTitle title="Assistant" icon={MessageSquareText}
                 sub="Ask about tickets, lots, equipment and recurring problems. It only reads data; approvals stay with you."
                 right={<button className="btn h-8" onClick={clear}><Eraser className="h-4 w-4" /> {t("Clear chat")}</button>} />
      <div className="flex h-[calc(100vh-220px)] min-h-[420px] flex-col rounded-md border border-line bg-panel">
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {msgs.length === 0 && (
            <div className="mx-auto max-w-xl pt-8 text-center">
              <Bot className="mx-auto h-10 w-10 text-accent" />
              <p className="mt-3 text-sm text-zinc-400">{t("Try one of these:")}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {EXAMPLES.map((q) => <button key={q} className="btn h-8 text-sm" onClick={() => ask(q)}>{q}</button>)}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`flex gap-3 ${m.role === "user" ? "justify-end" : ""}`}>
              {m.role === "assistant" && <div className="grid h-8 w-8 shrink-0 place-items-center rounded bg-raised"><Bot className="h-4 w-4 text-accent" /></div>}
              <div className={`max-w-[80%] rounded-md px-3 py-2 text-sm ${m.role === "user" ? "bg-accent/15 text-zinc-100" : "bg-ink text-zinc-200"}`}>
                {m.role === "assistant" ? <Markdown text={m.content} /> : <div className="whitespace-pre-wrap">{m.content}</div>}
                {m.tools && m.tools.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1 text-xs text-zinc-500">
                    <Wrench className="h-3 w-3" /> {Array.from(new Set(m.tools)).join(", ")} {m.mode === "mock" && `· ${t("offline")}`}
                  </div>
                )}
              </div>
              {m.role === "user" && <div className="grid h-8 w-8 shrink-0 place-items-center rounded bg-raised"><UserRound className="h-4 w-4 text-zinc-400" /></div>}
            </div>
          ))}
          {busy && <div className="flex items-center gap-2 text-sm text-zinc-500"><Loader2 className="h-4 w-4 animate-spin" /> {t("Looking it up...")}</div>}
          <div ref={end} />
        </div>
        {err && <div className="border-t border-rose-900 bg-rose-950/40 px-4 py-2 text-sm text-rose-200">{err}</div>}
        <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
          <input className="input h-10 flex-1" placeholder={t("Ask a question...")} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn-primary h-10" disabled={busy || !text.trim()}><Send className="h-4 w-4" /> {t("Send")}</button>
        </form>
      </div>
    </>
  );
}
