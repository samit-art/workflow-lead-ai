import type { DealStage, Lead, Sentiment, Store, TicketCategory, TicketPriority } from "../types";
import { QUEUES, TICKET_CATEGORIES } from "../types";

/**
 * Deterministic "AI" used whenever GEMINI_API_KEY is absent or Demo Mode is on.
 * Output shapes match the Gemini structured outputs exactly, so the rest of the
 * app never branches on which engine produced a result.
 */

const POSITIVE_WORDS = [
  "thanks",
  "thank you",
  "great",
  "excited",
  "love",
  "perfect",
  "happy",
  "appreciate",
  "interested",
  "looking forward",
  "works well",
];
const NEGATIVE_WORDS = [
  "unacceptable",
  "frustrat",
  "angry",
  "disappoint",
  "cancel",
  "churn",
  "escalat",
  "outage",
  "down",
  "failed",
  "blocked",
  "nervous",
  "risk",
  "complaint",
  "refund",
  "overage",
  "stalled",
];
const URGENT_WORDS = ["urgent", "asap", "immediately", "p0", "outage", "critical", "executive", "bridge", "down"];
const BILLING_WORDS = ["invoice", "billing", "charge", "refund", "overage", "payment", "seat", "credit", "receipt"];
const TECH_WORDS = ["error", "api", "429", "500", "bug", "quota", "endpoint", "oauth", "timeout", "latency", "deploy"];
const PARTNER_WORDS = ["partner", "creator", "channel", "sponsor", "co-market", "collab", "revenue share", "subscriber"];

function score(text: string, words: string[]): number {
  const haystack = text.toLowerCase();
  return words.reduce((total, word) => (haystack.includes(word) ? total + 1 : total), 0);
}

function detectSentiment(text: string): Sentiment {
  const positive = score(text, POSITIVE_WORDS);
  const negative = score(text, NEGATIVE_WORDS);
  if (negative >= positive + 2) return "Negative";
  if (negative > positive) return "At Risk";
  if (positive > negative) return "Positive";
  return "Neutral";
}

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function sig(name: string): string {
  return `Best,\n${firstName(name)}`;
}

function keyPhrase(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const boundary = cut.lastIndexOf(" ");
  return `${cut.slice(0, boundary > 40 ? boundary : max)}…`;
}

export type FollowUpResult = {
  subject: string;
  body: string;
  tone: string;
  rationale: string;
  sequence: { step: number; dayOffset: number; channel: "Email"; subject: string; body: string }[];
  extracted: {
    dealStage: DealStage;
    sentiment: Sentiment;
    nextAction: string;
    owner: string;
  };
};

