import { summarizeMeeting } from "@/lib/ai/engine";
import { fail, ok, readBody, text } from "@/lib/api";
import { logActivity, newId } from "@/lib/store";
import { resolveTeam } from "@/lib/teams";
import { DEAL_STAGES, isOwner } from "@/lib/types";
import type { Meeting } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  title: string;
  leadId: string;
  transcript: string;
  source: "Paste" | "Upload";
};

export async function GET(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  return ok({ meetings: resolved.ctx.store.meetings });
}

export async function POST(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;
  const body = await readBody<Body>(request);
  const transcript = text(body.transcript, 40_000);
  const leadId = text(body.leadId, 60);
  const source = body.source === "Upload" ? "Upload" : "Paste";

  if (transcript.length < 40) {
    return fail("Paste a transcript of at least a few lines so the AI has something to summarise.");
  }

  const snapshot = ctx.store;
  const lead = leadId ? snapshot.leads.find((item) => item.id === leadId) ?? null : null;
  if (leadId && !lead) return fail("Linked lead not found", 404);

  const outcome = await summarizeMeeting(snapshot, transcript, lead);
  const summary = outcome.data;

  const firstSpeaker = transcript
    .split("\n")
    .map((line) => line.match(/^([A-Z][A-Za-zÀ-ÿ'’.-]+(?:\s+[A-Z][A-Za-zÀ-ÿ'’.-]+){0,2})\s*[:(]/)?.[1])
    .find(Boolean);

  const title =
    text(body.title, 140) ||
    (lead ? `${lead.company} — call recap` : `${firstSpeaker ?? "Call"} — transcript recap`);

  const words = transcript.split(/\s+/).filter(Boolean).length;
  const durationMinutes = Math.max(5, Math.round(words / 140));

  const result = await ctx.update((store) => {
    const meeting: Meeting = {
      id: newId("mt"),
      title,
      leadId: lead?.id ?? null,
      leadName: lead?.name ?? null,
      transcript,
      summary: {
        overview: summary.overview,
        keyTakeaways: summary.keyTakeaways,
        actionItems: summary.actionItems,
        decisions: summary.decisions,
        risks: summary.risks,
        nextStep: summary.nextStep,
        sentiment: summary.sentiment,
      },
      durationMinutes,
      createdAt: new Date().toISOString(),
      source,
    };

    store.meetings.unshift(meeting);

    logActivity(store, {
      kind: "meeting_summary",
      actor: ctx.actor ?? "AI",
      title: `Call summarised: ${meeting.title}`,
      detail: `${summary.actionItems.length} action items, ${summary.decisions.length} decisions, ${summary.risks.length} risks extracted from a ${durationMinutes}-minute transcript.`,
      entityType: "meeting",
      entityId: meeting.id,
      entityLabel: meeting.title,
      minutesSaved: Math.min(45, Math.max(24, Math.round(durationMinutes * 1.1))),
      mode: outcome.mode,
    });

    let updatedLead = null;
    if (lead) {
      const target = store.leads.find((item) => item.id === lead.id);
      if (target) {
        const rank = (stage: string) => Math.max(0, DEAL_STAGES.indexOf(stage as (typeof DEAL_STAGES)[number]));
        // A call recap can advance a deal but must never regress one that is already
        // further along the pipeline (e.g. Negotiation → Proposal).
        if (rank(summary.crmUpdate.dealStage) >= rank(target.dealStage)) {
          target.dealStage = summary.crmUpdate.dealStage;
        }
        target.sentiment = summary.crmUpdate.sentiment;
        target.nextAction = summary.crmUpdate.nextAction;
        // A speaker name from the transcript is not necessarily a CRM owner.
        if (isOwner(summary.crmUpdate.owner)) target.owner = summary.crmUpdate.owner;
        target.lastContactAt = new Date().toISOString();
        target.updatedAt = new Date().toISOString();
        updatedLead = target;

        logActivity(store, {
          kind: "crm_update",
          actor: ctx.actor ?? "AI",
          title: `CRM updated from call notes: ${target.company}`,
          detail: `Stage ${target.dealStage} · sentiment ${target.sentiment} · next action "${target.nextAction}" · owner ${target.owner}.`,
          entityType: "lead",
          entityId: target.id,
          entityLabel: target.name,
          minutesSaved: 6,
          mode: outcome.mode,
        });
      }
    }

    return { meeting, lead: updatedLead };
  });

  return ok(
    {
      meeting: result.meeting,
      lead: result.lead,
      ai: { mode: outcome.mode, model: outcome.model, latencyMs: outcome.latencyMs, notice: outcome.notice },
    },
    201,
  );
}
