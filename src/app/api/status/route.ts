import { effectiveMode, hasApiKey, DEFAULT_MODEL } from "@/lib/ai/engine";
import { fail, ok, readBody } from "@/lib/api";
import { resolveTeam } from "@/lib/teams";
import type { Store, TeamWorkspace } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function statusPayload(store: Store, team: TeamWorkspace | null, actor: string | null) {
  return {
    mode: effectiveMode(store),
    keyConfigured: hasApiKey(),
    model: hasApiKey() ? DEFAULT_MODEL : "mock-engine",
    demoOverride: store.settings.demoMode,
    workspace: team ? ("team" as const) : (store.settings.workspace ?? null),
    workspaceId: team?.id ?? null,
    company: team?.company ?? null,
    member: actor,
    envDemoMode: process.env.DEMO_MODE?.trim() || null,
    counts: {
      leads: store.leads.length,
      tickets: store.tickets.length,
      meetings: store.meetings.length,
      activity: store.activity.length,
      awaitingTriage: store.tickets.filter((ticket) => ticket.status === "New").length,
    },
    updatedAt: team ? team.createdAt : store.updatedAt,
  };
}

export async function GET(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { store, team, actor } = resolved.ctx;
  return ok(statusPayload(store, team, actor));
}

export async function POST(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { ctx } = resolved;

  const body = await readBody<{ demoMode: boolean | null }>(request);
  const value = body.demoMode;

  if (value !== undefined && value !== null && typeof value !== "boolean") {
    return fail("demoMode must be true, false or null");
  }

  if (value === false && !hasApiKey()) {
    return fail("Cannot switch to live AI: GEMINI_API_KEY is not configured.", 409);
  }

  // The AI mode is a workspace-wide setting, so it lives on the shared store.
  await ctx.update((current) => {
    current.settings.demoMode = value ?? null;
    return current;
  });

  const fresh = await resolveTeam(request);
  if ("fail" in fresh) return fresh.fail;
  return ok(statusPayload(fresh.ctx.store, fresh.ctx.team, fresh.ctx.actor));
}
