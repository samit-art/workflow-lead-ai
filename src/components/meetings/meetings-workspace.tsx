"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Badge, EmptyState, Notice, PageHeader, Spinner, TypingDots, sentimentTone } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiGet, apiSend } from "@/lib/client";
import { relativeTime, shortDate } from "@/lib/format";
import { SAMPLE_TRANSCRIPT } from "@/lib/samples";
import type { AiMode, Lead, Meeting } from "@/lib/types";

type AiInfo = { mode: AiMode; model: string; latencyMs: number; notice: string | null };

export function MeetingsWorkspace() {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [meetings, setMeetings] = useState<Meeting[] | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [title, setTitle] = useState("");
  const [leadId, setLeadId] = useState("");
  const [transcript, setTranscript] = useState("");
  const [source, setSource] = useState<"Paste" | "Upload">("Paste");
  const [fileName, setFileName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [current, setCurrent] = useState<Meeting | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const load = useCallback(async () => {
    try {
      const [meetingData, leadData] = await Promise.all([
        apiGet<{ meetings: Meeting[] }>("/api/meetings"),
        apiGet<{ leads: Lead[] }>("/api/leads"),
      ]);
      setMeetings(meetingData.meetings);
      setLeads(leadData.leads);
      setCurrent((existing) => existing ?? meetingData.meetings[0] ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load meetings");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function readFile(file: File) {
    if (!/\.(txt|md|text)$/i.test(file.name) && file.type !== "text/plain") {
      toast.push("Unsupported file", { message: "Upload a .txt or .md transcript.", tone: "warn" });
      return;
    }
    try {
      const text = await file.text();
      setTranscript(text);
      setSource("Upload");
      setFileName(file.name);
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "));
      toast.push("Transcript loaded", { message: `${file.name} · ${text.split(/\s+/).length} words`, tone: "ok" });
    } catch {
      toast.push("Could not read that file", { tone: "danger" });
    }
  }

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await apiSend<{ meeting: Meeting; lead: Lead | null; ai: AiInfo }>("/api/meetings", "POST", {
        title,
        leadId,
        transcript,
        source,
      });
      setCurrent(result.meeting);
      setMeetings((existing) => (existing ? [result.meeting, ...existing] : [result.meeting]));
      setNotice(result.ai.notice);
      setTranscript("");
      setTitle("");
      setFileName(null);
      setSource("Paste");
      if (result.lead) {
        setLeads((existing) => existing.map((lead) => (lead.id === result.lead!.id ? result.lead! : lead)));
      }
      toast.push("Summary ready", {
        message: `${result.meeting.summary.actionItems.length} action items and ${result.meeting.summary.decisions.length} decisions extracted${
          result.lead ? ` · ${result.lead.company} CRM updated` : ""
        }.`,
        tone: "ok",
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not summarise the transcript");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Call intelligence"
        title="Call & meeting summariser"
        description="Paste a raw transcript or upload a .txt file. The AI returns key takeaways, owned action items, decisions and risks, then writes the outcome back to the linked CRM record."
        actions={
          <button
            className="btn"
            onClick={() => {
              setTranscript(SAMPLE_TRANSCRIPT);
              setSource("Paste");
              setTitle("Northstar Creators — partnership scoping");
              setFileName(null);
            }}
          >
            <Icon name="copy" size={14} />
            Load sample transcript
          </button>
        }
      />

      {error ? <div className="mb-4"><Notice tone="danger">{error}</Notice></div> : null}
      {notice ? (
        <div className="mb-3">
          <Notice tone="warn">{notice}</Notice>
        </div>
      ) : null}

      <div className="grid gap-3.5 xl:grid-cols-[1fr_1.15fr] items-start">
        <section className="card">
          <div className="card-head">
            <div>
              <div className="card-title">New transcript</div>
              <div className="card-sub">Plain text with “Speaker:” prefixes works best</div>
            </div>
            {fileName ? <span className="chip">{fileName}</span> : null}
          </div>
          <div className="p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Meeting title</label>
                <input
                  className="input"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Lumen Media — renewal review"
                />
              </div>
              <div>
                <label className="label">Link to CRM record</label>
                <select className="select" value={leadId} onChange={(event) => setLeadId(event.target.value)}>
                  <option value="">No link</option>
                  {leads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.name} · {lead.company}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                const file = event.dataTransfer.files?.[0];
                if (file) void readFile(file);
              }}
              style={{ border: `1px dashed ${dragging ? "var(--accent)" : "var(--line-2)"}`, borderRadius: 10, padding: 2, background: dragging ? "var(--accent-soft)" : "transparent" }}
            >
              <textarea
                className="textarea"
                rows={12}
                value={transcript}
                onChange={(event) => {
                  setTranscript(event.target.value);
                  if (source === "Upload") setSource("Paste");
                }}
                placeholder={"Amara Okafor: Thanks for making the time…\nDana Whitfield: Happy to be here — let's talk through the rollout."}
                style={{ border: "none", background: "transparent" }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,text/plain"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void readFile(file);
                  event.target.value = "";
                }}
              />
              <button className="btn btn-sm" onClick={() => fileRef.current?.click()}>
                <Icon name="upload" size={12} />
                Upload .txt
              </button>
              <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                {transcript.trim() ? `${transcript.trim().split(/\s+/).length} words` : "or drop a file here"}
              </span>
              <button className="btn btn-primary ml-auto" onClick={submit} disabled={busy || transcript.trim().length < 40}>
                {busy ? <Spinner size={13} /> : <Icon name="sparkles" size={14} />}
                {busy ? "Summarising…" : "Summarise call"}
              </button>
            </div>
          </div>
        </section>

        <section className="card min-w-0">
          <div className="card-head">
            <div>
              <div className="card-title">{current ? "Executive summary" : "Summary"}</div>
              <div className="card-sub">{current ? `${current.title} · ${current.durationMinutes} min` : "Nothing summarised yet"}</div>
            </div>
            {current ? <Badge tone={sentimentTone(current.summary.sentiment)} dot>{current.summary.sentiment}</Badge> : null}
          </div>
          {busy ? (
            <SummarySkeleton />
          ) : current ? (
            <SummaryBody meeting={current} />
          ) : (
            <EmptyState icon="meeting" title="No summaries yet" description="Paste a transcript and the structured recap appears here." />
          )}
        </section>
      </div>

      <section className="card mt-3.5">
        <div className="card-head">
          <div>
            <div className="card-title">Summary history</div>
            <div className="card-sub">{meetings?.length ?? 0} transcripts processed</div>
          </div>
        </div>
        {meetings === null ? (
          <div className="p-4"><div className="skeleton" style={{ height: 60 }} /></div>
        ) : meetings.length === 0 ? (
          <EmptyState icon="meeting" title="Nothing here yet" description="Your processed transcripts will be listed here." />
        ) : (
          <div>
            {meetings.map((meeting) => {
              const open = expanded === meeting.id;
              return (
                <div key={meeting.id} style={{ borderTop: "1px solid var(--line)" }}>
                  <button
                    className="w-full flex items-center gap-3 px-4 py-3 text-left"
                    style={{ background: "none", border: "none", cursor: "pointer" }}
                    onClick={() => setExpanded(open ? null : meeting.id)}
                  >
                    <span className="grid place-items-center rounded-[8px] border shrink-0" style={{ width: 28, height: 28, borderColor: "var(--line)", background: "var(--surface-2)" }}>
                      <Icon name="meeting" size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-semibold truncate">{meeting.title}</span>
                      <span className="block text-[11px]" style={{ color: "var(--muted)" }}>
                        {meeting.leadName ? `${meeting.leadName} · ` : ""}
                        {meeting.summary.actionItems.length} actions · {meeting.summary.decisions.length} decisions · {shortDate(meeting.createdAt)} · {meeting.source}
                      </span>
                    </span>
                    <Badge tone={sentimentTone(meeting.summary.sentiment)} dot>{meeting.summary.sentiment}</Badge>
                    <Icon name="chevron-down" size={13} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
                  </button>
                  {open ? (
                    <div className="px-4 pb-4">
                      <div className="mb-2 flex gap-1.5">
                        <button className="btn btn-sm btn-ghost" onClick={() => setCurrent(meeting)}>
                          <Icon name="external" size={12} />
                          Open in panel
                        </button>
                        <span className="chip">processed {relativeTime(meeting.createdAt)}</span>
                      </div>
                      <SummaryBody meeting={meeting} compact />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

function SummarySkeleton() {
  return (
    <div className="p-4" aria-busy="true">
      <TypingDots label="Gemini is reading the transcript…" />
      <div className="skeleton mt-3.5" style={{ height: 11, width: "94%" }} />
      <div className="skeleton mt-2" style={{ height: 11, width: "82%" }} />
      <div className="skeleton mt-2" style={{ height: 11, width: "58%" }} />
      <div className="grid md:grid-cols-2 gap-3 mt-4">
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div key={item} className="skeleton" style={{ height: 10, width: `${88 - item * 12}%` }} />
          ))}
        </div>
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div key={item} className="skeleton" style={{ height: 10, width: `${84 - item * 10}%` }} />
          ))}
        </div>
      </div>
      <div className="skeleton mt-4" style={{ height: 84, borderRadius: 10 }} />
      <div className="skeleton mt-3" style={{ height: 46, borderRadius: 10 }} />
    </div>
  );
}

function SummaryBody({ meeting, compact = false }: { meeting: Meeting; compact?: boolean }) {
  const summary = meeting.summary;
  return (
    <div className={compact ? "" : "p-4"}>
      <p className="text-[12.5px]" style={{ color: "var(--ink-2)", lineHeight: 1.65 }}>{summary.overview}</p>

      <div className={`grid gap-3 mt-3.5 ${compact ? "md:grid-cols-2" : ""}`}>
        <div>
          <div className="eyebrow mb-1.5">Key takeaways</div>
          <ul className="space-y-1.5">
            {summary.keyTakeaways.map((item, index) => (
              <li key={index} className="flex gap-2 text-[12px]" style={{ color: "var(--ink-2)" }}>
                <span style={{ color: "var(--accent)", marginTop: 1 }}>•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <div>
            <div className="eyebrow mb-1.5">Decisions</div>
            <ul className="space-y-1">
              {summary.decisions.map((item, index) => (
                <li key={index} className="flex gap-2 text-[12px]" style={{ color: "var(--ink-2)" }}>
                  <Icon name="check" size={12} style={{ color: "var(--ok)", marginTop: 2, flex: "0 0 auto" }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="eyebrow mb-1.5">Risks</div>
            <ul className="space-y-1">
              {summary.risks.map((item, index) => (
                <li key={index} className="flex gap-2 text-[12px]" style={{ color: "var(--ink-2)" }}>
                  <Icon name="alert" size={12} style={{ color: "var(--warn)", marginTop: 2, flex: "0 0 auto" }} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="eyebrow mb-1.5">Action items</div>
        <div className="rounded-[10px] border overflow-hidden" style={{ borderColor: "var(--line)" }}>
          <table className="table">
            <thead>
              <tr>
                <th>Task</th>
                <th style={{ width: 130 }}>Owner</th>
                <th style={{ width: 110 }}>Deadline</th>
              </tr>
            </thead>
            <tbody>
              {summary.actionItems.map((item, index) => (
                <tr key={index}>
                  <td>{item.task}</td>
                  <td>
                    <span className="flex items-center gap-1.5">
                      <span className="avatar" style={{ width: 20, height: 20, fontSize: 9, borderRadius: 6 }}>
                        {item.owner.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="text-[11.5px]">{item.owner}</span>
                    </span>
                  </td>
                  <td><span className="chip">{item.deadline}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-3 rounded-[10px] px-3 py-2.5" style={{ background: "var(--accent-soft)", border: "1px solid var(--accent-line)" }}>
        <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: "var(--accent-ink)" }}>Next step</div>
        <div className="text-[12.5px] mt-0.5" style={{ color: "var(--ink)" }}>{summary.nextStep}</div>
      </div>

      {meeting.leadName ? (
        <div className="flex items-center gap-2 mt-3 text-[11.5px]" style={{ color: "var(--muted)" }}>
          <Icon name="database" size={12} />
          CRM record <strong style={{ color: "var(--ink-2)" }}>{meeting.leadName}</strong> updated from this call
        </div>
      ) : null}
    </div>
  );
}
