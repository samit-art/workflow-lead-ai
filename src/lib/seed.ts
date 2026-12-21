import type {
  ActivityEvent,
  FollowUp,
  Lead,
  Meeting,
  Store,
  Ticket,
} from "./types";
import { QUEUES } from "./types";

const boot = Date.now();
const minutesAgo = (minutes: number) => new Date(boot - minutes * 60_000).toISOString();
const hoursAgo = (hours: number) => minutesAgo(hours * 60);
const daysAgo = (days: number) => hoursAgo(days * 24);

function followUp(partial: Partial<FollowUp> & { step: number; subject: string; body: string }): FollowUp {
  const sendAt = partial.sendAt ?? new Date(boot + partial.step * 3 * 24 * 60 * 60_000).toISOString();
  return {
    id: partial.id ?? `fu_${partial.step}_${Math.random().toString(36).slice(2, 8)}`,
    step: partial.step,
    channel: "Email",
    subject: partial.subject,
    body: partial.body,
    tone: partial.tone ?? "Consultative",
    rationale: partial.rationale ?? "Keeps the thread warm without adding pressure.",
    sendAt,
    status: partial.status ?? "Scheduled",
    createdAt: partial.createdAt ?? hoursAgo(6),
  };
}

const northwindTranscript = `Amara Okafor (VP Growth, Northwind Retail): Thanks for making the time. We want to move the Creator Shopping pilot from two markets to twelve in H1.
Dana Whitfield (Partnerships, Google): Twelve markets is doable if we phase it. Running all twelve at once would strain our creator ops team.
Amara Okafor: We can commit 480K in incremental media spend if the pilot clears a 3.2x ROAS.
Dana Whitfield: Let's agree on 3.2x as the gate. I'll model the phased rollout and the creator cohort sizes.
Marcus Lee (Solutions Engineering): We need the product feed in the Google Merchant Center format before any market goes live.
Amara Okafor: Our data team can deliver the feed by February 6th.
Dana Whitfield: Then we phase four markets in March, four in April, four in May.
Amara Okafor: Agreed. Decision: phased 4-4-4 rollout with the 3.2x ROAS gate.
Amara Okafor: One risk — our legal team wants a data processing addendum before we share the feed.
Dana Whitfield: I'll send the DPA addendum for review by Friday, and the phased rollout plan with success metrics by Monday.
Marcus Lee: I'll scope the feed validation work and share an estimate by next Wednesday.
Amara Okafor: Perfect. Let's keep the weekly steering call on Thursdays.`;

const lumenTranscript = `Kenji Nakamura (Head of Platform, Lumen Media): Renewal is in six weeks and I have to be honest, the team is nervous.
Priya Raman (Account Executive, Google Cloud): Walk me through where the friction is.
Kenji Nakamura: The VPC peering step stalled for eleven days. Our SREs opened two tickets and got generic responses.
Rafael Costa (SRE Lead, Lumen Media): We also saw 429s on the Vertex inference endpoint during the migration window. That blocked the load test.
Priya Raman: That is on us. I'm escalating the peering case to Tier 2 today and assigning a named engineer.
Kenji Nakamura: If we get a named engineer and a migration timeline we can defend, I can take the renewal to our board.
Priya Raman: Decision: I'll put together a 90-day migration plan with success criteria and a named escalation contact.
Rafael Costa: Action for us: we'll rerun the load test once the 429s are resolved and share the results.
Kenji Nakamura: And I need the security questionnaire returned by the 20th for our internal review.
Priya Raman: I'll own that. Risk to flag: if the peering issue repeats, procurement will push the renewal to Q3.
Kenji Nakamura: Understood. Weekly check-ins on Tuesdays until signature.`;