export function mockFollowUp(lead: Lead, senderName = "Dana Whitfield"): FollowUpResult {
  const sentiment = detectSentiment(`${lead.inquiry} ${lead.nextAction}`);
  const atRisk = sentiment === "Negative" || sentiment === "At Risk" || /renewal/i.test(lead.inquiry);
  const partner = /partner|creator|channel/i.test(lead.inquiry);
  const stage: DealStage = atRisk ? "Negotiation" : lead.dealStage === "New" ? "Qualified" : lead.dealStage;
  const tone = atRisk ? "Reassuring" : partner ? "Warm" : "Consultative";

  const opener = atRisk
    ? `Hi ${firstName(lead.name)},\n\nI want to make sure the last conversation actually turned into progress on ${lead.company}'s side.`
    : `Hi ${firstName(lead.name)},\n\nThanks for the context on what ${lead.company} is trying to accomplish this quarter — it gives us a clear place to start.`;

  const middle = atRisk
    ? `You flagged: "${keyPhrase(lead.inquiry, 150)}"\n\nI've raised this internally and have a named owner on it. What I can commit to in writing:\n\n1. A point of contact who is accountable for the fix, not a shared queue.\n2. A dated plan with success criteria you can take to your team.\n3. A weekly check-in until it is closed out.`
    : `Based on what you shared, the most useful next step is to scope two things together:\n\n1. The outcome you need from ${lead.role.toLowerCase().includes("procure") ? "procurement" : "this partnership"} and by when.\n2. The constraints we should design around — timeline, budget envelope, and any internal approvals.`;

  const close = partner
    ? `I can hold 30 minutes this week to walk through the creator cohort and revenue-share model. Does Thursday work?\n\n${sig(senderName)}`
    : `Would a 25-minute working session this week be useful? Send me two windows that fit and I'll make one work.\n\n${sig(senderName)}`;

  const subject = atRisk
    ? `${lead.company}: named owner and a dated plan for ${keyPhrase(lead.nextAction, 46).replace(/\.$/, "")}`
    : `${lead.company} × next step: ${keyPhrase(lead.nextAction, 42).replace(/[.?]$/, "")}`;

  const body = `${opener}\n\n${middle}\n\n${close}`;

  const sequence = [
    { step: 1, dayOffset: 0, channel: "Email" as const, subject, body },
    {
      step: 2,
      dayOffset: 3,
      channel: "Email" as const,
      subject: `Quick follow-up — ${lead.company}`,
      body: `Hi ${firstName(lead.name)},\n\nFollowing up on my note about ${keyPhrase(lead.nextAction, 90)}.\n\nIf the timing is wrong, tell me when to come back — I'd rather be useful in three weeks than noisy today.\n\n${sig(senderName)}`,
    },
    {
      step: 3,
      dayOffset: 7,
      channel: "Email" as const,
      subject: atRisk ? `Closing the loop on the ${lead.company} escalation` : `One thing worth testing at ${lead.company}`,
      body: atRisk
        ? `Hi ${firstName(lead.name)},\n\nStatus update: the escalations we discussed are being worked with a named owner, and I'll bring the dated plan to our next check-in.\n\nIf anything has slipped on your side, reply here and I'll reprioritise.\n\n${sig(senderName)}`
        : `Hi ${firstName(lead.name)},\n\nI put together a short teardown of how a team like ${lead.company} typically sequences this — happy to send it over even if the timing isn't right.\n\nJust reply "send it" and it's yours.\n\n${sig(senderName)}`,
    },
  ];

  return {
    subject,
    body,
    tone,
    rationale: atRisk
      ? "The account shows churn signals and a near-term renewal, so the draft leads with accountability and named ownership instead of a new pitch."
      : partner
        ? "A creator-network buyer responds to concrete cohort and revenue-share mechanics, so the draft trades a pitch for a working session."
        : "The buyer is early in evaluation, so the draft asks for one scoping conversation and names the two inputs needed to make it useful.",
    sequence,
    extracted: {
      dealStage: stage,
      sentiment,
      nextAction: atRisk
        ? "Confirm named escalation owner and send dated remediation plan"
        : lead.nextAction || `Book scoping call with ${firstName(lead.name)}`,
      owner: lead.owner === "Unassigned" ? senderName : lead.owner,
    },
  };
}

export type TriageResult = {
  category: TicketCategory;
  sentiment: Sentiment;
  priority: TicketPriority;
  queue: string;
  confidence: number;
  suggestedReply: string;
  tags: string[];
  slaHours: number;
};

