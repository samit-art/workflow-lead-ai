"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiSend } from "@/lib/client";

type Status = {
  workspace: "demo" | "empty" | null;
  mode: "live" | "mock";
  model: string;
  keyConfigured: boolean;
  counts: { leads: number; tickets: number; meetings: number; activity: number };
};

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "mail",
    title: "Lead Follow-Ups",
    text: "Turn a lead note into a personal email and a 3-step follow-up sequence in one click.",
  },
  {
    icon: "database",
    title: "CRM Sync",
    text: "Extract deal stage, sentiment, owner and next action. Keep records clean and sync rows to sheets.",
  },
  {
    icon: "inbox",
    title: "Support Triage",
    text: "Classify each inbound ticket by category, priority and queue. Get a ready-to-edit reply.",
  },
  {
    icon: "meeting",
    title: "Call Summaries",
    text: "Paste a transcript. Get the recap, decisions, risks and action items with owners and dates.",
  },
];

const STEPS = [
  { n: "01", title: "Add your records", text: "Leads, support tickets and call transcripts live in one workspace." },
  { n: "02", title: "Let the AI do the first pass", text: "Gemini drafts replies, routes tickets and fills CRM fields." },
  { n: "03", title: "Review and act", text: "You approve, send and track. Every action goes to the audit log." },
];

export function HomeView() {
  const router = useRouter();
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<"empty" | "demo" | null>(null);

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
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function start(mode: "empty" | "demo") {
    if (busy) return;
    const hasOwnRecords =
      mode === "demo" &&
      status?.workspace === "empty" &&
      Boolean(status && (status.counts.leads || status.counts.tickets || status.counts.meetings));
    if (hasOwnRecords && !window.confirm("This replaces your current records with the sample demo workspace. Continue?")) {
      return;
    }
    setBusy(mode);
    try {
      await apiSend("/api/workspace/start", "POST", { mode });
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast.push(mode === "demo" ? "Could not load the demo" : "Could not start the workspace", {
        message: error instanceof Error ? error.message : "Unknown error",
        tone: "danger",
      });
      setBusy(null);
    }
  }

  const workspace = status?.workspace ?? null;
  const live = status?.mode === "live";
  const totalRecords = status ? status.counts.leads + status.counts.tickets + status.counts.meetings : 0;

  return (
    <div className="home">
      <section className="home-hero">
        <div className="home-hero-copy">
          <div className="eyebrow">Workflow &amp; Lead Automation AI</div>
          <h1 className="home-title">
            The control room for
            <br />
            partner and support teams.
          </h1>
          <p className="home-lead">
            FlowPilot AI follows up on leads, keeps the CRM in sync, triages support tickets and turns call transcripts
            into clear recaps. You stay in control of every send, route and update.
          </p>

          <div className="home-actions">
            <button type="button" className="btn btn-primary home-btn" onClick={() => start("demo")} disabled={busy !== null}>
              {busy === "demo" ? <Spinner size={15} /> : <Icon name="sparkles" size={16} />}
              Explore Interactive Demo
            </button>
            <button type="button" className="btn home-btn" onClick={() => start("empty")} disabled={busy !== null}>
              {busy === "empty" ? <Spinner size={15} /> : <Icon name="plus" size={16} />}
              Start with Empty Workspace
            </button>
          </div>

          <div className="home-meta">
            {status === null ? (
              <span className="home-status">
                <Spinner size={12} /> Checking AI status…
              </span>
            ) : live ? (
              <span className="home-status" data-live="true">
                <Icon name="zap" size={13} /> Gemini live · {status.model}
              </span>
            ) : (
              <span className="home-status">
                <Icon name="robot" size={13} /> Demo engine · add GEMINI_API_KEY for live AI
              </span>
            )}
            <span className="home-dot">·</span>
            <span>
              Demo signs in as <strong>Dana Whitfield</strong>, Partner ops lead
            </span>
          </div>

          {workspace && (
            <div className="home-current">
              <span>
                Current workspace:{" "}
                <strong>
                  {workspace === "demo" ? "Sample Partner Ops demo" : "Empty workspace"} · {totalRecords} record
                  {totalRecords === 1 ? "" : "s"}
                </strong>
              </span>
              <Link href="/dashboard" className="link">
                Continue to dashboard →
              </Link>
            </div>
          )}
        </div>

        <aside className="home-preview" aria-hidden="true">
          <div className="home-preview-head">
            <span className="home-preview-dot" />
            <span className="home-preview-dot" />
            <span className="home-preview-dot" />
            <span className="home-preview-title">Automation control room</span>
          </div>
          <div className="home-preview-grid">
            <div className="home-preview-stat">
              <span>Leads followed up</span>
              <strong>4</strong>
            </div>
            <div className="home-preview-stat">
              <span>Tickets triaged</span>
              <strong>5</strong>
            </div>
            <div className="home-preview-stat">
              <span>Hours saved</span>
              <strong>3.1</strong>
            </div>
          </div>
          <div className="home-preview-rows">
            <div className="home-preview-row">
              <span className="home-preview-tag" data-tone="danger">P0</span>
              <span>Brightloop TV · live stream outage routed to Incident Command</span>
            </div>
            <div className="home-preview-row">
              <span className="home-preview-tag" data-tone="ok">AI</span>
              <span>Northwind rollout plan and DPA follow-up drafted</span>
            </div>
            <div className="home-preview-row">
              <span className="home-preview-tag" data-tone="warn">Risk</span>
              <span>Lumen Media renewal · named Tier 2 engineer assigned</span>
            </div>
            <div className="home-preview-row">
              <span className="home-preview-tag" data-tone="info">Call</span>
              <span>4 action items with owners and deadlines extracted</span>
            </div>
          </div>
        </aside>
      </section>

      <section className="home-section">
        <div className="home-section-head">
          <div className="eyebrow">What it does</div>
          <h2 className="home-h2">One workspace for the work around every conversation</h2>
        </div>
        <div className="home-features">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="card home-card">
              <span className="home-card-icon">
                <Icon name={feature.icon} size={17} />
              </span>
              <div className="home-card-title">{feature.title}</div>
              <p className="home-card-text">{feature.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="home-section">
        <div className="home-section-head">
          <div className="eyebrow">How it works</div>
          <h2 className="home-h2">From raw message to logged action in three steps</h2>
        </div>
        <div className="home-steps">
          {STEPS.map((step) => (
            <div key={step.n} className="home-step">
              <span className="home-step-n">{step.n}</span>
              <div>
                <div className="home-step-title">{step.title}</div>
                <p className="home-card-text">{step.text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="home-foot">
          <span>
            Ask questions about your records in the{" "}
            <Link href="/copilot" className="link">
              AI Copilot
            </Link>
            .
          </span>
        </div>
      </section>
    </div>
  );
}