function seedLeads(): Lead[] {
  return [
    {
      id: "ld_northwind",
      name: "Amara Okafor",
      email: "amara.okafor@northwind-retail.com",
      company: "Northwind Retail",
      role: "VP Growth",
      inquiry:
        "Wants to co-market a Creator Shopping pilot across 12 markets in H1. Media spend commitment of 480K is contingent on a 3.2x ROAS gate. Legal needs a DPA addendum before sharing the product feed.",
      priority: "High",
      dealStage: "Proposal",
      sentiment: "Positive",
      nextAction: "Send phased 4-4-4 rollout plan with success metrics and DPA addendum",
      owner: "Dana Whitfield",
      source: "Inbound · Partner portal",
      estimatedValue: 480_000,
      createdAt: daysAgo(24),
      updatedAt: hoursAgo(2),
      lastContactAt: hoursAgo(3),
      followUps: [
        followUp({
          id: "fu_northwind_1",
          step: 1,
          subject: "Northwind × Creator Shopping: phased rollout plan attached",
          body: "Hi Amara,\n\nThanks for the candid walkthrough on Thursday — the 3.2x ROAS gate makes the business case easy to defend internally.\n\nAttached is the 4-4-4 phased rollout with the creator cohort sizes per market, plus the DPA addendum your legal team asked for. Two things I'd love your read on:\n\n1. The March cohort assumes 60 creators per market — is that realistic for your launch markets?\n2. The feed handoff date of February 6th still works on our side.\n\nIf the plan looks right, I can hold the March cohort slots this week.\n\nBest,\nDana",
          tone: "Consultative",
          rationale: "The buyer optimises for internal defensibility, so lead with the agreed ROAS gate and a concrete rollout.",
          status: "Sent",
          createdAt: daysAgo(3),
        }),
        followUp({
          id: "fu_northwind_2",
          step: 2,
          subject: "Holding the March creator cohort for Northwind",
          body: "Hi Amara,\n\nQuick follow-up: I've pencilled Northwind into the March cohort pending your team's review of the rollout plan. Slots for four-market launches close at the end of next week.\n\nIf the DPA addendum needs a redline pass, send it my way and I'll turn it around same day.\n\nBest,\nDana",
          tone: "Direct",
          rationale: "Creates a real (not manufactured) deadline and removes the legal bottleneck.",
          status: "Scheduled",
          createdAt: hoursAgo(3),
        }),
      ],
    },
    {
      id: "ld_lumen",
      name: "Kenji Nakamura",
      email: "kenji.nakamura@lumenmedia.co",
      company: "Lumen Media",
      role: "Head of Platform",
      inquiry:
        "Google Cloud onboarding stalled at the VPC peering step; renewal in six weeks and the team is nervous. Saw 429s on the Vertex inference endpoint during migration. Needs a named escalation contact and a 90-day migration plan.",
      priority: "High",
      dealStage: "Negotiation",
      sentiment: "At Risk",
      nextAction: "Escalate peering case to Tier 2 and send 90-day migration plan with named engineer",
      owner: "Priya Raman",
      source: "Renewal · Existing account",
      estimatedValue: 1_250_000,
      createdAt: daysAgo(46),
      updatedAt: hoursAgo(1),
      lastContactAt: hoursAgo(1),
      followUps: [
        followUp({
          id: "fu_lumen_1",
          step: 1,
          subject: "Lumen Media: named engineer assigned + 90-day migration plan",
          body: "Hi Kenji,\n\nFollowing our call, I want to close the loop on the two things that put the renewal at risk.\n\n1. **VPC peering** — escalated to Cloud Support Tier 2 with a named engineer (Rafael will have the contact directly).\n2. **429s on Vertex** — we're reviewing quota allocation for your project and will confirm the new limits in writing.\n\nI'm attaching the 90-day migration plan with success criteria so you have something concrete for your board. Can we hold Tuesday check-ins until signature?\n\nBest,\nPriya",
          tone: "Reassuring",
          rationale: "An at-risk renewal needs acknowledgement plus named accountability, not discounts.",
          status: "Sent",
          createdAt: hoursAgo(1),
        }),
      ],
    },
    {
      id: "ld_arcadia",
      name: "Dev Patel",
      email: "dev.patel@arcadia-labs.io",
      company: "Arcadia Labs",
      role: "CTO",
      inquiry:
        "Evaluating Vertex AI against a competitor for 8B-parameter inference. Wants latency benchmarks, a security questionnaire, and pricing at 40M tokens/day.",
      priority: "High",
      dealStage: "Discovery",
      sentiment: "Positive",
      nextAction: "Send inference benchmark pack and security questionnaire by Thursday",
      owner: "Marcus Lee",
      source: "Outbound · SDR sequence",
      estimatedValue: 620_000,
      createdAt: daysAgo(9),
      updatedAt: hoursAgo(20),
      lastContactAt: daysAgo(2),
      followUps: [
        followUp({
          id: "fu_arcadia_1",
          step: 1,
          subject: "Re: Vertex AI benchmarks for 8B inference at 40M tokens/day",
          body: "Hi Dev,\n\nThanks for the detail on your throughput target — 40M tokens/day changes which deployment shape makes sense.\n\nI've pulled together latency benchmarks at your payload profile and the security questionnaire your team sent over. One question that will sharpen the pricing: is the 40M/day steady-state or peak?\n\nHappy to walk through the numbers live this week.\n\nBest,\nMarcus",
          tone: "Technical",
          rationale: "A CTO evaluating on merit needs data and one precise question, not a meeting request.",
          status: "Scheduled",
          createdAt: hoursAgo(20),
        }),
      ],
    },
    {
      id: "ld_helios",
      name: "Tobias Kern",
      email: "t.kern@helios-energy.de",
      company: "Helios Energy",
      role: "Procurement Manager",
      inquiry:
        "Legal returned redlines on the enterprise agreement. Needs the DPA addendum resolved and a signature date before the fiscal year closes.",
      priority: "High",
      dealStage: "Negotiation",
      sentiment: "Neutral",
      nextAction: "Route redlines to legal and propose signature date of Dec 19",
      owner: "Marcus Lee",
      source: "Inbound · RFP",
      estimatedValue: 890_000,
      createdAt: daysAgo(61),
      updatedAt: hoursAgo(8),
      lastContactAt: daysAgo(1),
      followUps: [],
    },
    {
      id: "ld_fjord",
      name: "Sofia Lindqvist",
      email: "sofia@fjordcreative.se",
      company: "Fjord Creative",
      role: "Creator Success Lead",
      inquiry:
        "Channel network passed 1M subscribers and wants the Partner Program fast track plus clarity on the ad revenue split for a 14-creator roster.",
      priority: "Medium",
      dealStage: "Qualified",
      sentiment: "Positive",
      nextAction: "Share Partner Program fast-track criteria and revenue split one-pager",
      owner: "Priya Raman",
      source: "Inbound · Creator form",
      estimatedValue: 95_000,
      createdAt: daysAgo(5),
      updatedAt: hoursAgo(26),
      lastContactAt: daysAgo(2),
      followUps: [],
    },
    {
      id: "ld_slate",
      name: "Nina Petrova",
      email: "nina@slatenetwork.tv",
      company: "Slate Network",
      role: "Head of Creator Network",
      inquiry:
        "Runs a 2.1M-subscriber creator network. Wants a co-selling motion for the YouTube Partner Program and a revenue-share workshop for her top 20 creators.",
      priority: "Medium",
      dealStage: "New",
      sentiment: "Neutral",
      nextAction: "Qualify network size and book revenue-share workshop",
      owner: "Unassigned",
      source: "Event · VidCon follow-up",
      estimatedValue: 140_000,
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(6),
      lastContactAt: null,
      followUps: [],
    },
  ];
}