export function mockTriage(input: { subject: string; body: string; org: string; fromName: string }): TriageResult {
  const text = `${input.subject} ${input.body}`;
  const billing = score(text, BILLING_WORDS);
  const tech = score(text, TECH_WORDS);
  const partner = score(text, PARTNER_WORDS);
  const urgent = score(text, URGENT_WORDS) + (/p0/i.test(input.subject) ? 3 : 0);

  let category: TicketCategory = "General";
  if (urgent >= 2) category = "Urgent Escalation";
  else if (billing >= tech && billing >= partner && billing > 0) category = "Billing";
  else if (tech >= partner && tech > 0) category = "Technical Issue";
  else if (partner > 0) category = "Partnership";

  const sentiment = detectSentiment(text);
  let priority: TicketPriority = "P3";
  if (category === "Urgent Escalation" || urgent >= 2) priority = "P0";
  else if (category === "Billing" && sentiment === "Negative") priority = "P1";
  else if (category === "Technical Issue" && (sentiment === "Negative" || sentiment === "At Risk")) priority = "P1";
  else if (category === "Technical Issue" || category === "Partnership") priority = "P2";
  else if (sentiment === "Positive") priority = "P3";
  else priority = "P2";

  const slaHours = priority === "P0" ? 1 : priority === "P1" ? 4 : priority === "P2" ? 24 : 48;
  const reply = (() => {
    if (category === "Urgent Escalation") {
      return `Hi ${firstName(input.fromName)},\n\nYou're right to escalate this — I've opened a P0 incident and paged the on-call engineer for ${input.org}. Expect a named engineer on your bridge within five minutes and a written status update every 15 minutes until we're stable.\n\nI'm the escalation owner for this thread; my direct line is in the thread header.\n\n— Incident Command`;
    }
    if (category === "Billing") {
      return `Hi ${firstName(input.fromName)},\n\nThanks for flagging this. I've pulled the charges on the ${input.org} account and I'm reviewing them line by line now.\n\nI'll come back within one business day with either a breakdown that explains the variance or a credit if we got it wrong. Either way you'll have it in writing before your finance close.\n\nBest,\nBilling Operations`;
    }
    if (category === "Technical Issue") {
      return `Hi ${firstName(input.fromName)},\n\nSorry about the disruption — I can reproduce the behaviour you're describing and I'm treating it as a support issue, not a configuration mistake on your side.\n\nI've raised it with the engineering owner and will confirm a workaround or an ETA today. If you can share a request ID or a timestamp, it will shorten the triage.\n\n— Cloud Support · Tier 2`;
    }
    if (category === "Partnership") {
      return `Hi ${firstName(input.fromName)},\n\nThanks for reaching out — the profile you described at ${input.org} is a good fit for our partner motion.\n\nI'd suggest 45 minutes next week to cover scope, revenue share and timing. Send me two windows and I'll confirm one.\n\nBest,\nCreator Partnerships`;
    }
    return `Hi ${firstName(input.fromName)},\n\nThanks for writing in. I've picked this up and want to make sure I solve the right problem before I send a long answer.\n\nCan you confirm the account or workspace this relates to? I'll take it from there and come back with a concrete next step.\n\nBest,\nGeneral Support`;
  })();

  const tagPool = new Map<string, string>([
    ["invoice", "invoice"],
    ["refund", "refund"],
    ["429", "429"],
    ["quota", "quota"],
    ["outage", "outage"],
    ["live", "live-stream"],
    ["oauth", "oauth"],
    ["partner", "partner-program"],
    ["creator", "creator-network"],
    ["renewal", "renewal-risk"],
  ]);
  const tags = [...tagPool.entries()]
    .filter(([needle]) => text.toLowerCase().includes(needle))
    .map(([, tag]) => tag)
    .slice(0, 3);

  return {
    category,
    sentiment,
    priority,
    queue: QUEUES[category],
    confidence: Math.min(0.98, 0.74 + 0.03 * (billing + tech + partner + urgent)),
    suggestedReply: reply,
    tags: tags.length ? tags : [category.toLowerCase().replace(/\s+/g, "-")],
    slaHours,
  };
}

export type MeetingResult = {
  overview: string;
  keyTakeaways: string[];
  actionItems: { task: string; owner: string; deadline: string }[];
  decisions: string[];
  risks: string[];
  nextStep: string;
  sentiment: Sentiment;
  crmUpdate: { dealStage: DealStage; sentiment: Sentiment; nextAction: string; owner: string };
};

const IMPERATIVE_START =
  /^(send|share|deliver|scope|confirm|schedule|book|review|return|prepare|draft|hold|rerun|escalate|update|introduce|follow|circle|put|own|agree|decide|model|assign|raise|provide)\b/i;

