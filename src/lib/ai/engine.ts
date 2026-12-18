import type { AiMode, DealStage, Lead, Sentiment, Store, TicketCategory, TicketPriority } from "../types";
import {
  DEAL_STAGES,
  LEAD_PRIORITIES,
  OWNERS,
  QUEUES,
  SENTIMENTS,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
} from "../types";
import {
  mockCopilot,
  mockFollowUp,
  mockMeeting,
  mockTriage,
  type CopilotResult,
  type FollowUpResult,
  type MeetingResult,
  type TriageResult,
} from "./mock";
import {
  COPILOT_SCHEMA,
  COPILOT_SYSTEM,
  FOLLOWUP_SCHEMA,
  FOLLOWUP_SYSTEM,
  MEETING_SCHEMA,
  MEETING_SYSTEM,
  TRIAGE_SCHEMA,
  TRIAGE_SYSTEM,
  copilotPrompt,
  followUpPrompt,
  meetingPrompt,
  triagePrompt,
  type CopilotTurn,
} from "./prompts";

// gemini-2.5-flash is deprecated and rerouted since 1 Dec 2026; gemini-3.5-flash-lite is its
// replacement. Newer models ignore or reject sampling parameters such as temperature.
export const DEFAULT_MODEL = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
const TIMEOUT_MS = 45_000;

export function hasApiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function effectiveMode(store: Store): AiMode {
  const override = store.settings.demoMode;
  // The runtime toggle wins over the environment default.
  if (override === true) return "mock";
  if (override === false) return hasApiKey() ? "live" : "mock";

  const envDemo = (process.env.DEMO_MODE ?? "").trim().toLowerCase();
  if (envDemo === "true" || envDemo === "1" || envDemo === "yes" || envDemo === "on") return "mock";

  return hasApiKey() ? "live" : "mock";
}

export type AiOutcome<T> = {
  data: T;
  mode: AiMode;
  model: string;
  latencyMs: number;
  notice: string | null;
};

type CallOptions = {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
};

async function callGemini(options: CallOptions): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");

  const { GoogleGenAI } = await import("@google/genai");
  const client = new GoogleGenAI({ apiKey });

  const request = client.models.generateContent({
    model: DEFAULT_MODEL,
    contents: options.prompt,
    config: {
      systemInstruction: options.system,
      responseMimeType: "application/json",
      responseSchema: options.schema,
      maxOutputTokens: 4096,
    },
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("Gemini request timed out after 45s")), TIMEOUT_MS);
  });

  try {
    const response = await Promise.race([request, timeout]);
    const text = (response as { text?: string }).text;
    if (!text || !text.trim()) throw new Error("Gemini returned an empty response");
    return JSON.parse(stripCodeFence(text));
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** SDK errors often carry a raw JSON body; keep the notice short and readable. */
function errorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Unknown Gemini error";
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string };
    const message = parsed?.error?.message ?? parsed?.message;
    if (typeof message === "string" && message.trim()) return message.trim().slice(0, 300);
  } catch {
    // not JSON — use the raw text
  }
  return raw.trim().slice(0, 300) || "Unknown Gemini error";
}

function stripCodeFence(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return fenced ? fenced[1] : trimmed;
}

/* ------------------------------- normalisers ------------------------------ */

function asText(value: unknown, fallback: string, max = 4000): string {
  if (typeof value !== "string") return fallback;
  const clean = value.trim();
  return clean ? clean.slice(0, max) : fallback;
}

function asEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Owners drive a fixed picker in the CRM, so free-text AI output must be clamped. */
function asOwner(value: unknown, fallback: string): string {
  return typeof value === "string" && (OWNERS as readonly string[]).includes(value) ? value : fallback;
}

function asTextList(value: unknown, fallback: string[], max = 8): string[] {
  if (!Array.isArray(value)) return fallback;
  const list = value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean)
    .slice(0, max);
  return list.length ? list : fallback;
}

function normaliseFollowUp(raw: unknown, fallback: FollowUpResult, lead: Lead): FollowUpResult {
  const input = (raw ?? {}) as Record<string, unknown>;
  const extracted = (input.extracted ?? {}) as Record<string, unknown>;
  const sequenceRaw = Array.isArray(input.sequence) ? input.sequence : [];
  const sequence = sequenceRaw
    .map((item, index) => {
      const step = (item ?? {}) as Record<string, unknown>;
      return {
        step: Number.isFinite(Number(step.step)) ? Math.max(1, Number(step.step)) : index + 1,
        dayOffset: Number.isFinite(Number(step.dayOffset)) ? Math.max(0, Number(step.dayOffset)) : index * 3,
        channel: "Email" as const,
        subject: asText(step.subject, fallback.sequence[index]?.subject ?? fallback.subject, 200),
        body: asText(step.body, fallback.sequence[index]?.body ?? fallback.body, 6000),
      };
    })
    .slice(0, 4);

  return {
    subject: asText(input.subject, fallback.subject, 200),
    body: asText(input.body, fallback.body, 6000),
    tone: asText(input.tone, fallback.tone, 60),
    rationale: asText(input.rationale, fallback.rationale, 500),
    sequence: sequence.length ? sequence : fallback.sequence,
    extracted: {
      dealStage: asEnum<DealStage>(extracted.dealStage, DEAL_STAGES, fallback.extracted.dealStage),
      sentiment: asEnum<Sentiment>(extracted.sentiment, SENTIMENTS, fallback.extracted.sentiment),
      nextAction: asText(extracted.nextAction, fallback.extracted.nextAction, 200),
      owner: asOwner(extracted.owner, lead.owner),
    },
  };
}

