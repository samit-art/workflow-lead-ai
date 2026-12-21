export type AiMode = "live" | "mock";

export const DEAL_STAGES = [
  "New",
  "Qualified",
  "Discovery",
  "Proposal",
  "Negotiation",
  "Closed Won",
  "Closed Lost",
] as const;
export type DealStage = (typeof DEAL_STAGES)[number];

export const SENTIMENTS = ["Positive", "Neutral", "At Risk", "Negative"] as const;
export type Sentiment = (typeof SENTIMENTS)[number];

export const LEAD_PRIORITIES = ["High", "Medium", "Low"] as const;
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export const OWNERS = [
  "Dana Whitfield",
  "Priya Raman",
  "Marcus Lee",
  "Noah Bergström",
  "Unassigned",
] as const;
export type Owner = (typeof OWNERS)[number];

export function isOwner(value: unknown): value is Owner {
  return typeof value === "string" && (OWNERS as readonly string[]).includes(value);
}

export const TICKET_CATEGORIES = [
  "Billing",
  "Technical Issue",
  "Partnership",
  "Urgent Escalation",
  "General",
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_PRIORITIES = ["P0", "P1", "P2", "P3"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_STATUSES = ["New", "Triaged", "Waiting", "Resolved"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const QUEUES: Record<TicketCategory, string> = {
  Billing: "Billing Operations",
  "Technical Issue": "Cloud Support · Tier 2",
  Partnership: "Creator Partnerships",
  "Urgent Escalation": "Incident Command",
  General: "General Support",
};

export const FOLLOWUP_STATUSES = ["Drafted", "Scheduled", "Sent"] as const;
export type FollowUpStatus = (typeof FOLLOWUP_STATUSES)[number];

export type FollowUp = {
  id: string;
  step: number;
  channel: "Email";
  subject: string;
  body: string;
  tone: string;
  rationale: string;
  sendAt: string;
  status: FollowUpStatus;
  createdAt: string;
};

export type Lead = {
  id: string;
  name: string;
  email: string;
  company: string;
  role: string;
  inquiry: string;
  priority: LeadPriority;
  dealStage: DealStage;
  sentiment: Sentiment;
  nextAction: string;
  owner: string;
  source: string;
  estimatedValue: number;
  createdAt: string;
  updatedAt: string;
  lastContactAt: string | null;
  followUps: FollowUp[];
};

export type Ticket = {
  id: string;
  fromName: string;
  fromEmail: string;
  org: string;
  subject: string;
  body: string;
  receivedAt: string;
  category: TicketCategory;
  sentiment: Sentiment;
  priority: TicketPriority;
  queue: string;
  confidence: number;
  suggestedReply: string;
  tags: string[];
  status: TicketStatus;
  slaDueAt: string;
  triagedAt: string | null;
};

export type ActionItem = {
  task: string;
  owner: string;
  deadline: string;
};

export type MeetingSummary = {
  overview: string;
  keyTakeaways: string[];
  actionItems: ActionItem[];
  decisions: string[];
  risks: string[];
  nextStep: string;
  sentiment: Sentiment;
};

export type Meeting = {
  id: string;
  title: string;
  leadId: string | null;
  leadName: string | null;
  transcript: string;
  summary: MeetingSummary;
  durationMinutes: number;
  createdAt: string;
  source: "Paste" | "Upload";
};

export type ActivityKind =
  | "lead_created"
  | "lead_followup"
  | "sequence_scheduled"
  | "crm_update"
  | "ticket_triage"
  | "meeting_summary"
  | "sheets_sync"
  | "export"
  | "system";

export type ActivityEvent = {
  id: string;
  ts: string;
  kind: ActivityKind;
  /** "AI", "System", "You" for the demo; a teammate's display name inside a team workspace. */
  actor: string;
  title: string;
  detail: string;
  entityType: "lead" | "ticket" | "meeting" | "workspace";
  entityId: string | null;
  entityLabel: string;
  minutesSaved: number;
  mode: AiMode | null;
};

export type WorkspaceMode = "demo" | "empty";

/** An isolated business workspace. Each one owns its own records under its workspace ID. */
export type TeamWorkspace = {
  id: string;
  company: string;
  /** SHA-256 hash of the normalised Team Access Code. The code itself is never stored. */
  accessCodeHash: string;
  createdAt: string;
  leads: Lead[];
  tickets: Ticket[];
  meetings: Meeting[];
  activity: ActivityEvent[];
};

export type Store = {
  version: number;
  settings: { demoMode: boolean | null; workspace?: WorkspaceMode | null };
  /** Default demo / empty workspace records. */
  leads: Lead[];
  tickets: Ticket[];
  meetings: Meeting[];
  activity: ActivityEvent[];
  /** Business workspaces, keyed by workspace ID. */
  teams: Record<string, TeamWorkspace>;
  createdAt: string;
  updatedAt: string;
};
