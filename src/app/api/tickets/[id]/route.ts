import { fail, ok, readBody } from "@/lib/api";
import { resolveTeam } from "@/lib/teams";
import { TICKET_STATUSES } from "@/lib/types";
import type { TicketStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;
  const { id } = await context.params;
  const body = await readBody<{ status: TicketStatus }>(request);

  if (!body.status || !TICKET_STATUSES.includes(body.status)) {
    return fail("status must be one of New, Triaged, Waiting, Resolved");
  }

  const ticket = await ctx.update((store) => {
    const found = store.tickets.find((item) => item.id === id);
    if (!found) return null;
    found.status = body.status as TicketStatus;
    return found;
  });

  if (!ticket) return fail("Ticket not found", 404);
  return ok({ ticket });
}
