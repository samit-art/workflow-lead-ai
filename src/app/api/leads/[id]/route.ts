import { fail, numeric, ok, readBody, text } from "@/lib/api";
import { logActivity } from "@/lib/store";
import { resolveTeam } from "@/lib/teams";
import { DEAL_STAGES, FOLLOWUP_STATUSES, LEAD_PRIORITIES, OWNERS, SENTIMENTS } from "@/lib/types";
import type { DealStage, FollowUpStatus, LeadPriority, Sentiment } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PatchBody = {
  dealStage: DealStage;
  sentiment: Sentiment;
  nextAction: string;
  owner: string;
  priority: LeadPriority;
  estimatedValue: number;
  inquiry: string;
  followUpId: string;
  followUpStatus: FollowUpStatus;
};

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;
  const { id } = await context.params;
  const body = await readBody<PatchBody>(request);

  const result = await ctx.update((store) => {
    const lead = store.leads.find((item) => item.id === id);
    if (!lead) return { ok: false as const, error: "Lead not found", status: 404 as const };

    // Validate the follow-up up front: returning an error after mutating would still
    // persist the partial changes, because the store is written when the mutator returns.
    const targetFollowUp = body.followUpId
      ? lead.followUps.find((item) => item.id === body.followUpId) ?? null
      : null;
    if (body.followUpId && !targetFollowUp) {
      return { ok: false as const, error: "Follow-up not found", status: 404 as const };
    }

    const changes: string[] = [];

    if (body.dealStage && DEAL_STAGES.includes(body.dealStage) && body.dealStage !== lead.dealStage) {
      changes.push(`stage ${lead.dealStage} → ${body.dealStage}`);
      lead.dealStage = body.dealStage;
    }
    if (body.sentiment && SENTIMENTS.includes(body.sentiment) && body.sentiment !== lead.sentiment) {
      changes.push(`sentiment ${lead.sentiment} → ${body.sentiment}`);
      lead.sentiment = body.sentiment;
    }
    if (body.nextAction !== undefined) {
      const value = text(body.nextAction, 220);
      if (value && value !== lead.nextAction) {
        changes.push("next action refreshed");
        lead.nextAction = value;
      }
    }
    if (body.owner && (OWNERS as readonly string[]).includes(body.owner) && body.owner !== lead.owner) {
      changes.push(`owner → ${body.owner}`);
      lead.owner = body.owner;
    }
    if (body.priority && LEAD_PRIORITIES.includes(body.priority) && body.priority !== lead.priority) {
      changes.push(`priority → ${body.priority}`);
      lead.priority = body.priority;
    }
    if (body.estimatedValue !== undefined) {
      const value = numeric(body.estimatedValue, lead.estimatedValue);
      if (value !== lead.estimatedValue) {
        changes.push("estimated value updated");
        lead.estimatedValue = value;
      }
    }
    if (body.inquiry !== undefined) {
      const value = text(body.inquiry, 4000);
      if (value.length > 8 && value !== lead.inquiry) {
        changes.push("notes updated");
        lead.inquiry = value;
      }
    }

    let sentStep: number | null = null;
    if (targetFollowUp && body.followUpStatus && FOLLOWUP_STATUSES.includes(body.followUpStatus)) {
      targetFollowUp.status = body.followUpStatus;
      if (body.followUpStatus === "Sent") {
        lead.lastContactAt = new Date().toISOString();
        sentStep = targetFollowUp.step;
      }
    }

    lead.updatedAt = new Date().toISOString();

    if (changes.length) {
      logActivity(store, {
        kind: "crm_update",
        actor: ctx.actor ?? "You",
        title: `CRM updated: ${lead.company}`,
        detail: `${lead.name} — ${changes.join(" · ")}.`,
        entityType: "lead",
        entityId: lead.id,
        entityLabel: lead.name,
        minutesSaved: 0,
        mode: null,
      });
    }

    if (sentStep !== null) {
      logActivity(store, {
        kind: "lead_followup",
        actor: ctx.actor ?? "You",
        title: `Follow-up step ${sentStep} sent to ${lead.name}`,
        detail: `Marked as sent; the account moved to ${lead.dealStage} with owner ${lead.owner}.`,
        entityType: "lead",
        entityId: lead.id,
        entityLabel: lead.name,
        minutesSaved: 0,
        mode: null,
      });
    }

    return { ok: true as const, lead };
  });

  if (!result.ok) return fail(result.error, result.status);
  return ok({ lead: result.lead });
}
