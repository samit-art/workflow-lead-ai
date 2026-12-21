"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { Modal } from "@/components/ui/modal";
import { Notice, Spinner } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiSend } from "@/lib/client";
import {
  buildInviteLink,
  clearTeamSession,
  copyText,
  readTeamSession,
  saveTeamSession,
  subscribeTeamSession,
  type TeamSession,
} from "@/lib/team-client";

type Status = {
  workspace: "demo" | "empty" | null;
  mode: "live" | "mock";
  model: string;
  keyConfigured: boolean;
  counts: { leads: number; tickets: number; meetings: number; activity: number };
};

type TeamResponse = {
  created: boolean;
  workspaceId: string;
  company: string;
  displayName: string;
  role: string;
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

const PRIVACY_NOTE =
  "Zero personal data tracking: No personal logins or emails required. Workspaces are isolated by Team Access Code.";

const EMPTY_FORM = {
  company: "",
  workspaceId: "",
  accessCode: "",
  displayName: "",
  role: "",
};

type FormState = typeof EMPTY_FORM;

export function HomeView() {
  const router = useRouter();
  const toast = useToast();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<"empty" | "demo" | null>(null);

  const [session, setSession] = useState<TeamSession | null>(null);
  const [created, setCreated] = useState<TeamSession | null>(null);
  const [modal, setModal] = useState<"create" | "join" | null>(null);
  const [inviteId, setInviteId] = useState<string | null>(null);
  const [inviteInfo, setInviteInfo] = useState<{ state: "loading" | "found" | "missing"; company?: string } | null>(
    null,
  );
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"create" | "join" | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => {
    setSession(readTeamSession());
    return subscribeTeamSession(() => setSession(readTeamSession()));
  }, []);

  // Invite link: /?workspace=<workspaceId> locks the Workspace ID and opens the join dialog.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const workspaceParam = (params.get("workspace") ?? "").trim().toLowerCase();
    if (!workspaceParam) return;
    setInviteId(workspaceParam);
    setInviteInfo({ state: "loading" });

    fetch(`/api/workspace/team?id=${encodeURIComponent(workspaceParam)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("missing");
        return (await response.json()) as { company?: string };
      })
      .then((data) => setInviteInfo({ state: "found", company: data.company }))
      .catch(() => setInviteInfo({ state: "missing" }));

    const stored = readTeamSession();
    if (stored && stored.workspaceId === workspaceParam) return; // already in this workspace

    setForm({ ...EMPTY_FORM, workspaceId: workspaceParam });
    setFormError(null);
    setModal("join");
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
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
      clearTeamSession();
      setCreated(null);
      setSession(null);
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

  function openCreate() {
    setForm(EMPTY_FORM);
    setFormError(null);
    setModal("create");
  }

  function openJoin() {
    setForm({ ...EMPTY_FORM, workspaceId: inviteId ?? "" });
    setFormError(null);
    setModal("join");
  }

  function switchWorkspace() {
    clearTeamSession();
    setSession(null);
    setCreated(null);
    setCopied(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("workspace")) {
        url.searchParams.delete("workspace");
        window.history.replaceState({}, "", url.toString());
      }
    }
    toast.push("Switched workspace", { message: "Choose a demo, create a workspace or join a team.", tone: "info" });
  }

  function inviteLinkFor(workspaceId: string): string {
    return buildInviteLink(workspaceId);
  }

  async function copyInvite(workspaceId: string) {
    const link = inviteLinkFor(workspaceId);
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

  async function submitForm(kind: "create" | "join") {
    if (submitting) return;
    const displayName = form.displayName.trim();
    const role = form.role.trim();
    const accessCode = form.accessCode.trim().toUpperCase();

    if (kind === "create" && form.company.trim().length < 2) {
      setFormError("Add a company or team name.");
      return;
    }
    if (kind === "join" && form.workspaceId.trim().length < 3) {
      setFormError("Add the Workspace ID from your invite link.");
      return;
    }
    if (accessCode.length < 4) {
      setFormError("The Team Access Code must be at least 4 characters.");
      return;
    }
    if (displayName.length < 2) {
      setFormError("Add your display name so the team knows who did what.");
      return;
    }

    setFormError(null);
    setSubmitting(kind);
    try {
      const data = await apiSend<TeamResponse>("/api/workspace/team", "POST", {
        action: kind,
        company: form.company.trim(),
        workspaceId: form.workspaceId.trim().toLowerCase(),
        accessCode,
        displayName,
        role,
      });
      const next: TeamSession = {
        workspaceId: data.workspaceId,
        company: data.company,
        accessCode,
        displayName: data.displayName,
        role: data.role,
      };
      saveTeamSession(next);
      setSession(next);
      setModal(null);
      setCopied(false);

      if (kind === "create") {
        setCreated(next);
        toast.push("Business workspace created", {
          message: "Copy the invite link and share it with your team.",
          tone: "ok",
        });
      } else {
        toast.push(`Joined ${next.company}`, { message: `You are in as ${next.displayName}.`, tone: "ok" });
        router.push("/dashboard");
        router.refresh();
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Something went wrong. Try again.");
    } finally {
      setSubmitting(null);
    }
  }

  const workspace = status?.workspace ?? null;
  const live = status?.mode === "live";
  const totalRecords = status ? status.counts.leads + status.counts.tickets + status.counts.meetings : 0;
  const activeTeam = session ?? null;
  const joinLocked = Boolean(inviteId);
  const joinCompany = inviteInfo?.state === "found" ? inviteInfo.company : undefined;

  return (
    <div className="home">
      <section className="home-hero">
        <div className="home-hero-copy">
          <div className="eyebrow">Workflow &amp; Lead Automation AI</div>
          <h1 className="home-title">
            The control room for
            <br />
            <span className="home-title-accent">partner and support teams.</span>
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
            <button type="button" className="btn home-btn" onClick={openCreate} disabled={busy !== null}>
              <Icon name="shield" size={16} />
              Create Business Workspace
            </button>
            <button type="button" className="btn home-btn" onClick={openJoin} disabled={busy !== null}>
              <Icon name="user" size={16} />
              Join Team Workspace
            </button>
            <button type="button" className="btn btn-ghost home-btn" onClick={() => start("empty")} disabled={busy !== null}>
              {busy === "empty" ? <Spinner size={15} /> : <Icon name="plus" size={16} />}
              Start with Empty Workspace
            </button>
          </div>

          <div className="home-privacy" role="note" aria-label="Privacy note">
            <span className="home-privacy-icon">
              <Icon name="shield" size={14} />
            </span>
            <span>
              <strong>Zero personal data tracking:</strong> No personal logins or emails required. Workspaces are
              isolated by Team Access Code.
            </span>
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

          {activeTeam ? (
            <div className="card home-team" data-fresh={created ? "true" : undefined}>
              <div className="home-team-head">
                <span className="home-team-icon">
                  <Icon name={created ? "check" : "shield"} size={16} />
                </span>
                <div className="min-w-0">
                  <div className="home-team-title">
                    {created ? "Your business workspace is ready" : "Active business workspace"}
                  </div>
                  <div className="home-team-sub">
                    {activeTeam.company} · shared with your team by invite link
                  </div>
                </div>
              </div>

              <div className="home-team-grid">
                <div className="home-team-field">
                  <div className="kpi-label">Company / workspace</div>
                  <div className="home-team-value">{activeTeam.company}</div>
                </div>
                <div className="home-team-field">
                  <div className="kpi-label">Workspace ID</div>
                  <div className="home-team-value mono">{activeTeam.workspaceId}</div>
                </div>
                <div className="home-team-field">
                  <div className="kpi-label">You</div>
                  <div className="home-team-value">
                    {activeTeam.displayName}
                    {activeTeam.role ? <span className="home-team-role"> · {activeTeam.role}</span> : null}
                  </div>
                </div>
              </div>

              <div className="home-team-link">
                <div className="min-w-0 flex-1">
                  <div className="kpi-label">Invite link</div>
                  <div className="home-team-url mono">{inviteLinkFor(activeTeam.workspaceId)}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => void copyInvite(activeTeam.workspaceId)}
                  data-copied={copied ? "true" : undefined}
                >
                  <Icon name={copied ? "check" : "copy"} size={13} />
                  {copied ? "Copied!" : "Copy Invite Link"}
                </button>
              </div>

              <div className="home-team-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    router.push("/dashboard");
                    router.refresh();
                  }}
                >
                  <Icon name="arrow-right" size={13} />
                  Open dashboard
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={switchWorkspace}>
                  <Icon name="refresh" size={13} />
                  Switch Workspace
                </button>
              </div>
            </div>
          ) : workspace ? (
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
          ) : null}
        </div>

        <aside className="home-flow" aria-label="Workflow preview">
          <div className="home-flow-head">
            <span className="home-flow-title">
              <Icon name="sparkles" size={13} /> Workflow preview
            </span>
            <span className="home-flow-live">
              <i /> Automated
            </span>
          </div>
          <div className="home-flow-steps">
            <div className="home-flow-node" data-step="input">
              <span className="home-flow-icon">
                <Icon name="inbox" size={15} />
              </span>
              <div className="home-flow-copy">
                <div className="home-flow-label">Input</div>
                <div className="home-flow-name">Inbound lead, ticket or call</div>
                <div className="home-flow-note">Email · form · transcript</div>
              </div>
              <span className="home-flow-chip">Raw</span>
            </div>
            <div className="home-flow-link" aria-hidden="true">
              <span />
            </div>
            <div className="home-flow-node" data-step="ai">
              <span className="home-flow-icon">
                <Icon name="sparkles" size={15} />
              </span>
              <div className="home-flow-copy">
                <div className="home-flow-label">Gemini AI</div>
                <div className="home-flow-name">Extract · classify · draft</div>
                <div className="home-flow-note">Structured fields and a ready reply</div>
              </div>
              <span className="home-flow-chip" data-tone="ai">Reasoning</span>
            </div>
            <div className="home-flow-link" aria-hidden="true">
              <span />
            </div>
            <div className="home-flow-node" data-step="crm">
              <span className="home-flow-icon">
                <Icon name="database" size={15} />
              </span>
              <div className="home-flow-copy">
                <div className="home-flow-label">Automated CRM / Reply</div>
                <div className="home-flow-name">CRM updated, follow-up queued</div>
                <div className="home-flow-note">Reply drafted and routed to the audit log</div>
              </div>
              <span className="home-flow-chip" data-tone="ok">Done</span>
            </div>
          </div>
          <div className="home-flow-foot">
            <span>
              <Icon name="check" size={11} /> CRM synced
            </span>
            <span>
              <Icon name="check" size={11} /> Reply drafted
            </span>
            <span>
              <Icon name="check" size={11} /> Audit logged
            </span>
          </div>
        </aside>
      </section>

      <section className="home-section">
        <div className="home-section-head">
          <div className="eyebrow">Business Team Workspace</div>
          <h2 className="home-h2">A shared workspace for your whole team, with no personal logins</h2>
        </div>
        <div className="home-team-steps">
          <div className="card home-step-card">
            <span className="home-step-n">01</span>
            <div className="home-step-title">Create the workspace</div>
            <p className="home-card-text">
              The team lead enters the company name, a Team Access Code and a display name. FlowPilot creates a
              separate, empty workspace with its own leads, tickets, calls and audit log.
            </p>
          </div>
          <div className="card home-step-card">
            <span className="home-step-n">02</span>
            <div className="home-step-title">Share the invite link</div>
            <p className="home-card-text">
              One click copies a link like <span className="mono">/?workspace=&lt;workspaceId&gt;</span>. The link
              pre-fills and locks the Workspace ID for your teammates.
            </p>
          </div>
          <div className="card home-step-card">
            <span className="home-step-n">03</span>
            <div className="home-step-title">Teammates join with the code</div>
            <p className="home-card-text">
              A teammate types only the Team Access Code and a display name. Every AI action is recorded under that
              display name in the workspace audit log.
            </p>
          </div>
        </div>
        <div className="home-privacy home-privacy-wide" role="note">
          <span className="home-privacy-icon">
            <Icon name="shield" size={14} />
          </span>
          <span>{PRIVACY_NOTE}</span>
        </div>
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

      {/* Create Business Workspace */}
      <Modal
        open={modal === "create"}
        onClose={() => {
          if (!submitting) setModal(null);
        }}
        title="Create Business Workspace"
        subtitle="A private, shared workspace for your team. No personal logins or emails."
        width={540}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setModal(null)} disabled={submitting !== null}>
              Cancel
            </button>
            <button type="submit" form="create-team-form" className="btn btn-primary" disabled={submitting !== null}>
              {submitting === "create" ? <Spinner size={14} /> : <Icon name="shield" size={14} />}
              Create workspace
            </button>
          </>
        }
      >
        <form
          id="create-team-form"
          className="team-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submitForm("create");
          }}
        >
          {formError ? <Notice tone="danger">{formError}</Notice> : null}
          <div>
            <label className="label" htmlFor="team-company">
              Company / Team Name
            </label>
            <input
              id="team-company"
              className="input"
              placeholder="e.g., YouTube Creator Ops"
              value={form.company}
              onChange={(event) => setForm((current) => ({ ...current, company: event.target.value }))}
              maxLength={80}
              autoFocus
            />
          </div>
          <div>
            <label className="label" htmlFor="team-code-create">
              Team Access Code / Passkey
            </label>
            <input
              id="team-code-create"
              className="input mono"
              placeholder="e.g., YT-OPS-2026"
              value={form.accessCode}
              onChange={(event) => setForm((current) => ({ ...current, accessCode: event.target.value }))}
              maxLength={64}
              autoComplete="new-password"
            />
            <div className="hint">Share this code with your team. It is stored only as a one-way hash.</div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="team-name-create">
                Your Display Name
              </label>
              <input
                id="team-name-create"
                className="input"
                placeholder="e.g., Alex"
                value={form.displayName}
                onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))}
                maxLength={60}
              />
            </div>
            <div>
              <label className="label" htmlFor="team-role-create">
                Your Role
              </label>
              <input
                id="team-role-create"
                className="input"
                placeholder="e.g., Partner Manager"
                value={form.role}
                onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
                maxLength={60}
              />
            </div>
          </div>
          <div className="home-privacy">
            <span className="home-privacy-icon">
              <Icon name="shield" size={14} />
            </span>
            <span>{PRIVACY_NOTE}</span>
          </div>
        </form>
      </Modal>

      {/* Join Team Workspace */}
      <Modal
        open={modal === "join"}
        onClose={() => {
          if (!submitting) setModal(null);
        }}
        title="Join Team Workspace"
        subtitle={
          joinCompany
            ? `Join ${joinCompany}. Type the Team Access Code and your display name.`
            : "Enter the Workspace ID, the Team Access Code and your display name."
        }
        width={540}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setModal(null)} disabled={submitting !== null}>
              Cancel
            </button>
            <button type="submit" form="join-team-form" className="btn btn-primary" disabled={submitting !== null}>
              {submitting === "join" ? <Spinner size={14} /> : <Icon name="arrow-right" size={14} />}
              Join workspace
            </button>
          </>
        }
      >
        <form
          id="join-team-form"
          className="team-form"
          onSubmit={(event) => {
            event.preventDefault();
            void submitForm("join");
          }}
        >
          {formError ? <Notice tone="danger">{formError}</Notice> : null}
          {inviteInfo?.state === "missing" && !formError ? (
            <Notice tone="warn">
              This invite link does not match a workspace on this server. Check the link with your team lead, or enter
              the Workspace ID manually.
            </Notice>
          ) : null}
          {joinLocked && inviteInfo?.state === "found" ? (
            <Notice tone="ok">
              Invite link verified. Workspace ID is locked to <strong>{inviteId}</strong>.
            </Notice>
          ) : null}
          <div>
            <label className="label" htmlFor="team-workspace-id">
              Workspace ID
            </label>
            <div className="team-locked">
              <input
                id="team-workspace-id"
                className="input mono"
                placeholder="e.g., youtube-creator-ops-k7m2xq"
                value={form.workspaceId}
                onChange={(event) => {
                  if (joinLocked) return;
                  setForm((current) => ({ ...current, workspaceId: event.target.value }));
                }}
                readOnly={joinLocked}
                aria-readonly={joinLocked}
                maxLength={80}
                autoFocus={!joinLocked}
              />
              {joinLocked ? (
                <span className="team-lock-badge" aria-hidden="true">
                  <Icon name="shield" size={12} /> Locked by invite link
                </span>
              ) : null}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="team-code-join">
              Team Access Code
            </label>
            <input
              id="team-code-join"
              className="input mono"
              placeholder="e.g., YT-OPS-2026"
              value={form.accessCode}
              onChange={(event) => setForm((current) => ({ ...current, accessCode: event.target.value }))}
              maxLength={64}
              autoComplete="off"
              autoFocus={joinLocked}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="team-name-join">
                Your Display Name
              </label>
              <input
                id="team-name-join"
                className="input"
                placeholder="e.g., Alex"
                value={form.displayName}
                onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))}
                maxLength={60}
              />
            </div>
            <div>
              <label className="label" htmlFor="team-role-join">
                Your Role <span style={{ fontWeight: 400 }}>(optional)</span>
              </label>
              <input
                id="team-role-join"
                className="input"
                placeholder="e.g., Partner Manager"
                value={form.role}
                onChange={(event) => setForm((current) => ({ ...current, role: event.target.value }))}
                maxLength={60}
              />
            </div>
          </div>
          <div className="home-privacy">
            <span className="home-privacy-icon">
              <Icon name="shield" size={14} />
            </span>
            <span>{PRIVACY_NOTE}</span>
          </div>
        </form>
      </Modal>
    </div>
  );
}
