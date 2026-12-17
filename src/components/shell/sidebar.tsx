"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { NAV_ITEMS } from "./nav";

type Counts = { leads: number; awaitingTriage: number; activity: number };

type Status = {
  mode: "live" | "mock";
  counts: Counts;
};

export function Sidebar() {
  const pathname = usePathname();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [mode, setMode] = useState<"live" | "mock">("mock");

  useEffect(() => {
    let active = true;
    fetch("/api/status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`status ${response.status}`);
        return (await response.json()) as Status;
      })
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
  }, [pathname]);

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
      <div className="nav-link" style={{ cursor: "default", color: "#8fa2ba" }}>
        <Icon name={mode === "live" ? "zap" : "robot"} size={16} />
        <span>{mode === "live" ? "Gemini live" : "Mock engine"}</span>
        <span className="nav-count" style={{ background: "rgba(16,185,129,.16)", color: "#6ee7b7" }}>
          {mode === "live" ? "live" : "demo"}
        </span>
      </div>

      <div className="sidebar-foot">
        <div className="sidebar-meta">
          <span className="flex items-center gap-1.5">
            <Icon name="shield" size={12} />
            Local JSON store
          </span>
          <Link href="/activity" style={{ color: "#8fa2ba", textDecoration: "none" }}>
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