function seedTickets(): Ticket[] {
  const base = {
    suggestedReply: "",
    tags: [] as string[],
    triagedAt: null as string | null,
    confidence: 0,
  };

  return [
    {
      ...base,
      id: "tk_outage",
      fromName: "Hannah Reyes",
      fromEmail: "h.reyes@brightloop.tv",
      org: "Brightloop TV",
      subject: "P0 — live keynote stream dropped, 140k concurrent viewers affected",
      body: "Our live stream for the Product Launch keynote dropped at 09:14 PT and has not recovered. Roughly 140,000 concurrent viewers are seeing an error page. Executive leadership is on the bridge right now and our CMO is asking for an ETA every five minutes. We need someone from your incident team on this call immediately.",
      receivedAt: minutesAgo(14),
      category: "Urgent Escalation",
      sentiment: "Negative",
      priority: "P0",
      queue: QUEUES["Urgent Escalation"],
      confidence: 0.97,
      suggestedReply:
        "Hi Hannah,\n\nWe've opened an incident (INC-40921) at P0 and paged the on-call streaming engineer. Two of our engineers are joining your bridge now — expect them in under five minutes.\n\nCurrent status: we can see the ingest drop on our side and are failing over to the secondary ingest region. Next update in 15 minutes or immediately on recovery, whichever comes first.\n\n— Incident Command",
      tags: ["outage", "live-stream", "exec-escalation"],
      status: "Triaged",
      slaDueAt: minutesAgo(-16),
      triagedAt: minutesAgo(12),
    },
    {
      ...base,
      id: "tk_billing_overage",
      fromName: "Kenji Nakamura",
      fromEmail: "kenji.nakamura@lumenmedia.co",
      org: "Lumen Media",
      subject: "Invoice GC-88213 shows a 34% overage we never approved",
      body: "Our November invoice (GC-88213) is 34% above the committed spend and nobody on our side approved an increase. We are mid-renewal and this is exactly the kind of surprise that makes procurement nervous. Please send a line-item breakdown and confirm whether these charges will be credited.",
      receivedAt: hoursAgo(3),
      category: "Billing",
      sentiment: "Negative",
      priority: "P1",
      queue: QUEUES.Billing,
      confidence: 0.94,
      suggestedReply:
        "Hi Kenji,\n\nThanks for flagging this — I've pulled invoice GC-88213 and can see the variance comes from Vertex inference usage between Nov 4–11 that ran past the committed tier.\n\nI'm sending a line-item breakdown today and have asked our billing team to review a goodwill credit given the renewal context. You'll have a written answer within one business day.\n\nBest,\nPriya",
      tags: ["invoice", "overage", "renewal-risk"],
      status: "Triaged",
      slaDueAt: hoursAgo(-5),
      triagedAt: hoursAgo(3),
    },
    {
      ...base,
      id: "tk_429",
      fromName: "Rafael Costa",
      fromEmail: "rafael.costa@lumenmedia.co",
      org: "Lumen Media",
      subject: "429 RESOURCE_EXHAUSTED on Vertex endpoint in europe-west4",
      body: "Every call to our Vertex AI endpoint in europe-west4 started returning 429 RESOURCE_EXHAUSTED about two hours ago. Our quota page shows we are under the limit. This is blocking a migration load test and we have a board review on Friday.",
      receivedAt: hoursAgo(5),
      category: "Technical Issue",
      sentiment: "At Risk",
      priority: "P1",
      queue: QUEUES["Technical Issue"],
      confidence: 0.91,
      suggestedReply:
        "Hi Rafael,\n\nSorry for the disruption. I can reproduce the 429 pattern on europe-west4 — it looks like a per-region quota reservation rather than your project limit.\n\nI've raised a quota adjustment with the capacity team and will confirm the new ceiling in writing today. In the meantime, routing inference to europe-west1 should clear the errors. Can you confirm whether that's viable for the load test?\n\n— Cloud Support · Tier 2",
      tags: ["vertex-ai", "quota", "429"],
      status: "Waiting",
      slaDueAt: hoursAgo(-7),
      triagedAt: hoursAgo(5),
    },
    {
      ...base,
      id: "tk_partnership",
      fromName: "Nina Petrova",
      fromEmail: "nina@slatenetwork.tv",
      org: "Slate Network",
      subject: "Co-selling motion for a 2.1M-subscriber creator network",
      body: "I run creator partnerships at Slate Network — 2.1M combined subscribers across 38 channels. We would love to explore a YouTube Partner Program co-selling motion and a revenue-share workshop for our top 20 creators. Who is the right person to talk to?",
      receivedAt: hoursAgo(9),
      category: "Partnership",
      sentiment: "Positive",
      priority: "P2",
      queue: QUEUES.Partnership,
      confidence: 0.88,
      suggestedReply:
        "Hi Nina,\n\nGreat to hear from you — 38 channels at 2.1M combined subscribers is exactly the profile our Partner Program team works with.\n\nI'd suggest a 45-minute session next week: we'll walk through co-selling mechanics, the revenue-share tiers, and what a workshop for your top 20 creators would look like. Does Tuesday or Thursday afternoon work?\n\nBest,\nDana · Creator Partnerships",
      tags: ["creator-network", "co-selling", "workshop"],
      status: "Triaged",
      slaDueAt: hoursAgo(-24),
      triagedAt: hoursAgo(9),
    },
    {
      ...base,
      id: "tk_oauth",
      fromName: "Mei Tanaka",
      fromEmail: "mei.tanaka@orbithealth.io",
      org: "Orbit Health",
      subject: "OAuth consent screen stuck in verification for 9 days",
      body: "Our OAuth consent screen has been 'in verification' for nine days. We cannot onboard clinics until it is approved. Is there anything we can do to speed this up? We are a healthcare company so the scopes are sensitive.",
      receivedAt: hoursAgo(22),
      category: "Technical Issue",
      sentiment: "Neutral",
      priority: "P2",
      queue: QUEUES["Technical Issue"],
      confidence: 0.86,
      suggestedReply:
        "Hi Mei,\n\nI've located your verification case and flagged the healthcare context for priority review. Sensitive-scope reviews usually take 4–6 weeks, but I've asked the trust & safety reviewer to confirm whether your existing HIPAA documentation shortens the path.\n\nYou'll get a status note within two business days, and I'll escalate again if there's no movement by then.\n\n— Cloud Support · Tier 2",
      tags: ["oauth", "verification", "healthcare"],
      status: "Triaged",
      slaDueAt: hoursAgo(-26),
      triagedAt: hoursAgo(21),
    },
    {
      ...base,
      id: "tk_duplicate",
      fromName: "Léa Moreau",
      fromEmail: "lea.moreau@atelier-nord.fr",
      org: "Atelier Nord",
      subject: "Charged twice for the same Workspace seat block",
      body: "We were charged twice on 28 Nov for the same 250-seat Workspace block. Card ending 4412. Please refund the duplicate — our finance close is on the 8th.",
      receivedAt: minutesAgo(48),
      category: "General",
      sentiment: "Neutral",
      priority: "P3",
      queue: QUEUES.General,
      confidence: 0,
      suggestedReply: "",
      tags: [],
      status: "New",
      slaDueAt: hoursAgo(-30),
      triagedAt: null,
    },
  ];
}