function normaliseTriage(raw: unknown, fallback: TriageResult): TriageResult {
  const input = (raw ?? {}) as Record<string, unknown>;
  const category = asEnum<TicketCategory>(input.category, TICKET_CATEGORIES, fallback.category);
  const priority = asEnum<TicketPriority>(input.priority, TICKET_PRIORITIES, fallback.priority);
  const confidenceRaw = Number(input.confidence);
  return {
    category,
    sentiment: asEnum<Sentiment>(input.sentiment, SENTIMENTS, fallback.sentiment),
    priority,
    queue: asText(input.queue, QUEUES[category], 80),
    confidence: Number.isFinite(confidenceRaw) ? Math.min(0.99, Math.max(0.3, confidenceRaw)) : fallback.confidence,
    suggestedReply: asText(input.suggestedReply, fallback.suggestedReply, 4000),
    tags: asTextList(input.tags, fallback.tags, 4),
    slaHours: Number.isFinite(Number(input.slaHours)) ? Math.max(1, Number(input.slaHours)) : fallback.slaHours,
  };
}

function normaliseMeeting(raw: unknown, fallback: MeetingResult): MeetingResult {
  const input = (raw ?? {}) as Record<string, unknown>;
  const crm = (input.crmUpdate ?? {}) as Record<string, unknown>;
  const actionRaw = Array.isArray(input.actionItems) ? input.actionItems : [];
  const actionItems = actionRaw
    .map((item) => {
      const record = (item ?? {}) as Record<string, unknown>;
      return {
        task: asText(record.task, "", 300),
        owner: asText(record.owner, "Unassigned", 80),
        deadline: asText(record.deadline, "Not specified", 80),
      };
    })
    .filter((item) => item.task.length > 2)
    .slice(0, 10);

  return {
    overview: asText(input.overview, fallback.overview, 1200),
    keyTakeaways: asTextList(input.keyTakeaways, fallback.keyTakeaways, 6),
    actionItems: actionItems.length ? actionItems : fallback.actionItems,
    decisions: asTextList(input.decisions, fallback.decisions, 6),
    risks: asTextList(input.risks, fallback.risks, 6),
    nextStep: asText(input.nextStep, fallback.nextStep, 300),
    sentiment: asEnum<Sentiment>(input.sentiment, SENTIMENTS, fallback.sentiment),
    crmUpdate: {
      dealStage: asEnum<DealStage>(crm.dealStage, DEAL_STAGES, fallback.crmUpdate.dealStage),
      sentiment: asEnum<Sentiment>(crm.sentiment, SENTIMENTS, fallback.crmUpdate.sentiment),
      nextAction: asText(crm.nextAction, fallback.crmUpdate.nextAction, 200),
      owner: asOwner(crm.owner, fallback.crmUpdate.owner),
    },
  };
}

/* --------------------------------- tasks --------------------------------- */

async function run<T>(options: {
  store: Store;
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  mock: () => T;
  normalise: (raw: unknown, mock: T) => T;
}): Promise<AiOutcome<T>> {
  const started = Date.now();
  const mode = effectiveMode(options.store);
  const fallback = options.mock();

  if (mode === "mock") {
    const notice = options.store.settings.demoMode === true ? "Demo Mode is on — mock AI engine." : hasApiKey() ? "" : "No GEMINI_API_KEY — mock AI engine.";
    return {
      data: fallback,
      mode: "mock",
      model: "mock-engine",
      latencyMs: Date.now() - started,
      notice: notice || null,
    };
  }

  try {
    const raw = await callGemini({
      system: options.system,
      prompt: options.prompt,
      schema: options.schema,
    });
    return {
      data: options.normalise(raw, fallback),
      mode: "live",
      model: DEFAULT_MODEL,
      latencyMs: Date.now() - started,
      notice: null,
    };
  } catch (error) {
    const message = errorMessage(error);
    console.error("[flowpilot] Gemini call failed, using mock output:", message);
    return {
      data: fallback,
      mode: "mock",
      model: "mock-engine (fallback)",
      latencyMs: Date.now() - started,
      notice: `Gemini call failed (${message}). Showing mock output so the workflow still completes.`,
    };
  }
}

