import { ok } from "@/lib/api";
import { resolveTeam } from "@/lib/teams";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 60));
  const kind = url.searchParams.get("kind") ?? "all";
  const query = (url.searchParams.get("q") ?? "").toLowerCase().trim();

  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { store } = resolved.ctx;
  let events = store.activity;

  if (kind !== "all") {
    events = events.filter((event) => event.kind === kind);
  }
  if (query) {
    events = events.filter((event) =>
      `${event.title} ${event.detail} ${event.entityLabel} ${event.actor}`.toLowerCase().includes(query),
    );
  }

  return ok({
    events: events.slice(0, limit),
    total: events.length,
    kinds: [...new Set(store.activity.map((event) => event.kind))],
  });
}
