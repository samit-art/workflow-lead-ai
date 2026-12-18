"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiSend } from "@/lib/client";
import { PAGE_META } from "./nav";
import { ThemeToggle } from "./theme-toggle";

type Status = {
  mode: "live" | "mock";
  keyConfigured: boolean;
  model: string;
  demoOverride: boolean | null;
  workspace: "demo" | "empty" | null;
};

export function Topbar() {
  const pathname = usePathname();
  const meta = PAGE_META[pathname] ?? { title: "FlowPilot", subtitle: "Workflow automation" };
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<"toggle" | "reset" | null>(null);

  // The AI mode only changes when the user toggles it, so fetch it once on mount.
  // The sidebar owns the per-navigation refresh.
  useEffect(() => {
    let active = true;
    fetch("/api/status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`status ${response.status}`);
        return (await response.json()) as Status;
      })
      .then((data) => {
        if (active) setStatus(data);
      })
      .catch(() => {
        if (active) setStatus(null);
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggleMode() {
    if (!status || busy) return;
    if (!status.keyConfigured && status.mode === "mock") {
      toast.push("Demo Mode is on", {
        message: "Add GEMINI_API_KEY to .env.local and restart the server to enable live AI.",
        tone: "warn",
      });
      return;
    }
    setBusy("toggle");
    try {
      const next = status.mode === "live" ? true : false;
      const updated = await apiSend<Status>("/api/status", "POST", { demoMode: next });
      setStatus(updated);
      toast.push(next ? "Demo Mode enabled" : "Live AI enabled", {
        message: next
          ? "All AI calls now use the deterministic mock engine."
          : `Requests now go to ${updated.model}.`,
        tone: next ? "warn" : "ok",
      });
    } catch (error) {
      toast.push("Could not switch modes", {
        message: error instanceof Error ? error.message : "Unknown error",
        tone: "danger",
      });
    } finally {
      setBusy(null);
    }
  }

  async function resetDemo() {
    if (busy) return;
    setBusy("reset");
    try {
      await apiSend("/api/demo/reset", "POST");
      toast.push("Demo workspace restored", { message: "Seeded leads, tickets, meetings and audit history are back.", tone: "ok" });
      setTimeout(() => window.location.reload(), 450);
    } catch (error) {
      toast.push("Reset failed", { message: error instanceof Error ? error.message : "Unknown error", tone: "danger" });
      setBusy(null);
    }
  }

  const live = status?.mode === "live";
  const emptyWorkspace = status?.workspace === "empty";

  return (
    <header className="topbar">
      <div className="min-w-0">
        <div className="text-[13.5px] font-semibold" style={{ letterSpacing: "-0.01em" }}>
          {meta.title}
        </div>
        <div className="text-[11.5px] truncate" style={{ color: "var(--muted)" }}>
          {meta.subtitle}
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <Link href="/" className="btn btn-icon topbar-home" aria-label="Home" title="Go to the Home screen">
          <Icon name="home" size={15} />
        </Link>
        <div
          className="flex items-center gap-2.5 h-9 px-2.5 rounded-[9px] border"
          style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}
          title={
            status?.keyConfigured
              ? "Toggle between Gemini (live) and the deterministic mock engine"
              : "No GEMINI_API_KEY found — running on the mock engine"
          }
        >
          <span
            className="flex items-center gap-1.5 text-[11.5px] font-semibold"
            style={{ color: live ? "var(--ok)" : "var(--accent-ink)" }}
          >
            {status === null ? (
              <Spinner size={13} />
            ) : (
              <Icon name={live ? "zap" : "robot"} size={14} />
            )}
            <span className="hidden sm:inline">{live ? "Live AI" : "Demo AI"}</span>
          </span>
          <span className="hidden md:inline text-[10.5px] mono" style={{ color: "var(--muted)" }}>
            {live ? status?.model : "mock engine"}
          </span>
          <button
            type="button"
            className="switch"
            data-on={!live}
            onClick={toggleMode}
            disabled={busy === "toggle" || !status}
            aria-label="Toggle Demo Mode"
            title={live ? "Switch to Demo Mode" : "Switch to live Gemini"}
          >
            <i />
          </button>
        </div>

        <button
          type="button"
          className="btn hidden sm:inline-flex"
          onClick={resetDemo}
          disabled={busy === "reset"}
          title="Restore the seeded demo data"
        >
          {busy === "reset" ? <Spinner size={13} /> : <Icon name="refresh" size={14} />}
          <span className="hidden lg:inline">Reset demo</span>
        </button>

        <div className="flex items-center gap-2 pl-2 border-l" style={{ borderColor: "var(--line)" }}>
          <div className="avatar" data-tone="accent" style={{ width: 30, height: 30 }}>
            {emptyWorkspace ? "WS" : "DW"}
          </div>
          <div className="hidden xl:block leading-tight">
            <div className="text-[12px] font-semibold">{emptyWorkspace ? "Your workspace" : "Dana Whitfield"}</div>
            <div className="text-[10.5px]" style={{ color: "var(--muted)" }}>
              {emptyWorkspace ? "Fresh workspace" : "Partner ops lead"}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
