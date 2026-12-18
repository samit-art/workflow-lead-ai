"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Badge, EmptyState, Notice, PageHeader, SkeletonRows, Spinner, TypingDots, priorityTone, sentimentTone } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiGet, apiSend } from "@/lib/client";
import { clockTime, relativeTime, truncate } from "@/lib/format";
import { SAMPLE_MESSAGES } from "@/lib/samples";
import type { AiMode, Ticket } from "@/lib/types";

type Payload = {
  tickets: Ticket[];
  summary: { open: number; awaitingTriage: number; p0: number };
};

type AiInfo = { mode: AiMode; model: string; latencyMs: number; notice: string | null };

type Filter = "all" | "new" | "p0" | "triaged";

function slaLabel(iso: string): { text: string; late: boolean } {
  const diff = new Date(iso).getTime() - Date.now();
  const minutes = Math.round(Math.abs(diff) / 60_000);
  if (diff < 0) return { text: `${minutes}m overdue`, late: true };
  if (minutes < 60) return { text: `${minutes}m left`, late: false };
  return { text: `${Math.round(minutes / 60)}h left`, late: false };
}

export function InboxWorkspace() {
  const toast = useToast();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [simulating, setSimulating] = useState(false);

  const load = useCallback(async () => {
    try {
      const payload = await apiGet<Payload>("/api/tickets");
      setData(payload);
      setSelectedId((current) => current ?? payload.tickets[0]?.id ?? null);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load the inbox");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const tickets = data?.tickets ?? [];
  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null;

  const filtered = useMemo(() => {
    return tickets.filter((ticket) => {
      if (filter === "new") return ticket.status === "New";
      if (filter === "p0") return ticket.priority === "P0";
      if (filter === "triaged") return ticket.status === "Triaged";
      return true;
    });
  }, [tickets, filter]);

  const awaiting = tickets.filter((ticket) => ticket.status === "New");

  const stats = useMemo(() => {
    const open = tickets.filter((ticket) => ticket.status !== "Resolved");
    return {
      open: open.length,
      awaiting: awaiting.length,
      urgent: open.filter((ticket) => ticket.priority === "P0" || ticket.priority === "P1").length,
      replies: tickets.filter((ticket) => ticket.suggestedReply).length,
    };
  }, [tickets, awaiting.length]);

  function upsert(ticket: Ticket) {
    setData((current) => {
      if (!current) return current;
      const exists = current.tickets.some((item) => item.id === ticket.id);
      const tickets = exists
        ? current.tickets.map((item) => (item.id === ticket.id ? ticket : item))
        : [ticket, ...current.tickets];
      return {
        ...current,
        tickets,
        summary: {
          open: tickets.filter((item) => item.status !== "Resolved").length,
          awaitingTriage: tickets.filter((item) => item.status === "New").length,
          p0: tickets.filter((item) => item.priority === "P0" && item.status !== "Resolved").length,
        },
      };
    });
  }

  async function triage(ticket: Ticket, quiet = false) {
    setBusyId(ticket.id);
    try {
      const result = await apiSend<{ ticket: Ticket; ai: AiInfo }>(`/api/tickets/${ticket.id}/triage`, "POST");
      upsert(result.ticket);
      setNotice(result.ai.notice);
      if (!quiet) {
        toast.push(`Routed to ${result.ticket.queue}`, {
          message: `${result.ticket.priority} · ${result.ticket.category} · ${Math.round(result.ticket.confidence * 100)}% confidence. Suggested reply drafted.`,
          tone: result.ticket.priority === "P0" ? "danger" : "ok",
        });
      }
      return result.ticket;
    } catch (caught) {
      toast.push("Triage failed", { message: caught instanceof Error ? caught.message : "Unknown error", tone: "danger" });
      return null;
    } finally {
      setBusyId(null);
    }
  }

  async function triageAll() {
    if (!awaiting.length) return;
    toast.push(`Triaging ${awaiting.length} message${awaiting.length > 1 ? "s" : ""}…`, { tone: "info" });
    for (const ticket of awaiting) {
      await triage(ticket, true);
    }
    toast.push("Queue triaged", { message: "Every new message has a category, queue and suggested reply.", tone: "ok" });
  }

  async function simulate() {
    if (simulating) return;
    setSimulating(true);
    try {
      const sample = SAMPLE_MESSAGES[sampleIndex % SAMPLE_MESSAGES.length];
      const result = await apiSend<{ ticket: Ticket }>("/api/tickets", "POST", sample);
      upsert(result.ticket);
      setSelectedId(result.ticket.id);
      setFilter("all");
      setSampleIndex((index) => index + 1);
      toast.push("New message received", { message: `${result.ticket.fromName} · ${result.ticket.org}`, tone: "info" });
    } catch (caught) {
      toast.push("Could not simulate a message", {
        message: caught instanceof Error ? caught.message : "Unknown error",
        tone: "danger",
      });
    } finally {
      setSimulating(false);
    }
  }

  async function setStatus(ticket: Ticket, status: Ticket["status"]) {
    try {
      const result = await apiSend<{ ticket: Ticket }>(`/api/tickets/${ticket.id}`, "PATCH", { status });
      upsert(result.ticket);
      toast.push(`Marked ${status.toLowerCase()}`, { message: ticket.subject, tone: "ok" });
    } catch (caught) {
      toast.push("Update failed", { message: caught instanceof Error ? caught.message : "Unknown error", tone: "danger" });
    }
  }

  async function copyReply(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.push("Reply copied", { tone: "ok" });
    } catch {
      toast.push("Clipboard unavailable", { message: "Select the reply text manually.", tone: "warn" });
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Support automation"
        title="Support inbox"
        description="Incoming creator and customer messages are classified, prioritised, routed to the right queue and answered with a suggested reply."
        actions={
          <>
            <button className="btn" onClick={triageAll} disabled={!awaiting.length || busyId !== null}>
              <Icon name="sparkles" size={14} />
              Triage all{awaiting.length ? ` (${awaiting.length})` : ""}
            </button>
            <button className="btn btn-primary" onClick={simulate} disabled={simulating}>
              {simulating ? <Spinner size={13} /> : <Icon name="inbox" size={14} />}
              Simulate incoming
            </button>
          </>
        }
      />

      {error ? <div className="mb-4"><Notice tone="danger">{error}</Notice></div> : null}
      {notice ? (
        <div className="mb-3">
          <Notice tone="warn">{notice}</Notice>
        </div>
      ) : null}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3.5">
        {[
          { label: "Open messages", value: String(stats.open) },
          { label: "Awaiting triage", value: String(stats.awaiting) },
          { label: "P0 / P1 open", value: String(stats.urgent) },
          { label: "Replies drafted", value: String(stats.replies) },
        ].map((item) => (
          <div key={item.label} className="card metric-card px-3.5 py-3">
            <div className="kpi-label">{item.label}</div>
            <div className="metric-value mt-0.5">{item.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-3.5 lg:grid-cols-[340px_1fr] items-start">
        <section className="card overflow-hidden">
          <div className="px-3 py-2.5 border-b" style={{ borderColor: "var(--line)" }}>
            <div className="segmented w-full">
              {(
                [
                  ["all", "All"],
                  ["new", "New"],
                  ["p0", "P0"],
                  ["triaged", "Triaged"],
                ] as [Filter, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  data-active={filter === value}
                  onClick={() => setFilter(value)}
                  style={{ flex: 1 }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {data === null ? (
            <SkeletonRows rows={5} height={56} />
          ) : filtered.length === 0 ? (
            <EmptyState icon="inbox" title="Nothing in this view" description="Switch filters or simulate an incoming message." />
          ) : (
            <div className="scroll-thin" style={{ maxHeight: 640, overflow: "auto" }}>
              {filtered.map((ticket) => {
                const active = ticket.id === selectedId;
                return (
                  <button
                    key={ticket.id}
                    onClick={() => setSelectedId(ticket.id)}
                    className="w-full text-left px-3.5 py-3 border-b"
                    style={{
                      borderColor: "var(--line)",
                      background: active ? "var(--selected)" : "transparent",
                      boxShadow: active ? "inset 2px 0 0 var(--accent)" : "none",
                      border: "none",
                      borderBottom: "1px solid var(--line)",
                      cursor: "pointer",
                    }}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <Badge tone={priorityTone(ticket.priority)}>{ticket.priority}</Badge>
                      <span className="chip">{ticket.category}</span>
                      <span className="ml-auto text-[10.5px]" style={{ color: "var(--muted)" }}>
                        {relativeTime(ticket.receivedAt)}
                      </span>
                    </div>
                    <div className="text-[12.5px] font-semibold" style={{ lineHeight: 1.35 }}>
                      {truncate(ticket.subject, 62)}
                    </div>
                    <div className="text-[11px] mt-0.5 flex items-center gap-1.5" style={{ color: "var(--muted)" }}>
                      <span className="truncate">{ticket.fromName} · {ticket.org}</span>
                      {ticket.status === "New" ? <span className="badge" data-tone="warn" style={{ height: 17, marginLeft: "auto" }}>new</span> : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {selected ? (
          <TicketDetail
            ticket={selected}
            busy={busyId === selected.id}
            onTriage={() => void triage(selected)}
            onStatus={(status) => void setStatus(selected, status)}
            onCopy={() => void copyReply(selected.suggestedReply)}
          />
        ) : (
          <section className="card">
            <EmptyState icon="mail" title="Select a message" description="Pick a message on the left to see the triage result." />
          </section>
        )}
      </div>
    </>
  );
}

function TicketDetail({
  ticket,
  busy,
  onTriage,
  onStatus,
  onCopy,
}: {
  ticket: Ticket;
  busy: boolean;
  onTriage: () => void;
  onStatus: (status: Ticket["status"]) => void;
  onCopy: () => void;
}) {
  const sla = slaLabel(ticket.slaDueAt);
  const triaged = ticket.triagedAt !== null;

  return (
    <section className="card overflow-hidden">
      <div className="px-5 py-4 border-b" style={{ borderColor: "var(--line)" }}>
        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
          <Badge tone={priorityTone(ticket.priority)}>{ticket.priority}</Badge>
          <Badge tone={ticket.status === "New" ? "warn" : ticket.status === "Resolved" ? "ok" : "neutral"}>{ticket.status}</Badge>
          <span className="chip">{ticket.queue}</span>
          {triaged ? <span className="chip">{Math.round(ticket.confidence * 100)}% confidence</span> : null}
          <span className="ml-auto text-[11px]" style={{ color: sla.late ? "var(--danger)" : "var(--muted)" }}>
            <Icon name="clock" size={11} style={{ display: "inline", marginRight: 3 }} />
            {sla.text}
          </span>
        </div>
        <h2 className="text-[15px] font-semibold" style={{ letterSpacing: "-0.015em" }}>{ticket.subject}</h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11.5px]" style={{ color: "var(--muted)" }}>
          <span className="flex items-center gap-1.5">
            <span className="avatar" style={{ width: 22, height: 22, fontSize: 9, borderRadius: 6 }}>
              {ticket.fromName.slice(0, 2).toUpperCase()}
            </span>
            {ticket.fromName} · {ticket.fromEmail}
          </span>
          <span>{ticket.org}</span>
          <span>{clockTime(ticket.receivedAt)}</span>
        </div>
      </div>

      <div className="px-5 py-4">
        <p className="text-[12.5px] whitespace-pre-wrap" style={{ color: "var(--ink-2)", lineHeight: 1.65 }}>
          {ticket.body}
        </p>

        {triaged ? (
          <>
            <div className="divider my-4" />
            <div className="flex items-center justify-between mb-3">
              <span className="eyebrow">AI triage result</span>
              <div className="flex gap-1.5">
                <button className="btn btn-sm" onClick={onTriage} disabled={busy}>
                  {busy ? <Spinner size={12} /> : <Icon name="refresh" size={12} />}
                  Re-run triage
                </button>
                <button className="btn btn-sm" onClick={() => onStatus("Resolved")}>
                  <Icon name="check" size={12} />
                  Resolve
                </button>
              </div>
            </div>

            {busy ? (
              <div className="mb-3">
                <TypingDots label="Gemini is re-running triage…" />
              </div>
            ) : null}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: "Category", value: ticket.category },
                { label: "Priority", value: ticket.priority },
                { label: "Sentiment", value: ticket.sentiment },
                { label: "Routed to", value: ticket.queue },
              ].map((item) => (
                <div key={item.label} className="rounded-[9px] border px-2.5 py-2" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
                  <div className="text-[10px] uppercase tracking-wide" style={{ color: "var(--muted)" }}>{item.label}</div>
                  <div className="text-[12px] font-semibold mt-0.5">{item.value}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
              <Badge tone={sentimentTone(ticket.sentiment)} dot>{ticket.sentiment}</Badge>
              {ticket.tags.map((tag) => (
                <span key={tag} className="chip">#{tag}</span>
              ))}
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="eyebrow">Suggested reply</span>
                <div className="flex gap-1.5">
                  <button className="btn btn-sm btn-ghost" onClick={onCopy}>
                    <Icon name="copy" size={12} />
                    Copy
                  </button>
                  <button className="btn btn-sm btn-primary" onClick={() => onStatus("Waiting")}>
                    <Icon name="send" size={12} />
                    Approve & send
                  </button>
                </div>
              </div>
              <div className="email-preview">{ticket.suggestedReply}</div>
            </div>
          </>
        ) : busy ? (
          <div className="mt-4 rounded-[10px] border px-4 py-4" style={{ borderColor: "var(--line)", background: "var(--surface-2)" }}>
            <TypingDots label="Gemini is classifying the message and drafting a reply…" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="rounded-[9px] border px-2.5 py-2" style={{ borderColor: "var(--line)" }}>
                  <div className="skeleton" style={{ height: 8, width: 40 }} />
                  <div className="skeleton mt-2" style={{ height: 12, width: "75%" }} />
                </div>
              ))}
            </div>
            <div className="skeleton mt-3" style={{ height: 10, width: "92%" }} />
            <div className="skeleton mt-2" style={{ height: 10, width: "64%" }} />
          </div>
        ) : (
          <div className="mt-4 rounded-[10px] border border-dashed px-4 py-5 text-center" style={{ borderColor: "var(--line-2)" }}>
            <div className="text-[12.5px] font-semibold">Not triaged yet</div>
            <div className="text-[11.5px] mt-1 mb-3" style={{ color: "var(--muted)" }}>
              The AI will classify the message, pick the queue, set the SLA and draft a reply.
            </div>
            <button className="btn btn-primary btn-sm" onClick={onTriage} disabled={busy}>
              {busy ? <Spinner size={12} /> : <Icon name="sparkles" size={12} />}
              {busy ? "Triaging…" : "Triage with AI"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
