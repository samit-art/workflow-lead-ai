"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiGet, apiSend } from "@/lib/client";
import {
  buildInviteLink,
  clearTeamSession,
  copyText,
  readTeamSession,
  subscribeTeamSession,
  type TeamSession,
} from "@/lib/team-client";
import { PAGE_META } from "./nav";
import { ThemeToggle } from "./theme-toggle";

type Status = {
  mode: "live" | "mock";
  keyConfigured: boolean;
  model: string;
  demoOverride: boolean | null;
  workspace: "demo" | "empty" | "team" | null;
  company?: string | null;
  member?: string | null;
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const meta = PAGE_META[pathname] ?? { title: "FlowPilot", subtitle: "Workflow automation" };
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<"toggle" | "reset" | null>(null);
  const [session, setSession] = useState<TeamSession | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the header in sync with the active workspace session.
  useEffect(() => {
    setSession(readTeamSession());
    setSessionReady(true);
    return subscribeTeamSession(() => setSession(readTeamSession()));
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  const sessionKey = session
    ? `${session.workspaceId}\u0000${session.accessCode}\u0000${session.displayName}`
    : "";

  // The AI mode only changes when the user toggles it. The sidebar owns the per-navigation refresh.
  useEffect(() => {
    if (!sessionReady) return;
    let active = true;
    apiGet<Status>("/api/status")
      .then((data) => {
        if (active) setStatus(data);
      })
      .catch(() => {
        if (active) setStatus(null);
      });
    return () => {
      active = false;
    };
  }, [sessionKey, sessionReady]);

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

  async function copyInvite() {
    if (!session) return;
    const link = buildInviteLink(session.workspaceId);
    const ok = await copyText(link);
    if (!ok) {
      toast.push("Could not copy the link", { message: link, tone: "danger" });
      return;
    }
    setCopied(true);
    toast.push("Invite link copied", {
      message: "Share it with your team. They only need the Team Access Code and a display name.",
      tone: "ok",
    });
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 2400);
  }

  function switchWorkspace() {
    clearTeamSession();
    setSession(null);
    setCopied(false);
    toast.push("Switched workspace", { message: "Choose a demo, create a workspace or join a team on Home.", tone: "info" });
    router.push("/");
    router.refresh();
  }

  const live = status?.mode === "live";
  const emptyWorkspace = status?.workspace === "empty";

  return (
    <header className="topbar">
      <div className="min-w-0">
        <div className="text-[13.5px] font-semibold truncate" style={{ letterSpacing: "-0.01em" }}>
          {meta.title}
        </div>
        <div className="text-[11.5px] truncate" style={{ color: "var(--muted)" }}>
          {meta.subtitle}
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2 shrink-0">
        {sessionReady && session ? (
          <div className="topbar-team" aria-label="Active team workspace">
            <div className="avatar" data-tone="accent" style={{ width: 30, height: 30 }} aria-hidden="true">
              {initials(session.displayName)}
            </div>
            <div className="topbar-team-id">
              <div className="topbar-team-company" title={session.company}>
                {session.company}
              </div>
              <div className="topbar-team-member" title={session.displayName}>
                {session.displayName}
                {session.role ? ` · ${session.role}` : ""}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm topbar-invite"
              onClick={() => void copyInvite()}
              data-copied={copied ? "true" : undefined}
              aria-label="Copy invite link"
              title={copied ? "Invite link copied" : "Copy invite link for your team"}
            >
              <Icon name={copied ? "check" : "copy"} size={13} />
              <span className="topbar-label">{copied ? "Copied!" : "Copy Invite Link"}</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm topbar-switch"
              onClick={switchWorkspace}
              aria-label="Switch workspace"
              title="Leave this workspace and choose another"
            >
              <Icon name="refresh" size={13} />
              <span className="topbar-label topbar-switch-label">Switch Workspace</span>
            </button>
          </div>
        ) : null}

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
            <span className="hidden sm:inline topbar-mode-label">{live ? "Live AI" : "Demo AI"}</span>
          </span>
          <span className="hidden min-[1440px]:inline text-[10.5px] mono" style={{ color: "var(--muted)" }}>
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

        {sessionReady && !session ? (
          <>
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
          </>
        ) : null}
      </div>
    </header>
  );
}
