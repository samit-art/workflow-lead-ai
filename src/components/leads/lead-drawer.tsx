"use client";

import { useEffect, useState } from "react";
import { Drawer } from "@/components/ui/drawer";
import { Icon } from "@/components/ui/icons";
import { Badge, Notice, Spinner, TypingDots, priorityTone, renderEmail, sentimentTone, stageTone } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { apiSend } from "@/lib/client";
import { money, relativeTime, shortDate } from "@/lib/format";
import { DEAL_STAGES, FOLLOWUP_STATUSES, LEAD_PRIORITIES, OWNERS, SENTIMENTS } from "@/lib/types";
import type { AiMode, DealStage, FollowUp, FollowUpStatus, Lead, LeadPriority, Sentiment } from "@/lib/types";

type AiInfo = { mode: AiMode; model: string; latencyMs: number; notice: string | null };

export function LeadDrawer({
  lead,
  onClose,
  onUpdate,
}: {
  lead: Lead | null;
  onClose: () => void;
  onUpdate: (lead: Lead) => void;
}) {
  const toast = useToast();
  const [drafting, setDrafting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [openFollowUp, setOpenFollowUp] = useState<string | null>(null);
  const [nextAction, setNextAction] = useState("");
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    setNextAction(lead?.nextAction ?? "");
    setNotes(lead?.inquiry ?? "");
    setNotice(null);
    setOpenFollowUp(lead?.followUps[0]?.id ?? null);
  }, [lead?.id]);

  if (!lead) return null;

  async function patch(payload: Record<string, unknown>, successMessage?: string) {
    try {
      const result = await apiSend<{ lead: Lead }>(`/api/leads/${lead!.id}`, "PATCH", payload);
      onUpdate(result.lead);
      if (successMessage) toast.push(successMessage, { tone: "ok" });
    } catch (error) {
      toast.push("Update failed", { message: error instanceof Error ? error.message : "Unknown error", tone: "danger" });
    }
  }

  async function draftFollowUp() {
    if (drafting) return;
    setDrafting(true);
    setNotice(null);
    try {
      const result = await apiSend<{ lead: Lead; ai: AiInfo }>(`/api/leads/${lead!.id}/followup`, "POST", {});
      onUpdate(result.lead);
      // The draft re-scores the record, so show the refreshed next action instead of
      // leaving the pre-draft text in the field (which would overwrite it on blur).
      setNextAction(result.lead.nextAction);
      setOpenFollowUp(result.lead.followUps[result.lead.followUps.length - 1]?.id ?? null);
      setNotice(result.ai.notice);
      toast.push("Follow-up drafted", {
        message:
          result.ai.mode === "live"
            ? `Drafted with ${result.ai.model} in ${(result.ai.latencyMs / 1000).toFixed(1)}s and added to the sequence.`
            : `Drafted with the mock engine and added to the sequence.`,
        tone: "ok",
      });
    } catch (error) {
      toast.push("Draft failed", { message: error instanceof Error ? error.message : "Unknown error", tone: "danger" });
    } finally {
      setDrafting(false);
    }
  }

  async function saveNotes() {
    if (savingNotes) return;
    setSavingNotes(true);
    await patch({ inquiry: notes }, "Notes saved");
    setSavingNotes(false);
  }

  const scheduled = lead.followUps.filter((followUp) => followUp.status === "Scheduled").length;
  const sent = lead.followUps.filter((followUp) => followUp.status === "Sent").length;

  return (
    <Drawer
      open={Boolean(lead)}
      onClose={onClose}
      width={620}
      title={
        <span className="flex items-center gap-2.5">
          <span className="avatar" data-tone="accent">{lead.name.slice(0, 2).toUpperCase()}</span>
          <span>
            <span className="block">{lead.name}</span>
            <span className="block text-[11.5px] font-normal" style={{ color: "var(--muted)" }}>
              {lead.role} · {lead.company}
            </span>
          </span>
        </span>
      }
      subtitle={
        <span className="flex flex-wrap items-center gap-1.5 mt-1">
          <Badge tone={stageTone(lead.dealStage)}>{lead.dealStage}</Badge>
          <Badge tone={sentimentTone(lead.sentiment)} dot>{lead.sentiment}</Badge>
          <Badge tone={priorityTone(lead.priority)}>{lead.priority} priority</Badge>
          <span className="text-[11px]" style={{ color: "var(--muted)" }}>
            {money(lead.estimatedValue)} · updated {relativeTime(lead.updatedAt)}
          </span>
        </span>
      }
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn btn-primary" onClick={draftFollowUp} disabled={drafting}>
            {drafting ? <Spinner size={13} /> : <Icon name="sparkles" size={14} />}
            {drafting ? "Drafting…" : "Draft next follow-up"}
          </button>
        </>
      }
    >
      {notice ? (
        <div className="mb-3">
          <Notice tone="warn">{notice}</Notice>
        </div>
      ) : null}
      {drafting ? (
        <div className="mb-3 rounded-[10px] border px-3 py-2.5" style={{ borderColor: "var(--accent-line)", background: "var(--accent-soft)" }}>
          <TypingDots label="Gemini is drafting the next follow-up…" />
        </div>
      ) : null}

      <section className="mb-5">
        <div className="flex items-center justify-between mb-2">
          <span className="eyebrow">CRM record</span>
          <span className="chip">auto-extracted fields</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Deal stage</label>
            <select
              className="select"
              value={lead.dealStage}
              onChange={(event) => void patch({ dealStage: event.target.value as DealStage }, "Deal stage updated")}
            >
              {DEAL_STAGES.map((stage) => (
                <option key={stage} value={stage}>{stage}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Sentiment</label>
            <select
              className="select"
              value={lead.sentiment}
              onChange={(event) => void patch({ sentiment: event.target.value as Sentiment }, "Sentiment updated")}
            >
              {SENTIMENTS.map((sentiment) => (
                <option key={sentiment} value={sentiment}>{sentiment}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Owner</label>
            <select
              className="select"
              value={lead.owner}
              onChange={(event) => void patch({ owner: event.target.value }, "Owner reassigned")}
            >
              {OWNERS.map((owner) => (
                <option key={owner} value={owner}>{owner}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Priority</label>
            <select
              className="select"
              value={lead.priority}
              onChange={(event) => void patch({ priority: event.target.value as LeadPriority }, "Priority updated")}
            >
              {LEAD_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>{priority}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-3">
          <label className="label">Next action</label>
          <input
            className="input"
            value={nextAction}
            onChange={(event) => setNextAction(event.target.value)}
            onBlur={() => {
              if (nextAction.trim() && nextAction !== lead.nextAction) void patch({ nextAction }, "Next action saved");
            }}
            placeholder="What happens next?"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div>
            <label className="label">Estimated value</label>
            <input
              className="input"
              defaultValue={lead.estimatedValue}
              onBlur={(event) => {
                const raw = event.target.value.trim();
                if (!raw) return;
                const value = Number(raw);
                if (Number.isFinite(value) && value >= 0 && value !== lead.estimatedValue) {
                  void patch({ estimatedValue: value });
                }
              }}
            />
          </div>
          <div>
            <label className="label">Last contact</label>
            <div className="input" style={{ background: "var(--surface-2)", color: "var(--muted)" }}>
              {lead.lastContactAt ? relativeTime(lead.lastContactAt) : "No contact yet"}
            </div>
          </div>
        </div>
      </section>

      <div className="divider mb-5" />

      <section className="mb-5">
        <div className="flex items-center justify-between mb-2">
          <span className="eyebrow">Inquiry notes</span>
          <button className="btn btn-sm btn-ghost" onClick={saveNotes} disabled={savingNotes || notes === lead.inquiry}>
            {savingNotes ? <Spinner size={12} /> : <Icon name="check" size={12} />}
            Save notes
          </button>
        </div>
        <textarea
          className="textarea"
          rows={5}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="The notes the AI reasons over."
        />
        <div className="hint flex items-center justify-between">
          <span>Re-drafting uses these notes as context.</span>
          <button className="link" style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11.5 }} onClick={draftFollowUp}>
            Extract new fields →
          </button>
        </div>
      </section>

      <div className="divider mb-5" />

      <section>
        <div className="flex items-center justify-between mb-2">
          <span className="eyebrow">Follow-up sequence</span>
          <span className="flex items-center gap-1.5">
            <span className="chip">{sent} sent</span>
            <span className="chip">{scheduled} scheduled</span>
          </span>
        </div>

        {lead.followUps.length === 0 ? (
          <div className="rounded-[10px] border border-dashed px-4 py-6 text-center" style={{ borderColor: "var(--line-2)" }}>
            <div className="text-[12.5px] font-semibold">No follow-ups yet</div>
            <div className="text-[11.5px] mt-1" style={{ color: "var(--muted)" }}>
              Draft one and the AI will write it in the context of this account.
            </div>
            <button className="btn btn-sm btn-primary mt-3" onClick={draftFollowUp} disabled={drafting}>
              <Icon name="sparkles" size={12} />
              Draft with AI
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {lead.followUps.map((followUp) => (
              <FollowUpRow
                key={followUp.id}
                followUp={followUp}
                to={lead.email}
                open={openFollowUp === followUp.id}
                onToggle={() => setOpenFollowUp(openFollowUp === followUp.id ? null : followUp.id)}
                onStatus={(status) =>
                  patch({ followUpId: followUp.id, followUpStatus: status }, `Step ${followUp.step} marked ${status.toLowerCase()}`)
                }
              />
            ))}
          </div>
        )}
      </section>
    </Drawer>
  );
}

function FollowUpRow({
  followUp,
  to,
  open,
  onToggle,
  onStatus,
}: {
  followUp: FollowUp;
  to: string;
  open: boolean;
  onToggle: () => void;
  onStatus: (status: FollowUpStatus) => void;
}) {
  const tone = followUp.status === "Sent" ? "ok" : followUp.status === "Scheduled" ? "info" : "neutral";
  return (
    <div className="rounded-[10px] border" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left"
        style={{ background: "none", border: "none", cursor: "pointer" }}
      >
        <span
          className="grid place-items-center rounded-[7px] shrink-0"
          style={{ width: 24, height: 24, background: "var(--accent-soft)", color: "var(--accent-ink)", fontSize: 10.5, fontWeight: 700 }}
        >
          {followUp.step}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] font-semibold truncate">{followUp.subject || "Untitled draft"}</span>
          <span className="block text-[10.5px]" style={{ color: "var(--muted)" }}>
            {followUp.status === "Sent" ? "Sent" : `Sends ${shortDate(followUp.sendAt)}`} · {followUp.tone}
          </span>
        </span>
        <Badge tone={tone}>{followUp.status}</Badge>
        <Icon name="chevron-down" size={13} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
      </button>

      {open ? (
        <div className="px-3 pb-3">
          {followUp.rationale ? (
            <div className="text-[11.5px] mb-2 rounded-[7px] px-2.5 py-1.5" style={{ background: "var(--surface-2)", color: "var(--muted)" }}>
              <strong style={{ color: "var(--ink-2)" }}>Why this draft:</strong> {followUp.rationale}
            </div>
          ) : null}
          <div className="email-preview" dangerouslySetInnerHTML={renderEmail(followUp.body)} />
          <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
            {FOLLOWUP_STATUSES.filter((status) => status !== followUp.status).map((status) => (
              <button key={status} className="btn btn-sm" onClick={() => onStatus(status)}>
                <Icon name={status === "Sent" ? "send" : "clock"} size={11} />
                Mark {status.toLowerCase()}
              </button>
            ))}
            <a
              className="btn btn-sm btn-ghost"
              href={`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(followUp.subject)}&body=${encodeURIComponent(followUp.body)}`}
            >
              <Icon name="mail" size={11} />
              Open in mail client
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
