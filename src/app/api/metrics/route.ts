import { effectiveMode } from "@/lib/ai/engine";
import { ok } from "@/lib/api";
import { computeMetrics } from "@/lib/metrics";
import { getStore } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const store = await getStore();
  return ok({
    metrics: computeMetrics(store),
    mode: effectiveMode(store),
    activity: store.activity.slice(0, 12),
    leads: store.leads.slice(0, 6),
    tickets: store.tickets.filter((ticket) => ticket.status !== "Resolved").slice(0, 5),
  });
}
