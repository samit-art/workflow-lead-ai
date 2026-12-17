import { effectiveMode } from "@/lib/ai/engine";
import { ok } from "@/lib/api";
import { resetStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const store = await resetStore();
  return ok({
    reset: true,
    mode: effectiveMode(store),
    counts: {
      leads: store.leads.length,
      tickets: store.tickets.length,
      meetings: store.meetings.length,
      activity: store.activity.length,
    },
  });
}
