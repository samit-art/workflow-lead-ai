import { fail, isEmail, ok, readBody, text } from "@/lib/api";
import { logActivity, newId } from "@/lib/store";
import { resolveTeam } from "@/lib/teams";
import type { Ticket } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function slug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

type Body = {
  fromName: string;
  fromEmail: string;
  org: string;
  subject: string;
  body: string;
};

export async function GET(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { store } = resolved.ctx;
  const open = store.tickets.filter((ticket) => ticket.status !== "Resolved");
  return ok({
    tickets: store.tickets,
    summary: {
      open: open.length,
      awaitingTriage: store.tickets.filter((ticket) => ticket.status === "New").length,
      p0: open.filter((ticket) => ticket.priority === "P0").length,
    },
  });
}

export async function POST(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;
  const body = await readBody<Body>(request);

  const fromName = text(body.fromName, 120);
  const fromEmail = text(body.fromEmail, 160);
  const org = text(body.org, 160);
  const subject = text(body.subject, 220);
  const message = text(body.body, 6000);

  if (!fromName) return fail("The sender name is required.");
  if (!subject) return fail("A subject is required.");
  if (message.length < 20) return fail("The message body is too short to triage.");
  if (fromEmail && !isEmail(fromEmail)) return fail("That sender email doesn't look valid.");

  const now = new Date();
  const ticket: Ticket = {
    id: newId("tk"),
    fromName,
    fromEmail: fromEmail || `${slug(fromName) || "sender"}@example.com`,
    org: org || "Unknown organisation",
    subject,
    body: message,
    receivedAt: now.toISOString(),
    category: "General",
    sentiment: "Neutral",
    priority: "P3",
    queue: "General Support",
    confidence: 0,
    suggestedReply: "",
    tags: [],
    status: "New",
    slaDueAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    triagedAt: null,
  };

  await ctx.update((store) => {
    store.tickets.unshift(ticket);
    logActivity(store, {
      kind: "system",
      actor: "System",
      title: `New message received from ${ticket.org}`,
      detail: `"${ticket.subject}" is queued for triage.`,
      entityType: "ticket",
      entityId: ticket.id,
      entityLabel: ticket.fromName,
      minutesSaved: 0,
      mode: null,
    });
  });

  return ok({ ticket }, 201);
}
