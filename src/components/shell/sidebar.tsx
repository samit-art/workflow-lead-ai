"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { apiGet } from "@/lib/client";
import { subscribeTeamSession } from "@/lib/team-client";
import { COPILOT_HREF, NAV_ITEMS } from "./nav";

type Counts = { leads: number; awaitingTriage: number; activity: number };

type Status = {
  mode: "live" | "mock";
  counts: Counts;
};

export function Sidebar() {
  const pathname = usePathname();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [mode, setMode] = useState<"live" | "mock">("mock");
  const [sessionTick, setSessionTick] = useState(0);

  useEffect(() => subscribeTeamSession(() => setSessionTick((tick) => tick + 1)), []);

  useEffect(() => {
    let active = true;
    apiGet<Status>("/api/status")
      .then((data) => {
        if (!active) return;
        setMode(data.mode);
        setCounts({
          leads: data.counts.leads,
          awaitingTriage: data.counts.awaitingTriage ?? 0,
          activity: data.counts.activity,
        });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pathname, sessionTick]);

  const copilotActive = pathname.startsWith(COPILOT_HREF);

  return (
    <nav className="sidebar scroll-thin" aria-label="Main navigation">
      <Link href="/" className="brand" style={{ textDecoration: "none" }}>
        <span className="brand-mark">
          <Icon name="zap" size={17} strokeWidth={2} />
        </span>
        <span>
          <span className="brand-name" style={{ display: "block" }}>FlowPilot AI</span>
          <span className="brand-sub">Workflow automation</span>
        </span>
      </Link>

      <div className="nav-section">Workspace</div>
      {NAV_ITEMS.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const count =
          item.countKey && counts
            ? item.countKey === "leads"
              ? counts.leads
              : item.countKey === "awaitingTriage"
                ? counts.awaitingTriage
                : counts.activity
            : null;
        return (
          <Link key={item.href} href={item.href} className="nav-link" data-active={active}>
            <Icon name={item.icon} size={16} />
            <span>{item.label}</span>
            {count !== null && count > 0 ? <span className="nav-count">{count}</span> : null}
          </Link>
        );
      })}

      <div className="nav-section">Automation</div>
      <Link href={COPILOT_HREF} className="nav-link" data-active={copilotActive} title="Open the AI Copilot chat">
        <Icon name={mode === "live" ? "zap" : "robot"} size={16} />
        <span>Gemini live</span>
        <span
          className="nav-count"
          style={
            mode === "live"
              ? { background: "rgba(16,185,129,.16)", color: "#6ee7b7" }
              : { background: "rgba(148,163,184,.16)", color: "#a9b8cc" }
          }
        >
          {mode === "live" ? "live" : "demo"}
        </span>
      </Link>

      <div className="sidebar-foot">
        <div className="sidebar-meta">
          <span className="flex items-center gap-1.5">
            <Icon name="shield" size={12} />
            Local JSON store
          </span>
          <Link href="/activity" style={{ color: "inherit" }}>
            Audit →
          </Link>
        </div>
        <div className="sidebar-meta mt-1.5">
          <span>Enterprise partner ops</span>
          <span>v1.0</span>
        </div>
      </div>
    </nav>
  );
}
