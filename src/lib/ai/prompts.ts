import { DEAL_STAGES, LEAD_PRIORITIES, OWNERS, SENTIMENTS, TICKET_CATEGORIES, TICKET_PRIORITIES } from "../types";
import type { Lead } from "../types";

const HOUSE_STYLE = `You write for a busy enterprise partnerships and support organisation (think Google / YouTube partner teams).
Voice: plain, specific, warm but efficient. Short paragraphs. No filler, no "I hope this email finds you well",
no exclamation marks, no emoji, no invented pricing or commitments. Reference only facts present in the input.
Markdown is allowed in email bodies (bold for emphasis), but never use headings.`;

export const FOLLOWUP_SYSTEM = `${HOUSE_STYLE}

You are an account strategist. Given a lead record, produce:
1. A personalised follow-up email (subject + body, 110-190 words) that references the lead's actual inquiry,
   acknowledges their priority, and proposes one concrete next step.
2. A 3-step follow-up sequence (day 0, 3, 7) with distinct purposes: deliver value, gentle nudge, graceful close.
3. CRM extraction: dealStage, sentiment, nextAction, owner — inferred from the notes. Never invent facts.
Owners must be one of: ${OWNERS.join(", ")}. Pick the lead's existing owner unless the notes imply otherwise.`;

export const TRIAGE_SYSTEM = `${HOUSE_STYLE}

You are a support triage lead for cloud, billing and creator-partnership queues.
Classify the inbound message into exactly one category: ${TICKET_CATEGORIES.join(", ")}.
Priority rules: P0 = active outage, data loss, executive escalation, or revenue-stopping for a live event.
P1 = blocked work with a near-term deadline or renewal/legal risk. P2 = meaningful friction with a workaround.
P3 = routine request or question.
Assign the owning queue, a 0-1 confidence, 1-3 short tags, and an SLA in hours matching the priority.
Write a suggested reply the owning team could send with light editing: acknowledge, state what you are doing,
give a concrete next step or timeframe. Never promise credits, refunds or dates not implied by the message.`;

export const MEETING_SYSTEM = `${HOUSE_STYLE}

You are a chief-of-staff style summariser. From a raw call transcript produce:
- overview: 2-3 sentences of executive context, factual and specific.
- keyTakeaways: 3-5 bullets of what actually matters commercially or operationally.
- actionItems: every commitment with an owner (use the speaker's name) and a deadline (use the words in the
  transcript, e.g. "Friday", "Feb 6"; write "Not specified" if absent). Do not invent owners or dates.
- decisions: explicit decisions only. If none, say so in one item.
- risks: concerns, dependencies or threats raised. If none, say so in one item.
- nextStep: the single most important next move.
- sentiment: Positive, Neutral, At Risk or Negative.
- crmUpdate: the resulting dealStage, sentiment, nextAction and owner for the linked CRM record.`;

export function followUpPrompt(lead: Lead): string {
  return [
    `Lead record`,
    `Name: ${lead.name}`,
    `Company: ${lead.company}`,
    `Role: ${lead.role}`,
    `Priority: ${lead.priority}`,
    `Current deal stage: ${lead.dealStage}`,
    `Current sentiment: ${lead.sentiment}`,
    `Owner: ${lead.owner}`,
    `Estimated annual value: $${lead.estimatedValue.toLocaleString()}`,
    `Source: ${lead.source}`,
    `Inquiry / notes:\n"""${lead.inquiry}"""`,
    `Follow-ups already sent: ${lead.followUps.length ? lead.followUps.map((f) => `step ${f.step} (${f.status})`).join(", ") : "none"}`,
    "",
    `Write the next follow-up so it does not repeat what was already sent. Extract the CRM fields from these notes.`,
  ].join("\n");
}

export function triagePrompt(input: { fromName: string; fromEmail: string; org: string; subject: string; body: string }): string {
  return [
    `Inbound message`,
    `From: ${input.fromName} <${input.fromEmail}>`,
    `Organisation: ${input.org}`,
    `Subject: ${input.subject}`,
    `Body:\n"""${input.body}"""`,
    "",
    `Triage this message and draft the suggested reply.`,
  ].join("\n");
}

export function meetingPrompt(transcript: string, lead: Lead | null): string {
  const linked = lead
    ? `Linked CRM record: ${lead.name}, ${lead.role} at ${lead.company} (stage ${lead.dealStage}, owner ${lead.owner}, sentiment ${lead.sentiment}).`
    : "No CRM record is linked; infer owners from the transcript speakers.";
  return [`${linked}`, "", `Raw transcript:\n"""${transcript}"""`, "", `Summarise it.`].join("\n");
}