export function draftFollowUp(store: Store, lead: Lead): Promise<AiOutcome<FollowUpResult>> {
  return run<FollowUpResult>({
    store,
    system: FOLLOWUP_SYSTEM,
    prompt: followUpPrompt(lead),
    schema: FOLLOWUP_SCHEMA as unknown as Record<string, unknown>,
    mock: () => mockFollowUp(lead),
    normalise: (raw, fallback) => normaliseFollowUp(raw, fallback, lead),
  });
}

export function triageTicket(
  store: Store,
  input: { fromName: string; fromEmail: string; org: string; subject: string; body: string },
): Promise<AiOutcome<TriageResult>> {
  return run<TriageResult>({
    store,
    system: TRIAGE_SYSTEM,
    prompt: triagePrompt(input),
    schema: TRIAGE_SCHEMA as unknown as Record<string, unknown>,
    mock: () => mockTriage(input),
    normalise: (raw, fallback) => normaliseTriage(raw, fallback),
  });
}

export function summarizeMeeting(
  store: Store,
  transcript: string,
  lead: Lead | null,
): Promise<AiOutcome<MeetingResult>> {
  return run<MeetingResult>({
    store,
    system: MEETING_SYSTEM,
    prompt: meetingPrompt(transcript, lead),
    schema: MEETING_SCHEMA as unknown as Record<string, unknown>,
    mock: () => mockMeeting(transcript, lead),
    normalise: (raw, fallback) => normaliseMeeting(raw, fallback),
  });
}

/** Compact text snapshot of the workspace so the copilot answers from real records. */
function buildWorkspaceContext(store: Store): string {
  const clip = (value: string, max: number) => (value.length > max ? `${value.slice(0, max)}…` : value);
  const lines: string[] = [];

  lines.push(`Leads (${store.leads.length}):`);
  if (store.leads.length === 0) lines.push("  (none)");
  for (const lead of store.leads.slice(0, 20)) {
    lines.push(
      `- [${lead.id}] ${lead.name}, ${lead.role} at ${lead.company}. Stage: ${lead.dealStage}. Sentiment: ${lead.sentiment}. Priority: ${lead.priority}. Owner: ${lead.owner}. Value: $${lead.estimatedValue}. Source: ${lead.source}. Next action: ${lead.nextAction}. Follow-ups: ${lead.followUps.length ? lead.followUps.map((f) => `step ${f.step} ${f.status}`).join(", ") : "none"}. Inquiry: ${clip(lead.inquiry, 320)}`,
    );
  }

  lines.push("", `Support tickets (${store.tickets.length}):`);
  if (store.tickets.length === 0) lines.push("  (none)");
  for (const ticket of store.tickets.slice(0, 20)) {
    lines.push(
      `- [${ticket.id}] ${ticket.priority} ${ticket.category} from ${ticket.fromName} (${ticket.org}). Subject: ${ticket.subject}. Status: ${ticket.status}. Queue: ${ticket.queue}. Sentiment: ${ticket.sentiment}. Received: ${ticket.receivedAt}. Body: ${clip(ticket.body, 280)}`,
    );
  }

  lines.push("", `Call summaries (${store.meetings.length}):`);
  if (store.meetings.length === 0) lines.push("  (none)");
  for (const meeting of store.meetings.slice(0, 10)) {
    const s = meeting.summary;
    lines.push(
      `- [${meeting.id}] ${meeting.title}${meeting.leadName ? ` (linked lead: ${meeting.leadName})` : ""}. Created: ${meeting.createdAt}. Overview: ${clip(s.overview, 360)}. Takeaways: ${s.keyTakeaways.slice(0, 4).join(" | ")}. Action items: ${s.actionItems.slice(0, 6).map((a) => `${a.task} (owner ${a.owner}, deadline ${a.deadline})`).join(" | ")}. Decisions: ${s.decisions.slice(0, 4).join(" | ")}. Risks: ${s.risks.slice(0, 4).join(" | ")}. Next step: ${s.nextStep}. Sentiment: ${s.sentiment}`,
    );
  }

  lines.push("", `Recent activity (${store.activity.length} total):`);
  if (store.activity.length === 0) lines.push("  (none)");
  for (const event of store.activity.slice(0, 10)) {
    lines.push(`- ${event.ts} · ${event.kind} · ${event.title} — ${clip(event.detail, 180)}`);
  }

  return clip(lines.join("\n"), 18_000);
}

export function askCopilot(store: Store, question: string, history: CopilotTurn[] = []): Promise<AiOutcome<CopilotResult>> {
  return run<CopilotResult>({
    store,
    system: COPILOT_SYSTEM,
    prompt: copilotPrompt(question, history, buildWorkspaceContext(store)),
    schema: COPILOT_SCHEMA as unknown as Record<string, unknown>,
    mock: () => mockCopilot(store, question),
    normalise: (raw, fallback) => {
      const input = (raw ?? {}) as Record<string, unknown>;
      return { answer: asText(input.answer, fallback.answer, 6000) };
    },
  });
}

export const PRIORITY_LABELS = LEAD_PRIORITIES;