function seedMeetings(): Meeting[] {
  return [
    {
      id: "mt_northwind",
      title: "Northwind Retail — Q1 expansion review",
      leadId: "ld_northwind",
      leadName: "Amara Okafor",
      transcript: northwindTranscript,
      durationMinutes: 32,
      createdAt: hoursAgo(3),
      source: "Paste",
      summary: {
        overview:
          "Northwind agreed to expand the Creator Shopping pilot from two to twelve markets with a phased 4-4-4 rollout and a 3.2x ROAS gate, backed by a 480K incremental media commitment. The product feed and DPA addendum are the two dependencies before the March cohort.",
        keyTakeaways: [
          "480K incremental media spend is committed if the pilot clears 3.2x ROAS.",
          "Rollout is phased four markets per month (March, April, May).",
          "Google Merchant Center feed is required before any market goes live; Northwind delivers by Feb 6.",
          "Legal requires a signed DPA addendum before the product feed is shared.",
        ],
        actionItems: [
          { task: "Send DPA addendum for legal review", owner: "Dana Whitfield", deadline: "Friday" },
          {
            task: "Deliver phased rollout plan with per-market success metrics",
            owner: "Dana Whitfield",
            deadline: "Monday",
          },
          { task: "Scope feed validation work and share an estimate", owner: "Marcus Lee", deadline: "Next Wednesday" },
          { task: "Deliver product feed in Merchant Center format", owner: "Amara Okafor", deadline: "Feb 6" },
        ],
        decisions: [
          "Phased 4-4-4 market rollout across March, April and May.",
          "3.2x ROAS is the formal gate for continued spend.",
          "Weekly steering call moves to Thursdays.",
        ],
        risks: [
          "Twelve simultaneous launches would strain creator ops — mitigated by phasing.",
          "A DPA delay would push the March cohort.",
        ],
        nextStep: "Hold the March creator cohort slots while legal reviews the DPA addendum.",
        sentiment: "Positive",
      },
    },
    {
      id: "mt_lumen",
      title: "Lumen Media — renewal risk review",
      leadId: "ld_lumen",
      leadName: "Kenji Nakamura",
      transcript: lumenTranscript,
      durationMinutes: 41,
      createdAt: hoursAgo(26),
      source: "Upload",
      summary: {
        overview:
          "Lumen's six-week renewal is at risk from an eleven-day VPC peering stall and 429s on Vertex inference during migration. Priya committed to a named Tier 2 engineer, a 90-day migration plan, and a returned security questionnaire by the 20th.",
        keyTakeaways: [
          "Renewal is in six weeks and procurement will push it to Q3 if peering issues repeat.",
          "VPC peering stalled eleven days with generic ticket responses.",
          "429s on the Vertex inference endpoint blocked Lumen's load test.",
          "A named escalation contact is the condition for taking the renewal to Lumen's board.",
        ],
        actionItems: [
          { task: "Escalate peering case to Tier 2 with a named engineer", owner: "Priya Raman", deadline: "Today" },
          { task: "Return the security questionnaire", owner: "Priya Raman", deadline: "Dec 20" },
          { task: "Rerun the load test and share results", owner: "Rafael Costa", deadline: "After 429 fix" },
          { task: "Hold weekly Tuesday check-ins until signature", owner: "Priya Raman", deadline: "Ongoing" },
        ],
        decisions: [
          "Deliver a 90-day migration plan with success criteria.",
          "Assign a named escalation contact for the account.",
        ],
        risks: [
          "A repeat peering incident pushes renewal to Q3.",
          "Quota limits on Vertex remain unconfirmed in writing.",
        ],
        nextStep: "Send the 90-day migration plan and confirm Vertex quota in writing.",
        sentiment: "At Risk",
      },
    },
  ];
}