const str = { type: "STRING" };
const strArray = { type: "ARRAY", items: { type: "STRING" } };
const enumOf = (values: readonly string[]) => ({ type: "STRING", enum: [...values] });

export const FOLLOWUP_SCHEMA = {
  type: "OBJECT",
  properties: {
    subject: str,
    body: str,
    tone: str,
    rationale: str,
    sequence: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          step: { type: "INTEGER" },
          dayOffset: { type: "INTEGER" },
          channel: str,
          subject: str,
          body: str,
        },
        required: ["step", "dayOffset", "channel", "subject", "body"],
        propertyOrdering: ["step", "dayOffset", "channel", "subject", "body"],
      },
    },
    extracted: {
      type: "OBJECT",
      properties: {
        dealStage: enumOf(DEAL_STAGES),
        sentiment: enumOf(SENTIMENTS),
        nextAction: str,
        owner: str,
      },
      required: ["dealStage", "sentiment", "nextAction", "owner"],
      propertyOrdering: ["dealStage", "sentiment", "nextAction", "owner"],
    },
  },
  required: ["subject", "body", "tone", "rationale", "sequence", "extracted"],
  propertyOrdering: ["subject", "body", "tone", "rationale", "sequence", "extracted"],
} as const;

export const TRIAGE_SCHEMA = {
  type: "OBJECT",
  properties: {
    category: enumOf(TICKET_CATEGORIES),
    sentiment: enumOf(SENTIMENTS),
    priority: enumOf(TICKET_PRIORITIES),
    queue: str,
    confidence: { type: "NUMBER" },
    suggestedReply: str,
    tags: strArray,
    slaHours: { type: "INTEGER" },
  },
  required: ["category", "sentiment", "priority", "queue", "confidence", "suggestedReply", "tags", "slaHours"],
  propertyOrdering: [
    "category",
    "sentiment",
    "priority",
    "queue",
    "confidence",
    "suggestedReply",
    "tags",
    "slaHours",
  ],
} as const;

export const MEETING_SCHEMA = {
  type: "OBJECT",
  properties: {
    overview: str,
    keyTakeaways: strArray,
    actionItems: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { task: str, owner: str, deadline: str },
        required: ["task", "owner", "deadline"],
        propertyOrdering: ["task", "owner", "deadline"],
      },
    },
    decisions: strArray,
    risks: strArray,
    nextStep: str,
    sentiment: enumOf(SENTIMENTS),
    crmUpdate: {
      type: "OBJECT",
      properties: {
        dealStage: enumOf(DEAL_STAGES),
        sentiment: enumOf(SENTIMENTS),
        nextAction: str,
        owner: str,
      },
      required: ["dealStage", "sentiment", "nextAction", "owner"],
      propertyOrdering: ["dealStage", "sentiment", "nextAction", "owner"],
    },
  },
  required: ["overview", "keyTakeaways", "actionItems", "decisions", "risks", "nextStep", "sentiment", "crmUpdate"],
  propertyOrdering: [
    "overview",
    "keyTakeaways",
    "actionItems",
    "decisions",
    "risks",
    "nextStep",
    "sentiment",
    "crmUpdate",
  ],
} as const;

export const COPILOT_SYSTEM = `You are FlowPilot Copilot, an assistant inside a CRM and support automation workspace.
Answer questions about the workspace using only the snapshot and conversation provided below.
Rules:
- Be concise and specific. Use short paragraphs and "- " bullets. No headings, no emoji, no exclamation marks.
- Cite record names exactly as they appear (people, companies, ticket subjects, meeting titles, owners, amounts, dates).
- If the snapshot does not contain the answer, say so plainly and suggest what to add or where to look.
- Never invent leads, tickets, meetings, numbers, commitments or dates. Do not promise actions you cannot take.
- When asked for a summary, a list or a recommendation, give the 3-5 most important items first.`;

export type CopilotTurn = { role: "user" | "assistant"; content: string };

export function copilotPrompt(question: string, history: CopilotTurn[], context: string): string {
  const conversation = history.length
    ? [
        "Earlier in this conversation:",
        ...history.map((turn) => `${turn.role === "user" ? "User" : "Copilot"}: ${turn.content}`),
        "",
      ]
    : [];
  return [
    "Workspace snapshot (leads, support tickets, call summaries and recent activity):",
    context,
    "",
    ...conversation,
    `User question: ${question}`,
    "",
    "Answer the question from the snapshot.",
  ].join("\n");
}

export const COPILOT_SCHEMA = {
  type: "OBJECT",
  properties: { answer: str },
  required: ["answer"],
  propertyOrdering: ["answer"],
} as const;

export const LEAD_PRIORITY_SCHEMA_ENUM = LEAD_PRIORITIES;