export function mockMeeting(transcript: string, lead: Lead | null): MeetingResult {
  const lines = transcript
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const speakers = new Map<string, string>();
  const utterances: { speaker: string; text: string }[] = [];

  for (const line of lines) {
    const match = line.match(/^([A-Z][A-Za-zÀ-ÿ'’.-]+(?:\s+[A-Z][A-Za-zÀ-ÿ'’.-]+){0,2})(?:\s*\(([^)]*)\))?\s*:\s*(.+)$/);
    if (match) {
      const name = match[1].trim();
      const role = match[2]?.trim() ?? "";
      if (!speakers.has(name)) speakers.set(name, role);
      utterances.push({ speaker: name, text: match[3].trim() });
    } else if (utterances.length) {
      utterances[utterances.length - 1].text += ` ${line}`;
    } else {
      utterances.push({ speaker: "Speaker", text: line });
    }
  }

  const text = utterances.map((u) => `${u.speaker}: ${u.text}`).join(" ");
  const sentiment = detectSentiment(text);

  const actionItems: { task: string; owner: string; deadline: string }[] = [];
  const decisions: string[] = [];
  const risks: string[] = [];
  const takeaways: string[] = [];

  const segment = (raw: string): string[] =>
    raw
      .split(/(?<=[.!?])\s+(?=[A-Z])|;\s+/)
      .map((part) => part.trim())
      .filter((part) => part.length > 3);

  for (const utterance of utterances) {
    for (const sentence of segment(utterance.text)) {
      const lower = sentence.toLowerCase();

      if (/^(decision|agreed|we agreed)\b/i.test(sentence) || /\bdecision:/i.test(lower)) {
        decisions.push(sentence.replace(/^decision:\s*/i, "").replace(/^agreed[.,]?\s*/i, ""));
        continue;
      }
      if (/\b(risk|concern|worried|nervous|if .+ then|push .+ to q[1-4])\b/i.test(sentence)) {
        risks.push(sentence);
      }
      const deadline =
        sentence.match(/\b(by|before|on|until)\s+((?:next\s+)?(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?|the\s+\d{1,2}(?:st|nd|rd|th)|\d{1,2}(?:st|nd|rd|th)|end of (?:the )?(?:week|month|quarter)|Q[1-4]|today|tomorrow)\b/i)?.[2];
      const commitment =
        /^(?:i'll|i will|we'll|we will|can you|could you|you'll|they'll)\b/i.test(sentence) ||
        /\b(?:i'll|we'll|i will|we will)\b/i.test(sentence) ||
        (Boolean(deadline) && /\b(?:will|shall|going to|commit to)\b/i.test(sentence)) ||
        IMPERATIVE_START.test(sentence.replace(/^(?:and|so|then|also),?\s+/i, ""));

      if (commitment && sentence.length > 18 && !/^decision/i.test(sentence)) {
        const cleaned = sentence
          .replace(/^(?:and|so|then|also),?\s+/i, "")
          .replace(/^(?:i'll|i will|we'll|we will)\s+/i, "")
          .replace(/\s+/g, " ")
          .trim();
        const task = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
        const already = actionItems.some((item) => item.task.toLowerCase() === task.toLowerCase());
        if (!already && task.length > 12) {
          actionItems.push({
            task: task.replace(/[.]$/, ""),
            owner: utterance.speaker === "Speaker" ? "Unassigned" : utterance.speaker,
            deadline: deadline ?? "Not specified",
          });
        }
      }

      if (
        takeaways.length < 5 &&
        sentence.length > 40 &&
        (/\b(commit|spend|roas|renewal|risk|gate|market|quota|timeline|budget|contract|decision)\b/i.test(sentence) ||
          /\d/.test(sentence))
      ) {
        takeaways.push(sentence.replace(/^and\s+/i, ""));
      }
    }
  }

  const uniqueTakeaways = [...new Set(takeaways)].slice(0, 4);
  const uniqueDecisions = [...new Set(decisions)].slice(0, 4);
  const uniqueRisks = [...new Set(risks)].slice(0, 3);
  const owners = [...speakers.keys()].filter((name) => name !== "Speaker");
  const primary = lead?.name ?? owners[0] ?? "the account team";
  const internal = owners.find((name) => name !== primary) ?? "Account team";

  const crmUpdate: MeetingResult["crmUpdate"] = {
    dealStage: sentiment === "Negative" ? "Negotiation" : uniqueDecisions.length ? "Proposal" : "Discovery",
    sentiment,
    nextAction: actionItems[0]?.task ?? `Follow up with ${primary} on next steps`,
    owner: lead?.owner && lead.owner !== "Unassigned" ? lead.owner : internal,
  };

  return {
    overview: `A ${utterances.length}-turn conversation covering ${uniqueTakeaways.length || 2} substantive points. ${
      uniqueDecisions.length
        ? `The group aligned on ${uniqueDecisions.length} decision${uniqueDecisions.length > 1 ? "s" : ""}, with ${actionItems.length} follow-ups assigned across ${new Set(actionItems.map((a) => a.owner)).size} owners.`
        : `The group did not close on a formal decision; ${actionItems.length} follow-ups were assigned to keep momentum.`
    }${uniqueRisks.length ? ` ${uniqueRisks.length} risk${uniqueRisks.length > 1 ? "s were" : " was"} flagged for tracking.` : ""}`,
    keyTakeaways: uniqueTakeaways.length
      ? uniqueTakeaways
      : [
          "The account is engaged and the commercial context is understood.",
          "Follow-ups are owned and dated.",
        ],
    actionItems: actionItems.length
      ? actionItems.slice(0, 8)
      : [{ task: "Send a written recap and confirm the next meeting", owner: internal, deadline: "Within 2 business days" }],
    decisions: uniqueDecisions.length ? uniqueDecisions : ["No formal decision recorded in this transcript."],
    risks: uniqueRisks.length ? uniqueRisks : ["No material risks raised."],
    nextStep: crmUpdate.nextAction,
    sentiment,
    crmUpdate,
  };
}

