import { draftFollowUp } from "@/lib/ai/engine";
import { fail, isEmail, numeric, ok, readBody, text } from "@/lib/api";
import { logActivity, newId } from "@/lib/store";
import { resolveTeam } from "@/lib/teams";
import { LEAD_PRIORITIES } from "@/lib/types";
import type { FollowUp, Lead, LeadPriority } from "@/lib/types";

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

type CreateLeadBody = {
  name: string;
  email: string;
  company: string;
  role: string;
  inquiry: string;
  priority: LeadPriority;
  source: string;
  estimatedValue: number;
};

export async function GET(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { store } = resolved.ctx;
  return ok({
    leads: store.leads,
    mode: store.settings.demoMode,
  });
}

export async function POST(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;
  const body = await readBody<CreateLeadBody>(request);

  const name = text(body.name, 120);
  const email = text(body.email, 160);
  const company = text(body.company, 160);
  const role = text(body.role, 120);
  const inquiry = text(body.inquiry, 4000);
  const priority = LEAD_PRIORITIES.includes(body.priority as LeadPriority)
    ? (body.priority as LeadPriority)
    : "Medium";

  if (name.length < 2) return fail("A contact name is required.");
  if (!company) return fail("A company is required.");
  if (!inquiry || inquiry.length < 12) return fail("Add at least a sentence of inquiry notes so the AI has context.");
  if (email && !isEmail(email)) return fail("That email address doesn't look valid.");

  const now = new Date();
  const draft: Lead = {
    id: newId("ld"),
    name,
    email: email || `${slug(name) || "contact"}@${slug(company) || "example"}.com`,
    company,
    role: role || "Contact",
    inquiry,
    priority,
    dealStage: "New",
    sentiment: "Neutral",
    nextAction: "Review inbound inquiry and schedule discovery call",
    owner: "Unassigned",
    source: text(body.source, 80) || "Manual entry",
    estimatedValue: numeric(body.estimatedValue, 0),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    lastContactAt: null,
    followUps: [],
  };

  // Read the mode from the store, then call the model outside the write lock so a
  // slow Gemini request never blocks other mutations.
  const storeSnapshot = ctx.store;
  const outcome = await draftFollowUp(storeSnapshot, draft);

  const created = await ctx.update((store) => {
    const sequence: FollowUp[] = outcome.data.sequence.map((step, index) => ({
      id: newId("fu"),
      step: step.step || index + 1,
      channel: "Email",
      subject: step.subject,
      body: step.body,
      tone: outcome.data.tone,
      rationale: index === 0 ? outcome.data.rationale : `Sequence step ${index + 1} — ${step.dayOffset === 0 ? "same day" : `day ${step.dayOffset}`}.`,
      sendAt: new Date(Date.now() + Math.max(0, step.dayOffset) * 86_400_000).toISOString(),
      status: index === 0 ? "Drafted" : "Scheduled",
      createdAt: new Date().toISOString(),
    }));

    const lead: Lead = {
      ...draft,
      dealStage: outcome.data.extracted.dealStage,
      sentiment: outcome.data.extracted.sentiment,
      nextAction: outcome.data.extracted.nextAction,
      owner: outcome.data.extracted.owner,
      followUps: sequence,
      updatedAt: new Date().toISOString(),
    };

    store.leads.unshift(lead);

    logActivity(store, {
      kind: "lead_created",
      actor: ctx.actor ?? "You",
      title: `Lead captured: ${lead.name} · ${lead.company}`,
      detail: `${lead.priority} priority via ${lead.source}. ${lead.followUps.length}-step follow-up drafted automatically.`,
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      minutesSaved: 0,
      mode: null,
    });

    logActivity(store, {
      kind: "crm_update",
      actor: ctx.actor ?? "AI",
      title: `CRM row enriched for ${lead.company}`,
      detail: `Stage ${lead.dealStage} · sentiment ${lead.sentiment} · owner ${lead.owner} · next action set from the inquiry notes.`,
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      minutesSaved: 6,
      mode: outcome.mode,
    });

    logActivity(store, {
      kind: "sequence_scheduled",
      actor: ctx.actor ?? "AI",
      title: `${lead.followUps.length}-step follow-up sequence scheduled`,
      detail: `First touch drafted in a ${outcome.data.tone.toLowerCase()} tone; remaining steps queued at day 3 and day 7.`,
      entityType: "lead",
      entityId: lead.id,
      entityLabel: lead.name,
      minutesSaved: 18,
      mode: outcome.mode,
    });

    return lead;
  });

  return ok(
    {
      lead: created,
      ai: { mode: outcome.mode, model: outcome.model, latencyMs: outcome.latencyMs, notice: outcome.notice },
    },
    201,
  );
}
