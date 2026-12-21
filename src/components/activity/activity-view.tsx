"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Badge, EmptyState, Notice, PageHeader, SkeletonRows, StatCard } from "@/components/ui/primitives";
import { apiGet } from "@/lib/client";
import { KIND_ICON, KIND_LABEL } from "@/lib/activity-meta";
import { clockTime, relativeTime, shortDate } from "@/lib/format";
import type { ActivityEvent, ActivityKind } from "@/lib/types";

type Payload = { events: ActivityEvent[]; total: number; kinds: string[] };

const FILTERS: { value: string; label: string }[] = [
  { value: "all", label: "All activity" },
  { value: "lead_created", label: "Leads captured" },
  { value: "lead_followup", label: "Follow-ups" },
  { value: "sequence_scheduled", label: "Sequences" },
  { value: "crm_update", label: "CRM updates" },
  { value: "ticket_triage", label: "Triage" },
  { value: "meeting_summary", label: "Call summaries" },
  { value: "sheets_sync", label: "Sheets sync" },
  { value: "export", label: "Exports" },
  { value: "system", label: "System" },
];

export function ActivityView() {
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  const [total, setTotal] = useState(0);
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: "200" });
      if (kind !== "all") params.set("kind", kind);
      const payload = await apiGet<Payload>(`/api/activity?${params.toString()}`);
      setEvents(payload.events);
      setTotal(payload.total);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load the audit log");
    }
  }, [kind]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!events) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return events;
    return events.filter((event) =>
      `${event.title} ${event.detail} ${event.entityLabel}`.toLowerCase().includes(needle),
    );
  }, [events, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, ActivityEvent[]>();
    for (const event of filtered) {
      const key = shortDate(event.ts);
      const list = map.get(key) ?? [];
      list.push(event);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [filtered]);

  const stats = useMemo(() => {
    const list = events ?? [];
    const minutes = list.reduce((sum, event) => sum + (event.minutesSaved || 0), 0);
    // AI events carry a mode (live/mock). In a team workspace the actor is the teammate's
    // display name, so mode is what marks the action as AI work.
    const isAi = (event: ActivityEvent) => event.actor === "AI" || event.mode !== null;
    return {
      minutes,
      hours: Math.round((minutes / 60) * 10) / 10,
      ai: list.filter(isAi).length,
      systems: list.filter((event) => event.actor === "System").length,
      human: list.filter((event) => event.actor !== "AI" && event.actor !== "System" && event.mode === null).length,
    };
  }, [events]);

  return (
    <>
      <PageHeader
        eyebrow="Governance"
        title="Audit log"
        description="A record of every automated action: what changed, on which record, in which mode, and who on the team requested it. In a business workspace, each action carries the teammate's display name."
        actions={
          <button className="btn" onClick={() => void load()}>
            <Icon name="refresh" size={14} />
            Refresh
          </button>
        }
      />

      {error ? <div className="mb-4"><Notice tone="danger">{error}</Notice></div> : null}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-3.5">
        <StatCard label="Total events" value={String(total)} icon="activity" foot="Newest 200 shown" />
        <StatCard label="AI actions" value={String(stats.ai)} icon="robot" foot="Drafting, extraction, routing" />
        <StatCard label="Time reclaimed" value={`${stats.hours}h`} icon="clock" foot={`${stats.minutes} minutes logged`} />
        <StatCard label="Teammate actions" value={String(stats.human)} icon="user" foot={`${stats.systems} system events`} />
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b" style={{ borderColor: "var(--line)" }}>
          <div className="relative flex-1 min-w-[200px]">
            <Icon name="search" size={14} style={{ position: "absolute", left: 10, top: 10, color: "var(--muted)" }} />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="Search the log…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select className="select" style={{ width: 170 }} value={kind} onChange={(event) => setKind(event.target.value)}>
            {FILTERS.map((filter) => (
              <option key={filter.value} value={filter.value}>{filter.label}</option>
            ))}
          </select>
          <span className="text-[11.5px] ml-auto" style={{ color: "var(--muted)" }}>
            {filtered.length} events
          </span>
        </div>

        {events === null ? (
          <SkeletonRows rows={6} height={52} />
        ) : filtered.length === 0 ? (
          <EmptyState icon="activity" title="No events match" description="Try a different filter or clear the search." />
        ) : (
          <div className="scroll-thin" style={{ maxHeight: "70vh", overflow: "auto" }}>
            {grouped.map(([day, list]) => (
              <div key={day}>
                <div
                  className="sticky top-0 z-[1] px-4 py-2 text-[10.5px] font-bold uppercase tracking-[0.08em] border-y"
                  style={{ background: "var(--surface-2)", borderColor: "var(--line)", color: "var(--muted)" }}
                >
                  {day}
                </div>
                {list.map((event) => (
                  <div key={event.id} className="flex items-start gap-3 px-4 py-3 border-b" style={{ borderColor: "var(--line)" }}>
                    <span
                      className="grid place-items-center rounded-[8px] border shrink-0"
                      style={{ width: 28, height: 28, borderColor: "var(--line)", background: "var(--surface-2)", color: "var(--ink-2)" }}
                    >
                      <Icon name={KIND_ICON[event.kind]} size={13} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[12.5px] font-semibold">{event.title}</span>
                        <Badge tone={event.actor === "AI" ? "accent" : event.actor === "System" ? "neutral" : "info"}>
                          {event.actor}
                        </Badge>
                        <span className="chip">{KIND_LABEL[event.kind as ActivityKind] ?? event.kind}</span>
                        {event.mode ? <span className="chip">{event.mode === "live" ? "gemini" : "mock"}</span> : null}
                      </div>
                      <div className="text-[11.5px] mt-0.5" style={{ color: "var(--muted)" }}>{event.detail}</div>
                      <div className="text-[10.5px] mt-1" style={{ color: "var(--muted)" }}>
                        {event.entityLabel} · {event.entityType}
                        {event.entityId ? ` · ${event.entityId}` : ""}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[11px] font-semibold" style={{ fontVariantNumeric: "tabular-nums" }}>
                        {clockTime(event.ts)}
                      </div>
                      <div className="text-[10px]" style={{ color: "var(--muted)" }}>{relativeTime(event.ts)}</div>
                      {event.minutesSaved > 0 ? <div className="chip mt-1">−{event.minutesSaved} min</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
