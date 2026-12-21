import { askCopilot } from "@/lib/ai/engine";
import { fail, ok, readBody, text } from "@/lib/api";
import { resolveTeam } from "@/lib/teams";
import type { CopilotTurn } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  question: string;
  history?: { role: string; content: string }[];
};

export async function POST(request: Request) {
  const resolved = await resolveTeam(request);
  if ("fail" in resolved) return resolved.fail;
  const { store } = resolved.ctx;
  const body = await readBody<Body>(request);
  const question = text(body.question, 2000);
  if (question.length < 2) return fail("Type a question first.");

  const history: CopilotTurn[] = Array.isArray(body.history)
    ? body.history
        .filter((turn) => turn && (turn.role === "user" || turn.role === "assistant"))
        .map((turn) => ({ role: turn.role as CopilotTurn["role"], content: text(turn.content, 1500) }))
        .filter((turn) => turn.content.length > 0)
        .slice(-6)
    : [];

  const outcome = await askCopilot(store, question, history);

  return ok({
    reply: outcome.data.answer,
    ai: {
      mode: outcome.mode,
      model: outcome.model,
      latencyMs: outcome.latencyMs,
      notice: outcome.notice,
    },
  });
}
