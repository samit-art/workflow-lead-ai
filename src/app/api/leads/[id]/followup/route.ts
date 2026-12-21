import { draftFollowUp } from "@/lib/ai/engine";
import { fail, ok, readBody, text } from "@/lib/api";
import { logActivity, newId } from "@/lib/store";
import { resolveTeam } from "@/lib/teams";
import { DEAL_STAGES, isOwner } from "@/lib/types";
import type { FollowUp, Lead } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { tone: string };

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;
  const { id } = await context.params;
  const body = await readBody<Body>(request);
  const toneHint = text(body.tone, 40);

  const snapshot = ctx.store;
  const existing = snapshot.leads.find((item) => item.id === id);
  if (!existing) return fail("Lead not found", 404);

  const outcome = await draftFollowUp(snapshot, existing);
  const draft = outcome.data;

  const result = await ctx.update((store) => {
    const lead = store.leads.find((item) => item.id === id);
    if (!lead) return null;

    const step: FollowUp = {
      id: newId("fu"),
      step: lead.followUps.length + 1,
      channel: "Email",
      subject: draft.subject,
      body: draft.body,
      tone: toneHint || draft.tone,
      rationale: draft.rationale,
      sendAt: new Date().toISOString(),
      status: "Drafted",
      createdAt: new Date().toISOString(),
    };

    lead.followUps.push(step);

    // Drafting must never walk a deal backwards or reopen a closed one.
    const terminal = lead.dealStage === "Closed Won" || lead.dealStage === "Closed Lost";
    const nextRank = DEAL_STAGES.indexOf(draft.extracted.dealStage);
    if (!terminal && nextRank > DEAL_STAGES.indexOf(lead.dealStage)) {
      lead.dealStage = draft.extracted.dealStage;
    }

    lead.sentiment = draft.extracted.sentiment;
    lead.nextAction = draft.extracted.nextAction;
    if (isOwner(draft.extracted.owner)) lead.owner = draft.extracted.owner;
    lead.updatedAt = new Date().toISOString();

    logActivity(store, {
      kind: "lead_followup",
      actor: ctx.actor ?? "AI",
      title: `Follow-up drafted for ${lead.name}`,
      detail: `"${step.subject}" — ${step.tone.toLowerCase()} tone, ${step.body.split(/\s+/).length} words, ready for review.`,
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      minutesSaved: 22,
      mode: outcome.mode,
    });

    logActivity(store, {
      kind: "crm_update",
      actor: ctx.actor ?? "AI",
      title: `CRM re-scored from follow-up context: ${lead.company}`,
      detail: `Stage ${lead.dealStage} · sentiment ${lead.sentiment} · owner ${lead.owner} · next action "${lead.nextAction}".`,
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      minutesSaved: 6,
      mode: outcome.mode,
    });

    return lead as Lead;
  });

  if (!result) return fail("Lead not found", 404);

  return ok({
    lead: result,
    sequence: draft.sequence,
    ai: { mode: outcome.mode, model: outcome.model, latencyMs: outcome.latencyMs, notice: outcome.notice },
  });
}
