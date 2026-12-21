"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Badge, EmptyState, Notice, PageHeader, SkeletonRows, priorityTone, sentimentTone, stageTone } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiGet, apiSend, downloadBlob, teamHeaders } from "@/lib/client";
import { money, relativeTime } from "@/lib/format";
import { DEAL_STAGES, LEAD_PRIORITIES, OWNERS } from "@/lib/types";
import type { DealStage, Lead, LeadPriority } from "@/lib/types";
import { LeadDrawer } from "./lead-drawer";
import { NewLeadDrawer } from "./new-lead-drawer";
import { SheetsDialog } from "./sheets-dialog";

export function LeadsWorkspace() {
  const toast = useToast();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [priority, setPriority] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [sheetsOpen, setSheetsOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const payload = await apiGet<{ leads: Lead[] }>("/api/leads");
      setLeads(payload.leads);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load leads");
    }
  }, []);

  useEffect(() => {
    void load();
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("new") === "1") {
      setCreating(true);
    }
  }, [load]);

  const filtered = useMemo(() => {
    if (!leads) return [];
    const needle = query.trim().toLowerCase();
    return leads.filter((lead) => {
      if (stage !== "all" && lead.dealStage !== stage) return false;
      if (priority !== "all" && lead.priority !== priority) return false;
      if (!needle) return true;
      return `${lead.name} ${lead.company} ${lead.role} ${lead.email} ${lead.inquiry} ${lead.owner}`
        .toLowerCase()
        .includes(needle);
    });
  }, [leads, query, stage, priority]);

  const selected = leads?.find((lead) => lead.id === selectedId) ?? null;

  const replaceLead = useCallback((updated: Lead) => {
    setLeads((current) => (current ? current.map((lead) => (lead.id === updated.id ? updated : lead)) : current));
  }, []);

  async function inlinePatch(lead: Lead, patch: Record<string, unknown>) {
    replaceLead({ ...lead, ...patch } as Lead);
    try {
      const result = await apiSend<{ lead: Lead }>(`/api/leads/${lead.id}`, "PATCH", patch);
      replaceLead(result.lead);
    } catch (caught) {
      replaceLead(lead);
      toast.push("Update failed", { message: caught instanceof Error ? caught.message : "Unknown error", tone: "danger" });
    }
  }

  async function exportCsv() {
    try {
      const response = await fetch("/api/leads/export", { cache: "no-store", headers: teamHeaders() });
      if (!response.ok) throw new Error(`Export failed with status ${response.status}`);
      const csv = await response.text();
      downloadBlob(`flowpilot-crm-${new Date().toISOString().slice(0, 10)}.csv`, csv);
      // The endpoint exports the whole CRM, not the current view.
      toast.push("CSV exported", { message: `All ${leads?.length ?? 0} CRM rows exported.`, tone: "ok" });
      void load();
    } catch (caught) {
      toast.push("Export failed", { message: caught instanceof Error ? caught.message : "Unknown error", tone: "danger" });
    }
  }

  const stats = useMemo(() => {
    const list = leads ?? [];
    return {
      total: list.length,
      high: list.filter((lead) => lead.priority === "High").length,
      risk: list.filter((lead) => lead.sentiment === "At Risk" || lead.sentiment === "Negative").length,
      pipeline: list.reduce((total, lead) => total + lead.estimatedValue, 0),
    };
  }, [leads]);

  return (
    <>
      <PageHeader
        eyebrow="Lead automation"
        title="Leads & CRM"
        description="Inbound leads are enriched automatically: the AI extracts the deal stage, sentiment, next action and owner, then writes and schedules the follow-up sequence."
        actions={
          <>
            <button className="btn" onClick={exportCsv}>
              <Icon name="download" size={14} />
              Export CSV
            </button>
            <button className="btn" onClick={() => setSheetsOpen(true)}>
              <Icon name="sheet" size={14} />
              Sync to Sheets
            </button>
            <button className="btn btn-primary" onClick={() => setCreating(true)}>
              <Icon name="plus" size={14} />
              New lead
            </button>
          </>
        }
      />

      {error ? <div className="mb-4"><Notice tone="danger">{error}</Notice></div> : null}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3.5">
        {[
          { label: "Total leads", value: String(stats.total) },
          { label: "High priority", value: String(stats.high) },
          { label: "At risk / negative", value: String(stats.risk) },
          { label: "Pipeline value", value: money(stats.pipeline) },
        ].map((item) => (
          <div key={item.label} className="card metric-card px-3.5 py-3">
            <div className="kpi-label">{item.label}</div>
            <div className="metric-value mt-0.5">{item.value}</div>
          </div>
        ))}
      </div>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b" style={{ borderColor: "var(--line)" }}>
          <div className="relative flex-1 min-w-[180px]">
            <Icon name="search" size={14} style={{ position: "absolute", left: 10, top: 10, color: "var(--muted)" }} />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="Search name, company, notes…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <select className="select" style={{ width: 150 }} value={stage} onChange={(event) => setStage(event.target.value)}>
            <option value="all">All stages</option>
            {DEAL_STAGES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <select className="select" style={{ width: 130 }} value={priority} onChange={(event) => setPriority(event.target.value)}>
            <option value="all">All priorities</option>
            {LEAD_PRIORITIES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
          <span className="text-[11.5px] ml-auto" style={{ color: "var(--muted)" }}>
            {filtered.length} of {leads?.length ?? 0}
          </span>
        </div>

        {leads === null ? (
          <SkeletonRows rows={6} height={40} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="leads"
            title="No leads match those filters"
            description="Clear the search or filters, or ingest a new lead to see the automation run."
            action={
              <button className="btn btn-sm btn-primary" onClick={() => { setQuery(""); setStage("all"); setPriority("all"); }}>
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="table-wrap scroll-thin">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ minWidth: 200 }}>Contact</th>
                  <th>Company</th>
                  <th>Stage</th>
                  <th>Priority</th>
                  <th>Sentiment</th>
                  <th>Owner</th>
                  <th style={{ textAlign: "right" }}>Value</th>
                  <th>Follow-ups</th>
                  <th>Updated</th>
                  <th style={{ width: 34 }} />
                </tr>
              </thead>
              <tbody>
                {filtered.map((lead) => (
                  <tr key={lead.id} className="row-click" onClick={() => setSelectedId(lead.id)}>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <span className="avatar">{lead.name.slice(0, 2).toUpperCase()}</span>
                        <span className="min-w-0">
                          <span className="block font-semibold truncate" style={{ maxWidth: 180 }}>{lead.name}</span>
                          <span className="block text-[11px] truncate" style={{ color: "var(--muted)", maxWidth: 180 }}>
                            {lead.email}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="font-medium">{lead.company}</div>
                      <div className="text-[11px]" style={{ color: "var(--muted)" }}>{lead.role}</div>
                    </td>
                    <td onClick={(event) => event.stopPropagation()}>
                      <select
                        className="select select-sm"
                        style={{ width: 116 }}
                        value={lead.dealStage}
                        onChange={(event) => void inlinePatch(lead, { dealStage: event.target.value as DealStage })}
                      >
                        {DEAL_STAGES.map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </td>
                    <td><Badge tone={priorityTone(lead.priority)}>{lead.priority}</Badge></td>
                    <td><Badge tone={sentimentTone(lead.sentiment)} dot>{lead.sentiment}</Badge></td>
                    <td onClick={(event) => event.stopPropagation()}>
                      <select
                        className="select select-sm"
                        style={{ width: 128 }}
                        value={lead.owner}
                        onChange={(event) => void inlinePatch(lead, { owner: event.target.value })}
                      >
                        {OWNERS.map((owner) => (
                          <option key={owner} value={owner}>{owner}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{money(lead.estimatedValue)}</td>
                    <td>
                      <span className="flex items-center gap-1.5">
                        <Icon name="mail" size={12} style={{ color: "var(--muted)" }} />
                        <span>{lead.followUps.length}</span>
                        {lead.followUps.some((followUp) => followUp.status === "Scheduled") ? (
                          <span className="chip" style={{ height: 17 }}>queued</span>
                        ) : null}
                      </span>
                    </td>
                    <td>
                      <span className="text-[11.5px]" style={{ color: "var(--muted)" }}>{relativeTime(lead.updatedAt)}</span>
                    </td>
                    <td>
                      <Icon name="arrow-right" size={13} style={{ color: "var(--muted)" }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3 mt-3 text-[11.5px]" style={{ color: "var(--muted)" }}>
        <span className="flex items-center gap-1.5"><Icon name="database" size={12} /> JSON store · <span className="mono">data/store.json</span></span>
        <span className="flex items-center gap-1.5"><Icon name="sparkles" size={12} /> Stage, owner and priority edits save instantly</span>
        <span className="ml-auto">Click a row to open the record and follow-up sequence</span>
      </div>

      <LeadDrawer lead={selected} onClose={() => setSelectedId(null)} onUpdate={replaceLead} />

      <NewLeadDrawer
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(lead) => {
          setLeads((current) => (current ? [lead, ...current] : [lead]));
          setSelectedId(lead.id);
        }}
      />

      <SheetsDialog open={sheetsOpen} onClose={() => setSheetsOpen(false)} />
    </>
  );
}
