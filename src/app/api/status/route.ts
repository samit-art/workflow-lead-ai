import { effectiveMode, hasApiKey, DEFAULT_MODEL } from "@/lib/ai/engine";
import { fail, ok, readBody } from "@/lib/api";
import { getStore, updateStore } from "@/lib/store";
import type { Store } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function statusPayload(store: Store) {
  return {
    mode: effectiveMode(store),
    keyConfigured: hasApiKey(),
    model: hasApiKey() ? DEFAULT_MODEL : "mock-engine",
    demoOverride: store.settings.demoMode,
    workspace: store.settings.workspace ?? null,
    envDemoMode: process.env.DEMO_MODE?.trim() || null,
    counts: {
      leads: store.leads.length,
      tickets: store.tickets.length,
      meetings: store.meetings.length,
      activity: store.activity.length,
      awaitingTriage: store.tickets.filter((ticket) => ticket.status === "New").length,
    },
    updatedAt: store.updatedAt,
  };
}

export async function GET() {
  const store = await getStore();
  return ok(statusPayload(store));
}

export async function POST(request: Request) {
  const body = await readBody<{ demoMode: boolean | null }>(request);
  const value = body.demoMode;

  if (value !== undefined && value !== null && typeof value !== "boolean") {
    return fail("demoMode must be true, false or null");
  }

  if (value === false && !hasApiKey()) {
    return fail("Cannot switch to live AI: GEMINI_API_KEY is not configured.", 409);
  }

  const store = await updateStore((current) => {
    current.settings.demoMode = value ?? null;
    return current;
  });

  return ok(statusPayload(store));
}