export type CopilotResult = { answer: string };

/** Deterministic copilot used when the mock engine is active. Answers from the store only. */
export function mockCopilot(store: Store, question: string): CopilotResult {
  const q = question.toLowerCase();
  const asks = (...words: string[]) => words.some((word) => q.includes(word));
  const empty = store.leads.length === 0 && store.tickets.length === 0 && store.meetings.length === 0;
  if (empty) {
    return {
      answer:
        "This workspace has no records yet. Add a lead, a support ticket, or a call transcript first, then ask again. In Demo Mode every live AI answer comes from this local snapshot.",
    };
  }

  const tokens = q.split(/[^a-z0-9]+/).filter((token) => token.length >= 3);
  const matches = (text: string) => tokens.some((token) => text.toLowerCase().includes(token));
  const sections: string[] = [];

  const lead = store.leads.find((item) => matches(`${item.name} ${item.company}`));
  const ticket = store.tickets.find((item) => matches(`${item.fromName} ${item.org} ${item.subject} ${item.category}`));
  const meeting = store.meetings.find((item) => matches(`${item.title} ${item.leadName ?? ""}`));

  if (lead) {
    const scheduled = lead.followUps.filter((item) => item.status === "Scheduled").length;
    const sent = lead.followUps.filter((item) => item.status === "Sent").length;
    sections.push(
      `**${lead.name} — ${lead.company}**\n- Stage: ${lead.dealStage} · Sentiment: ${lead.sentiment} · Priority: ${lead.priority}\n- Owner: ${lead.owner} · Estimated value: $${lead.estimatedValue.toLocaleString("en-US")}\n- Next action: ${lead.nextAction}\n- Follow-ups: ${sent} sent, ${scheduled} scheduled\n- Inquiry: ${lead.inquiry}`,
    );
  }

  if (ticket) {
    sections.push(
      `**${ticket.org} — ${ticket.priority} ${ticket.category}**\n- Subject: ${ticket.subject}\n- From: ${ticket.fromName} (${ticket.fromEmail})\n- Status: ${ticket.status} · Queue: ${ticket.queue} · Sentiment: ${ticket.sentiment}\n- Summary: ${ticket.body}`,
    );
  }

  if (meeting) {
    const actions = meeting.summary.actionItems
      .slice(0, 4)
      .map((item) => `  - ${item.task} (${item.owner}, ${item.deadline})`)
      .join("\n");
    sections.push(
      `**${meeting.title}**\n${meeting.summary.overview}\n- Decisions: ${meeting.summary.decisions.slice(0, 3).join(" ")}\n- Risks: ${meeting.summary.risks.slice(0, 3).join(" ")}\n- Action items:\n${actions}`,
    );
  }

  if (asks("lead", "pipeline", "deal", "follow-up", "follow up", "followup", "at risk", "risk", "crm", "account", "owner", "revenue", "value")) {
    if (store.leads.length) {
      const open = store.leads.filter((item) => item.dealStage !== "Closed Won" && item.dealStage !== "Closed Lost");
      const pipeline = open.reduce((total, item) => total + item.estimatedValue, 0);
      const risky = store.leads.filter((item) => item.sentiment === "At Risk" || item.sentiment === "Negative");
      const rows = store.leads
        .slice(0, 6)
        .map(
          (item) =>
            `- ${item.company} (${item.name}): ${item.dealStage} · ${item.sentiment} · $${item.estimatedValue.toLocaleString("en-US")} · owner ${item.owner}. Next: ${item.nextAction}`,
        )
        .join("\n");
      sections.push(
        `**Leads overview**\n- ${store.leads.length} leads · ${open.length} open · open pipeline $${pipeline.toLocaleString("en-US")} · ${risky.length} at risk\n${rows}`,
      );
    } else {
      sections.push("**Leads overview**\nNo leads yet. Add one from the Leads & CRM page.");
    }
  }

  if (asks("ticket", "tickets", "support", "inbox", "queue", "urgent", "p0", "p1", "outage", "escalation")) {
    if (store.tickets.length) {
      const open = store.tickets.filter((item) => item.status !== "Resolved");
      const p0 = open.filter((item) => item.priority === "P0");
      const rows = open
        .slice(0, 6)
        .map((item) => `- ${item.priority} · ${item.org}: ${item.subject} (${item.status}, ${item.queue})`)
        .join("\n");
      sections.push(`**Support tickets**\n- ${open.length} open · ${p0.length} at P0\n${rows}`);
    } else {
      sections.push("**Support tickets**\nNo tickets yet. Add one in the Support Inbox.");
    }
  }

  if (asks("call", "meeting", "meetings", "transcript", "summary", "summarised", "summarized", "action item")) {
    if (store.meetings.length) {
      const rows = store.meetings
        .slice(0, 4)
        .map(
          (item) =>
            `- ${item.title}: ${item.summary.actionItems.length} action items, ${item.summary.decisions.length} decisions, sentiment ${item.summary.sentiment}. Next: ${item.summary.nextStep}`,
        )
        .join("\n");
      sections.push(`**Call summaries**\n- ${store.meetings.length} calls summarised\n${rows}`);
    } else {
      sections.push("**Call summaries**\nNo calls summarised yet. Paste a transcript on the Call Summaries page.");
    }
  }

  if (sections.length === 0) {
    const hoursSaved = Math.round((store.activity.reduce((total, item) => total + (item.minutesSaved || 0), 0) / 60) * 10) / 10;
    const risky = store.leads.filter((item) => item.sentiment === "At Risk" || item.sentiment === "Negative");
    sections.push(
      [
        "**Workspace overview**",
        `- ${store.leads.length} leads · ${store.tickets.length} tickets · ${store.meetings.length} call summaries`,
        `- ${hoursSaved} hours saved · ${store.activity.length} logged actions`,
        risky.length
          ? `- At risk: ${risky.map((item) => `${item.company} (${item.name})`).join(", ")}`
          : "- No accounts are flagged at risk",
        "",
        "Ask me about a specific lead, a ticket, a call summary, or the pipeline. For example: which accounts are at risk?",
      ].join("\n"),
    );
  }

  return { answer: sections.join("\n\n") };
}

export const MOCK_META = {
  categories: TICKET_CATEGORIES,
};
