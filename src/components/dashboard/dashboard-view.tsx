"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { KIND_ICON } from "@/lib/activity-meta";
import { Badge, Notice, PageHeader, SkeletonRows, StatCard, priorityTone, sentimentTone } from "@/components/ui/primitives";
import { apiGet } from "@/lib/client";
import { money, relativeTime, truncate } from "@/lib/format";
import type { DashboardMetrics } from "@/lib/metrics";
import type { ActivityEvent, AiMode, Lead, Ticket } from "@/lib/types";

type Payload = {
  metrics: DashboardMetrics;
  mode: AiMode;
  activity: ActivityEvent[];
  leads: Lead[];
  tickets: Ticket[];
};

const STAGE_ORDER = ["New", "Qualified", "Discovery", "Proposal", "Negotiation", "Closed Won", "Closed Lost"];

export function DashboardView() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await apiGet<Payload>("/api/metrics"));
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load metrics");
    }
  }, []);

  useEffect(() => {
    void load();
    const interval = setInterval(() => void load(), 30_000);
    return () => clearInterval(interval);
  }, [load]);

  if (!data) {
    return (
      <>
        <PageHeader eyebrow="Workspace overview" title="Automation control room" description="Loading live metrics…" />
        {error ? <Notice tone="danger">{error}</Notice> : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 mt-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="card p-4">
              <div className="skeleton" style={{ height: 12, width: 90 }} />
              <div className="skeleton mt-3" style={{ height: 30, width: 70 }} />
              <div className="skeleton mt-3" style={{ height: 10, width: 120 }} />
            </div>
          ))}
        </div>
        <div className="card mt-4">
          <SkeletonRows rows={5} />
        </div>
      </>
    );
  }

  const { metrics, activity, tickets } = data;
  const maxStage = Math.max(1, ...metrics.pipelineByStage.map((stage) => stage.value));
  const maxVolume = Math.max(1, ...metrics.volumeByDay.map((day) => day.count));

  return (
    <>
      <PageHeader
        eyebrow="Workspace overview"
        title="Automation control room"
        description="Every lead, ticket and call is enriched, routed and logged automatically. This is the current state of the workspace."
        actions={
          <>
            <Link href="/leads?new=1" className="btn btn-primary">
              <Icon name="plus" size={14} />
              New lead
            </Link>
            <Link href="/inbox" className="btn">
              <Icon name="inbox" size={14} />
              Open inbox
            </Link>
          </>
        }
      />

      {data.mode === "mock" ? (
        <div className="mb-4">
          <Notice tone="warn">
            <strong>Demo Mode is active.</strong> All AI calls use the built-in mock engine with realistic sample data.
            Add <span className="mono">GEMINI_API_KEY</span> to <span className="mono">.env.local</span> and restart to switch
            to Gemini for drafting, extraction and classification.
          </Notice>
        </div>
      ) : (
        <div className="mb-4">
          <Notice tone="ok">
            <strong>Live AI is active.</strong> Drafting, extraction and triage are running against Gemini with structured
            JSON schemas.
          </Notice>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <StatCard
          label="Leads followed up"
          value={String(metrics.leadsFollowedUp)}
          icon="mail"
          trend="accent"
          foot={`${metrics.followUpsScheduled} steps queued · ${metrics.atRiskLeads} at risk`}
        />
        <StatCard
          label="Tickets triaged"
          value={String(metrics.ticketsTriaged)}
          icon="inbox"
          foot={`${metrics.awaitingTriage} awaiting triage · ${metrics.openP0} P0 open`}
        />
        <StatCard
          label="Hours saved"
          value={`${metrics.hoursSaved}`}
          icon="clock"
          foot={`${metrics.minutesSaved} minutes of manual work removed`}
        />
        <StatCard
          label="CRM updates"
          value={String(metrics.crmUpdates)}
          icon="database"
          foot={`${metrics.automationRate}% of actions fully automated`}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-3.5 mt-3.5">
        <section className="card flex flex-col min-w-0">
          <div className="card-head">
            <div>
              <div className="card-title">Activity log</div>
              <div className="card-sub">Every automated action, newest first</div>
            </div>
            <Link href="/activity" className="btn btn-sm btn-ghost">
              Full audit
              <Icon name="arrow-right" size={13} />
            </Link>
          </div>
          <div className="px-5 py-4">
            {activity.length === 0 ? (
              <div className="text-[12.5px]" style={{ color: "var(--muted)" }}>
                No automated actions yet. Add a lead or a ticket to start the log.
              </div>
            ) : null}
            <div className="timeline">
              {activity.slice(0, 8).map((event) => (
                <div key={event.id} className="timeline-item">
                  <span
                    className="timeline-dot"
                    data-tone={event.actor === "AI" ? "ok" : event.kind === "system" ? "neutral" : "warn"}
                  />
                  <div className="flex items-start gap-2.5">
                    <span
                      className="grid place-items-center rounded-[7px] border shrink-0"
                      style={{
                        width: 24,
                        height: 24,
                        borderColor: "var(--line)",
                        background: "var(--surface-2)",
                        color: "var(--ink-2)",
                      }}
                    >
                      <Icon name={KIND_ICON[event.kind]} size={12} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[12.5px] font-semibold">{event.title}</span>
                        <span className="text-[10.5px]" style={{ color: "var(--muted)" }}>
                          {relativeTime(event.ts)}
                        </span>
                        {event.minutesSaved > 0 ? (
                          <span className="chip">−{event.minutesSaved} min</span>
                        ) : null}
                      </div>
                      <div className="text-[11.5px] mt-0.5" style={{ color: "var(--muted)" }}>
                        {truncate(event.detail, 150)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-3.5 min-w-0">
          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">Pipeline by stage</div>
                <div className="card-sub">{money(metrics.openPipeline)} open · {money(metrics.wonPipeline)} won</div>
              </div>
            </div>
            <div className="px-5 py-4 space-y-2.5">
              {STAGE_ORDER.map((stage) => {
                const row = metrics.pipelineByStage.find((item) => item.stage === stage) ?? { count: 0, value: 0 };
                return (
                  <div key={stage}>
                    <div className="flex items-center justify-between text-[11.5px] mb-1">
                      <span style={{ color: "var(--ink-2)", fontWeight: 550 }}>{stage}</span>
                      <span style={{ color: "var(--muted)" }}>
                        {row.count} · {money(row.value)}
                      </span>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.round((row.value / maxStage) * 100)}%`,
                          opacity: row.value === 0 ? 0 : 1,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div className="card-title">Automation volume</div>
              <span className="chip">last 7 days</span>
            </div>
            <div className="px-5 py-4">
              <div className="flex items-end justify-between gap-1.5" style={{ height: 76 }}>
                {metrics.volumeByDay.map((day) => (
                  <div key={day.day} className="flex-1 flex flex-col items-center gap-1.5">
                    <div
                      title={`${day.count} actions · ${day.minutes} min saved`}
                      style={{
                        width: "100%",
                        height: `${Math.max(4, Math.round((day.count / maxVolume) * 56))}px`,
                        borderRadius: 4,
                        background: day.count ? "linear-gradient(180deg, var(--accent-2), var(--accent))" : "var(--track-bg)",
                      }}
                    />
                    <span className="text-[10px]" style={{ color: "var(--muted)" }}>
                      {day.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="divider my-3" />
              <div className="flex items-center justify-between text-[11.5px]">
                <span style={{ color: "var(--muted)" }}>Autonomous actions</span>
                <span className="font-semibold">{metrics.automationRate}%</span>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-3.5 mt-3.5">
        <section className="card min-w-0">
          <div className="card-head">
            <div>
              <div className="card-title">Open queues</div>
              <div className="card-sub">Messages waiting on a human decision</div>
            </div>
            <Link href="/inbox" className="btn btn-sm btn-ghost">
              Triage
              <Icon name="arrow-right" size={13} />
            </Link>
          </div>
          <div className="divide-y" style={{ borderColor: "var(--line)" }}>
            {tickets.length === 0 ? (
              <div className="px-5 py-6 text-[12.5px]" style={{ color: "var(--muted)" }}>
                No open messages. The queue is clear.
              </div>
            ) : (
              tickets.map((ticket) => (
                <div key={ticket.id} className="px-5 py-3 flex items-start gap-3">
                  <Badge tone={priorityTone(ticket.priority)}>{ticket.priority}</Badge>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-semibold truncate">{ticket.subject}</div>
                    <div className="text-[11px] mt-0.5" style={{ color: "var(--muted)" }}>
                      {ticket.org} · {ticket.category} · {ticket.queue}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge tone={ticket.status === "New" ? "warn" : "neutral"}>{ticket.status}</Badge>
                    <div className="text-[10px] mt-1" style={{ color: "var(--muted)" }}>
                      {relativeTime(ticket.receivedAt)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">Attention needed</div>
              <div className="card-sub">Accounts with risk signals</div>
            </div>
          </div>
          <div className="px-5 py-3">
            {data.leads.filter((lead) => lead.sentiment === "At Risk" || lead.sentiment === "Negative" || lead.priority === "High")
              .length === 0 ? (
              <div className="text-[12.5px] py-3" style={{ color: "var(--muted)" }}>
                No accounts need attention right now.
              </div>
            ) : null}
            {data.leads
              .filter((lead) => lead.sentiment === "At Risk" || lead.sentiment === "Negative" || lead.priority === "High")
              .slice(0, 4)
              .map((lead) => (
                <Link
                  key={lead.id}
                  href="/leads"
                  className="flex items-center gap-2.5 py-2.5 no-underline"
                  style={{ color: "inherit", borderBottom: "1px solid var(--line)" }}
                >
                  <div className="avatar shrink-0">{lead.name.slice(0, 2).toUpperCase()}</div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-semibold truncate">{lead.company}</div>
                    <div className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
                      {lead.nextAction}
                    </div>
                  </div>
                  <Badge tone={sentimentTone(lead.sentiment)} dot>
                    {lead.sentiment}
                  </Badge>
                </Link>
              ))}
            <div className="flex items-center justify-between pt-3 text-[11.5px]" style={{ color: "var(--muted)" }}>
              <span>{metrics.meetingsSummarised} calls summarised</span>
              <Link href="/meetings" className="link">
                Summarise a call
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
