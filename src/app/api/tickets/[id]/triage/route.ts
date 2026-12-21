import { triageTicket } from "@/lib/ai/engine";
import { fail, ok } from "@/lib/api";
import { logActivity } from "@/lib/store";
import { resolveTeam } from "@/lib/teams";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;
  const { id } = await context.params;

  const snapshot = ctx.store;
  const existing = snapshot.tickets.find((item) => item.id === id);
  if (!existing) return fail("Ticket not found", 404);

  const outcome = await triageTicket(snapshot, {
    fromName: existing.fromName,
    fromEmail: existing.fromEmail,
    org: existing.org,
    subject: existing.subject,
    body: existing.body,
  });

  const triagedAt = new Date();
  const result = await ctx.update((store) => {
    const ticket = store.tickets.find((item) => item.id === id);
    if (!ticket) return null;

    ticket.category = outcome.data.category;
    ticket.sentiment = outcome.data.sentiment;
    ticket.priority = outcome.data.priority;
    ticket.queue = outcome.data.queue;
    ticket.confidence = outcome.data.confidence;
    ticket.suggestedReply = outcome.data.suggestedReply;
    ticket.tags = outcome.data.tags;
    ticket.status = "Triaged";
    ticket.triagedAt = triagedAt.toISOString();
    ticket.slaDueAt = new Date(triagedAt.getTime() + outcome.data.slaHours * 3_600_000).toISOString();

    logActivity(store, {
      kind: "ticket_triage",
      actor: ctx.actor ?? "AI",
      title: `${outcome.data.priority} ${outcome.data.category.toLowerCase()} routed to ${outcome.data.queue}`,
      detail: `${ticket.fromName} (${ticket.org}) — ${outcome.data.sentiment}, ${Math.round(
        outcome.data.confidence * 100,
      )}% confidence, ${outcome.data.slaHours}h SLA. Suggested reply drafted.`,
      entityType: "ticket",
      entityId: ticket.id,
      entityLabel: ticket.org,
      minutesSaved: outcome.data.priority === "P0" ? 14 : 11,
      mode: outcome.mode,
    });

    return ticket;
  });

  if (!result) return fail("Ticket not found", 404);

  return ok({
    ticket: result,
    ai: { mode: outcome.mode, model: outcome.model, latencyMs: outcome.latencyMs, notice: outcome.notice },
  });
}