function seedActivity(): ActivityEvent[] {
  return [
    {
      id: "ac_1",
      ts: minutesAgo(12),
      kind: "ticket_triage",
      actor: "AI",
      title: "P0 escalation routed to Incident Command",
      detail:
        "Brightloop TV live-stream outage classified as Urgent Escalation · Negative · P0 with a 97% confidence score. Suggested reply drafted for the on-call engineer.",
      entityType: "ticket",
      entityId: "tk_outage",
      entityLabel: "Brightloop TV",
      minutesSaved: 14,
      mode: "mock",
    },
    {
      id: "ac_2",
      ts: minutesAgo(46),
      kind: "ticket_triage",
      actor: "AI",
      title: "Invoice dispute triaged to Billing Operations",
      detail: "Lumen Media overage dispute classified as Billing · Negative · P1. Reply includes a line-item breakdown commitment.",
      entityType: "ticket",
      entityId: "tk_billing_overage",
      entityLabel: "Lumen Media",
      minutesSaved: 11,
      mode: "mock",
    },
    {
      id: "ac_3",
      ts: hoursAgo(1),
      kind: "lead_followup",
      actor: "AI",
      title: "At-risk renewal follow-up drafted",
      detail: "Kenji Nakamura (Lumen Media) received a 120-word follow-up naming the Tier 2 engineer and the 90-day plan.",
      entityType: "lead",
      entityId: "ld_lumen",
      entityLabel: "Kenji Nakamura",
      minutesSaved: 24,
      mode: "mock",
    },
    {
      id: "ac_4",
      ts: hoursAgo(1),
      kind: "crm_update",
      actor: "AI",
      title: "CRM row updated from call notes",
      detail: "Lumen Media: stage Negotiation · sentiment At Risk · next action set · owner Priya Raman.",
      entityType: "lead",
      entityId: "ld_lumen",
      entityLabel: "Kenji Nakamura",
      minutesSaved: 6,
      mode: "mock",
    },
    {
      id: "ac_5",
      ts: hoursAgo(3),
      kind: "meeting_summary",
      actor: "AI",
      title: "Meeting summary written: Northwind Q1 expansion",
      detail: "4 action items with owners and deadlines, 3 decisions, 2 risks extracted from a 32-minute transcript.",
      entityType: "meeting",
      entityId: "mt_northwind",
      entityLabel: "Northwind Retail",
      minutesSaved: 38,
      mode: "mock",
    },
    {
      id: "ac_6",
      ts: hoursAgo(3),
      kind: "crm_update",
      actor: "AI",
      title: "Northwind moved to Proposal",
      detail: "Deal stage set to Proposal after the expansion review; next action is the phased rollout plan.",
      entityType: "lead",
      entityId: "ld_northwind",
      entityLabel: "Amara Okafor",
      minutesSaved: 6,
      mode: "mock",
    },
    {
      id: "ac_7",
      ts: hoursAgo(5),
      kind: "ticket_triage",
      actor: "AI",
      title: "Vertex 429 issue routed to Cloud Support · Tier 2",
      detail: "Classified as Technical Issue · At Risk · P1 with a suggested reply covering the regional quota workaround.",
      entityType: "ticket",
      entityId: "tk_429",
      entityLabel: "Rafael Costa",
      minutesSaved: 12,
      mode: "mock",
    },
    {
      id: "ac_8",
      ts: hoursAgo(9),
      kind: "sequence_scheduled",
      actor: "AI",
      title: "3-step follow-up sequence scheduled",
      detail: "Arcadia Labs sequence queued at day 0, day 3 and day 7 with a technical tone.",
      entityType: "lead",
      entityId: "ld_arcadia",
      entityLabel: "Dev Patel",
      minutesSaved: 18,
      mode: "mock",
    },
    {
      id: "ac_9",
      ts: hoursAgo(20),
      kind: "crm_update",
      actor: "AI",
      title: "Arcadia Labs enriched from inbound email",
      detail: "Sentiment Positive · deal stage Discovery · owner Marcus Lee · next action benchmark pack.",
      entityType: "lead",
      entityId: "ld_arcadia",
      entityLabel: "Dev Patel",
      minutesSaved: 6,
      mode: "mock",
    },
    {
      id: "ac_10",
      ts: hoursAgo(26),
      kind: "meeting_summary",
      actor: "AI",
      title: "Renewal risk summary uploaded transcript",
      detail: "Lumen Media transcript processed: 4 action items, 2 decisions, 2 risks, linked to the CRM record.",
      entityType: "meeting",
      entityId: "mt_lumen",
      entityLabel: "Lumen Media",
      minutesSaved: 41,
      mode: "mock",
    },
    {
      id: "ac_11",
      ts: daysAgo(1),
      kind: "sheets_sync",
      actor: "System",
      title: "CRM rows synced to Google Sheets",
      detail: "6 lead rows pushed to the master tracker worksheet.",
      entityType: "workspace",
      entityId: null,
      entityLabel: "Master CRM tracker",
      minutesSaved: 9,
      mode: null,
    },
  ];
}

export function createSeedStore(): Store {
  const timestamp = new Date().toISOString();
  return {
    version: 1,
    settings: { demoMode: null, workspace: null },
    leads: seedLeads(),
    tickets: seedTickets(),
    meetings: seedMeetings(),
    activity: seedActivity(),
    teams: {},
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}
