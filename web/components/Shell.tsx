"use client";
import { usePathname } from "next/navigation";
import Sidebar, { AUTH_PAGES } from "@/components/Sidebar";

/** Sidebar + page frame; sign-in pages get a plain centered page. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (AUTH_PAGES.includes(path)) {
    return <main className="grid min-h-screen place-items-center px-4 py-10">{children}</main>;
  }
  return (
    <>
      <Sidebar />
      <div className="lg:pl-60">
        <main className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8">{children}</main>
        <footer className="mx-auto max-w-[1400px] px-4 pb-6 text-xs text-zinc-600 lg:px-8">
          Demo system. Remedy and Opcenter are simulated (no vendor code). Every agent action needs human approval.
        </footer>
      </div>
    </>
  );
}
