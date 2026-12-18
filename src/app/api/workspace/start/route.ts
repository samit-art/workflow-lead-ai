import { effectiveMode } from "@/lib/ai/engine";
import { fail, ok, readBody } from "@/lib/api";
import { resetStore, startEmptyStore } from "@/lib/store";
import type { Store } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { mode: "demo" | "empty" };

function payload(store: Store) {
  return {
    workspace: store.settings.workspace ?? null,
    mode: effectiveMode(store),
    counts: {
      leads: store.leads.length,
      tickets: store.tickets.length,
      meetings: store.meetings.length,
      activity: store.activity.length,
    },
  };
}

export async function POST(request: Request) {
  const body = await readBody<Body>(request);
  const mode = body.mode;

  if (mode === "demo") {
    const store = await resetStore();
    return ok(payload(store));
  }

  if (mode === "empty") {
    const store = await startEmptyStore();
    return ok(payload(store));
  }

  return fail("mode must be \"demo\" or \"empty\"");
}
